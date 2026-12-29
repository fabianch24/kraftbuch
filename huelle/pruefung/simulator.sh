#!/bin/bash
# Baut die iPhone-App für den Simulator (ohne Signatur, ohne Apple-Konto) und spielt sie einmal durch:
# Start, Training eintragen, App beenden und neu starten, Kopie zurückholen, Pausenuhr auf dem Sperrbildschirm. Nur auf einem Mac.
# Vorher im Hauptordner: python3 bauen.py && (cd huelle && npm ci && node bauen.mjs --sync). Bilder und Protokoll landen in huelle/build/simulator/.
set -euo pipefail
cd "$(dirname "$0")/.."
KENNUNG=de.kraftbuch.app
AUS="$PWD/build/simulator"
rm -rf "$AUS"; mkdir -p "$AUS"

# Ein gewöhnliches iPhone nehmen, nicht das aufklappbare (zwei Bildschirme, kein Bildschirmfoto). Auf iOS 26, falls installiert (bisher hat der Rechner nur iOS 27):
# ein frischer iOS-27-Simulator lastet den Rechner auf GitHub eine Viertelstunde lang aus (actions/runner-images Nr. 15608).
xcrun simctl list runtimes
xcrun simctl list devices available
UDID=$(xcrun simctl list -j | python3 -c '
import json, re, subprocess, sys
d = json.load(sys.stdin)
def zahl(v): return [int(x) for x in re.findall(r"\d+", v)]
ios = [r for r in d["runtimes"] if r.get("isAvailable") and r["identifier"].split("SimRuntime.")[-1].startswith("iOS")]
ios.sort(key=lambda r: (zahl(r["version"])[0] == 26, zahl(r["version"])), reverse=True)
for r in ios:
    arten = [t for t in r.get("supportedDeviceTypes", []) if re.fullmatch(r"iPhone \d+", t["name"])]
    if not arten: continue
    art = max(arten, key=lambda t: zahl(t["name"]))
    da = [g for g in d["devices"].get(r["identifier"], []) if g.get("isAvailable") and g["name"] == art["name"]]
    udid = da[0]["udid"] if da else subprocess.check_output(["xcrun", "simctl", "create", "Pruefung", art["identifier"], r["identifier"]], text=True).strip()
    print(udid); print("Gerät:", art["name"], "iOS", r["version"], file=sys.stderr); break
')
[ -n "$UDID" ] || { echo "Kein iPhone im Simulator gefunden"; exit 1; }
xcodebuild -version | tee "$AUS/xcode.txt"

xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "platform=iOS Simulator,id=$UDID" \
  -derivedDataPath build/xcode CODE_SIGNING_ALLOWED=NO ENABLE_DEBUG_DYLIB=NO build > "$AUS/bau.log" 2>&1 || { grep -E "error:|warning: .*(deprecat)|BUILD FAILED" "$AUS/bau.log" | head -60; tail -40 "$AUS/bau.log"; exit 1; }
grep -E "BUILD SUCCEEDED" "$AUS/bau.log"
APP=build/xcode/Build/Products/Debug-iphonesimulator/App.app

# Durchlauf nur in diesen Testbau hängen, nicht in die Quelle
cp pruefung/pruefung.js "$APP/public/pruefung.js"
printf '\n<script src="pruefung.js"></script>\n' >> "$APP/public/index.html"
# Ohne Unterschrift startet iOS die Anzeige der Pausenuhr nicht: beide örtlich unterschreiben (braucht kein Konto), von innen nach außen
find "$APP" \( -name '*.dylib' -o -name '*.framework' \) -prune -print0 | xargs -0 -I{} codesign --force --sign - "{}"
codesign --force --sign - "$APP/PlugIns/PausenuhrAnzeige.appex"
codesign --force --sign - "$APP"
# Der „Finger“ sperrt und entsperrt das Handy. Früh bauen, dann fallen Fehler auf, bevor der Simulator Zeit kostet
xcodebuild -project pruefung/finger/Finger.xcodeproj -scheme Finger -destination "platform=iOS Simulator,id=$UDID" \
  -derivedDataPath build/finger build-for-testing > "$AUS/finger-bau.log" 2>&1 || { grep -E "error:" "$AUS/finger-bau.log" | head; tail -30 "$AUS/finger-bau.log"; exit 1; }

echo "Simulator starten ($(date +%T))"
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
# Ein frisch gestarteter Simulator lastet den Rechner auf GitHub minutenlang aus (runner-images Nr. 15608). Erst warten, bis es ruhiger ist.
for _ in $(seq 1 90); do
  last=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$last" -lt 15 ] && break; sleep 10
done
echo "Last nach dem Warten: $last ($(date +%T))"
ps -Ao pcpu,comm -r | head -8 | sed 's|/.*/||' || true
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
  # wie im Alltag: erst in den Hintergrund (andere App vorne), dann beenden. Dabei legt die App die Kopie der Trainings ab.
  # Auf dem langsamen Rechner kommt die andere App manchmal erst nach vielen Sekunden nach vorne: auf die Kopie warten, höchstens eine Minute.
  for versuch in 1 2 3 4; do
    xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null || true
    for _ in $(seq 1 15); do [ -s "$DOKU/../Library/kraftbuch.json" ] && break 2; sleep 1; done
    echo "Noch keine Kopie im Hintergrund (Versuch $versuch)"
  done
  sleep 2
  xcrun simctl terminate "$UDID" "$KENNUNG"
  sleep 2
  rm -f "$DOKU/pruefung-schritt.txt" "$DOKU/pruefung-geladen.txt"
  starte 2
  if begleite 3; then gut=1; fi
fi

if [ "$gut" = 1 ]; then
  echo "Pausenuhr ($(date +%T))"
  xcrun simctl terminate "$UDID" "$KENNUNG" || true
  rm -f "$DOKU/pruefung-schritt.txt" "$DOKU/pruefung-geladen.txt"
  echo uhr > "$DOKU/pruefung-teil.txt"
  # Schritt 14: Was macht die App im Hintergrund? Hängt sie, bekommt sie keine Rechenzeit, oder ist alles freigegeben? (hintergrund-*.txt)
  (
    until grep -q 14-andere-app "$DOKU/pruefung-schritt.txt" 2>/dev/null; do sleep 1; done
    for n in 1 2 3; do
      sleep 9; pid=$(pgrep -f 'App\.app/App( |$)' | head -1); [ -n "$pid" ] || break
      { date +%T; ps -o pid,stat,pri,pcpu,time,command -p "$pid"; sysctl -n vm.loadavg; } >> "$AUS/hintergrund.txt"
      sudo -n sample "$pid" 2 -mayDie -file "$AUS/hintergrund-$n.txt" >/dev/null 2>&1 || true
    done
  ) & BEOBACHTER=$!
  TEST_RUNNER_DOKU="$DOKU" TEST_RUNNER_AUS="$AUS" xcodebuild -project pruefung/finger/Finger.xcodeproj -scheme Finger -destination "platform=iOS Simulator,id=$UDID" \
    -derivedDataPath build/finger test-without-building > "$AUS/finger.log" 2>&1 || gut=0
  grep -E "^(Schritt|Antwort)|error:|TEST .*(SUCCEEDED|FAILED)" "$AUS/finger.log" | head -40 || true
  kill "$BEOBACHTER" 2>/dev/null || true
  xcrun simctl spawn "$UDID" log show --last 10m --info --debug --style compact --predicate 'process == "App" AND category == "BackgroundTask"' > "$AUS/hintergrundzeit.log" 2>&1 || true
  # Wurde die App im Hintergrund beendet, und wenn ja, warum?
  xcrun simctl spawn "$UDID" log show --last 10m --style compact --predicate 'process == "runningboardd" AND eventMessage CONTAINS "de.kraftbuch.app" AND (eventMessage CONTAINS "Shared Background" OR eventMessage CONTAINS "nvalidating assertion" OR eventMessage CONTAINS "Terminating" OR eventMessage CONTAINS "expire soon" OR eventMessage CONTAINS "due to timeout")' > "$AUS/system.log" 2>&1 || true
  grep -E "Terminating|Timed-out|expire soon" "$AUS/system.log" | cut -c1-260 | tail -12 || true
  find ~/Library/Logs/DiagnosticReports \( -name 'App-*' -o -name 'PausenuhrAnzeige-*' \) -mmin -60 -exec cp {} "$AUS/" \; 2>/dev/null || true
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
