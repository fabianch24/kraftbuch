#!/bin/bash
# Baut die iPhone-App für den Simulator (ohne Signatur, ohne Apple-Konto) und spielt sie einmal durch:
# Start, Training eintragen, App beenden und neu starten, Kopie zurückholen. Nur auf einem Mac.
# Vorher im Hauptordner: python3 bauen.py && (cd huelle && npm ci && node bauen.mjs --sync). Bilder und Protokoll landen in huelle/build/simulator/.
set -euo pipefail
cd "$(dirname "$0")/.."
KENNUNG=de.kraftbuch.app
AUS="$PWD/build/simulator"
rm -rf "$AUS"; mkdir -p "$AUS"

# ein gewöhnliches iPhone der neuesten iOS-Version nehmen (nicht das aufklappbare, das hat zwei Bildschirme)
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
d = json.load(sys.stdin)["devices"]
def ios(k): return [int(x) for x in re.findall(r"\d+", k.split("SimRuntime.")[-1])]
for k in sorted((k for k in d if "SimRuntime.iOS" in k), key=ios, reverse=True):
    handys = [g for g in d[k] if g["name"].startswith("iPhone")]
    if handys:
        g = sorted(handys, key=lambda g: (not re.fullmatch(r"iPhone \d+", g["name"]), "Duo" in g["name"], g["name"]))[0]
        print(g["udid"]); print(g["name"], k.split("SimRuntime.")[-1], file=sys.stderr); break
')
xcodebuild -version | tee "$AUS/xcode.txt"

xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "platform=iOS Simulator,id=$UDID" \
  -derivedDataPath build/xcode CODE_SIGNING_ALLOWED=NO build > "$AUS/bau.log" 2>&1 || { grep -E "error:|warning: .*(deprecat)|BUILD FAILED" "$AUS/bau.log" | head -60; tail -40 "$AUS/bau.log"; exit 1; }
grep -E "BUILD SUCCEEDED" "$AUS/bau.log"
APP=build/xcode/Build/Products/Debug-iphonesimulator/App.app

# Durchlauf nur in diesen Testbau hängen, nicht in die Quelle
cp pruefung/pruefung.js "$APP/public/pruefung.js"
printf '\n<script src="pruefung.js"></script>\n' >> "$APP/public/index.html"

echo "Simulator starten ($(date +%T))"
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
# Ein frisch gestarteter Simulator lastet den Rechner auf GitHub minutenlang aus (runner-images Nr. 15608). Erst warten, bis es ruhiger ist.
for _ in $(seq 1 60); do
  last=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$last" -lt 15 ] && break; sleep 10
done
echo "Last nach dem Warten: $last ($(date +%T))"
xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 || true
xcrun simctl install "$UDID" "$APP"
DOKU="$(xcrun simctl get_app_container "$UDID" "$KENNUNG" data)/Documents"
mkdir -p "$DOKU"

# ungepuffert, sonst fehlt im Protokoll, was die App meldet
export SIMCTL_CHILD_NSUnbufferedIO=YES
starte() {
  echo "App starten ($(date +%T))"
  xcrun simctl launch --terminate-running-process --stdout="$AUS/app-$1.log" --stderr="$AUS/app-$1.log" "$UDID" "$KENNUNG"
  DOKU="$(xcrun simctl get_app_container "$UDID" "$KENNUNG" data)/Documents"
}

# Auf Schritte der App warten, Bildschirmfoto machen, bis „ende-<n>“ kommt
begleite() {
  local ende="ende-$1" bisher="" jetzt="" n=0 nochmal=0
  while true; do
    jetzt=$(cat "$DOKU/pruefung-schritt.txt" 2>/dev/null || true)
    if [ -n "$jetzt" ] && [ "$jetzt" != "$bisher" ] && [ ! -e "$DOKU/pruefung-ok-$jetzt" ]; then
      sleep 1
      xcrun simctl io "$UDID" screenshot "$AUS/$jetzt.png" >/dev/null || echo "kein Bild bei $jetzt"
      echo "Schritt $jetzt"
      echo ok > "$DOKU/pruefung-ok-$jetzt"
      bisher=$jetzt; n=0
      if [[ "$jetzt" == ende-* ]]; then [ "$jetzt" = "$ende" ] && return 0; fi
      if [ "$jetzt" = "x-abbruch" ]; then sleep 5; return 0; fi
    fi
    sleep 0.5; n=$((n + 1))
    # Hat sich die Seite nach vier Minuten noch gar nicht gemeldet, die App einmal neu starten
    if [ -z "$bisher" ] && [ "$n" -eq 480 ] && [ "$nochmal" = 0 ] && [ ! -e "$DOKU/pruefung-geladen.txt" ]; then
      nochmal=1; xcrun simctl io "$UDID" screenshot "$AUS/langsam-$1.png" >/dev/null || true; starte "$1"
    fi
    if [ "$n" -gt 1200 ]; then # der erste Start eines frischen Simulators ist sehr langsam
      echo "Zehn Minuten ohne neuen Schritt (zuletzt: ${bisher:-keiner}), $(date +%T)"
      xcrun simctl io "$UDID" screenshot "$AUS/haengt.png" || true
      echo "In Dokumente: $(ls "$DOKU" 2>&1 | tr '\n' ' ')"
      xcrun simctl spawn "$UDID" log show --last 8m --style compact --predicate 'process == "App" OR process CONTAINS "WebKit"' > "$AUS/system.log" 2>&1 || true
      grep -iE "error|fail|crash|terminat|⚡" "$AUS/system.log" | head -40 || true
      return 1
    fi
  done
}

gut=0
starte 1
if begleite 1; then
  # wie im Alltag: erst in den Hintergrund (andere App vorne), dann beenden
  xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
  sleep 8
  xcrun simctl terminate "$UDID" "$KENNUNG"
  sleep 2
  rm -f "$DOKU/pruefung-schritt.txt" "$DOKU/pruefung-geladen.txt"
  starte 2
  if begleite 3; then gut=1; fi
fi

cp "$DOKU/pruefung-stand.json" "$AUS/ergebnis.json" 2>/dev/null || echo '{"punkte":["FEHLER die App hat sich nicht gemeldet"]}' > "$AUS/ergebnis.json"
echo "---- Ergebnis"
python3 - "$AUS/ergebnis.json" <<'EOF' || gut=0
import json, sys
p = json.load(open(sys.argv[1]))["punkte"]
print("\n".join(p))
sys.exit(1 if not p or any(x.startswith("FEHLER") for x in p) else 0)
EOF
if [ "$gut" != 1 ]; then
  echo "---- Protokoll der App"; tail -n 60 "$AUS"/app-*.log || true
  exit 1
fi
echo "iPhone-Durchlauf: alles ok"
