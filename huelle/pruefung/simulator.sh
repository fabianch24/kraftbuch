#!/bin/bash
# Baut die iPhone-App für den Simulator (ohne Signatur, ohne Apple-Konto) und spielt sie einmal durch:
# Start, Training eintragen, App beenden und neu starten, Kopie zurückholen. Nur auf einem Mac.
# Vorher im Hauptordner: python3 bauen.py && (cd huelle && npm ci && node bauen.mjs --sync). Bilder und Protokoll landen in huelle/build/simulator/.
set -euo pipefail
cd "$(dirname "$0")/.."
KENNUNG=de.kraftbuch.app
AUS="$PWD/build/simulator"
rm -rf "$AUS"; mkdir -p "$AUS"

# neuestes iPhone der neuesten iOS-Version nehmen
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
d = json.load(sys.stdin)["devices"]
def ios(k): return [int(x) for x in re.findall(r"\d+", k.split("SimRuntime.")[-1])]
for k in sorted((k for k in d if "SimRuntime.iOS" in k), key=ios, reverse=True):
    handys = [g for g in d[k] if g["name"].startswith("iPhone")]
    if handys:
        g = sorted(handys, key=lambda g: ("Pro" in g["name"] or "Air" in g["name"] or g["name"].endswith("e"), g["name"]))[0]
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

xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 || true
xcrun simctl install "$UDID" "$APP"
DOKU="$(xcrun simctl get_app_container "$UDID" "$KENNUNG" data)/Documents"
mkdir -p "$DOKU"

starte() {
  xcrun simctl launch --terminate-running-process --stdout="$AUS/app-$1.log" --stderr="$AUS/app-$1.log" "$UDID" "$KENNUNG"
  DOKU="$(xcrun simctl get_app_container "$UDID" "$KENNUNG" data)/Documents"
}

# Auf Schritte der App warten, Bildschirmfoto machen, bis „ende-<n>“ kommt
begleite() {
  local ende="ende-$1" bisher="" jetzt="" n=0
  while true; do
    jetzt=$(cat "$DOKU/pruefung-schritt.txt" 2>/dev/null || true)
    if [ -n "$jetzt" ] && [ "$jetzt" != "$bisher" ] && [ ! -e "$DOKU/pruefung-ok-$jetzt" ]; then
      sleep 1
      xcrun simctl io "$UDID" screenshot "$AUS/$jetzt.png" >/dev/null 2>&1
      echo "Schritt $jetzt"
      echo ok > "$DOKU/pruefung-ok-$jetzt"
      bisher=$jetzt; n=0
      if [[ "$jetzt" == ende-* ]]; then [ "$jetzt" = "$ende" ] && return 0; fi
      if [ "$jetzt" = "x-abbruch" ]; then sleep 5; return 0; fi
    fi
    sleep 0.5; n=$((n + 1))
    if [ "$n" -gt 240 ]; then
      echo "Zwei Minuten ohne neuen Schritt (zuletzt: ${bisher:-keiner})"
      xcrun simctl io "$UDID" screenshot "$AUS/haengt.png" >/dev/null 2>&1 || true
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
  rm -f "$DOKU/pruefung-schritt.txt"
  starte 2
  if begleite 3; then gut=1; fi
fi

cp "$DOKU/pruefung-stand.json" "$AUS/ergebnis.json" 2>/dev/null || true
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
