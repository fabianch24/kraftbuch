#!/bin/bash
# Misst am iPhone-Simulator, ob Fenster und Leisten ohne Lücke mit der Tastatur mitgehen (als App vom Home-Bildschirm). Nur auf einem Mac (GitHub-Lauf iphone-tastatur.yml).
# Aufruf: bash tests/iphone/tastatur/simulator.sh <Ordner alt> <Ordner neu> <Ausgabe>. SZENEN="komm:alt,komm:neu" wählt die Szenen (szene.js).
set -euo pipefail
ALT=$(cd "$1" && pwd); NEU=$(cd "$2" && pwd); mkdir -p "$3"; AUS=$(cd "$3" && pwd); HIER=$(cd "$(dirname "$0")" && pwd)
UDID=$(xcrun simctl list -j | python3 -c '
import json, re, subprocess, sys
d = json.load(sys.stdin); zahl = lambda v: [int(x) for x in re.findall(r"\d+", v)]
ios = [r for r in d["runtimes"] if r.get("isAvailable") and r["identifier"].split("SimRuntime.")[-1].startswith("iOS")]
ios.sort(key=lambda r: (zahl(r["version"])[0] == 26, zahl(r["version"])), reverse=True)
for r in ios:
    arten = [t for t in r.get("supportedDeviceTypes", []) if re.fullmatch(r"iPhone \d+", t["name"])]
    if not arten: continue
    art = max(arten, key=lambda t: zahl(t["name"]))
    da = [g for g in d["devices"].get(r["identifier"], []) if g.get("isAvailable") and g["name"] == art["name"]]
    print(da[0]["udid"] if da else subprocess.check_output(["xcrun", "simctl", "create", "Pruefung", art["identifier"], r["identifier"]], text=True).strip())
    print("Gerät:", art["name"], "iOS", r["version"], file=sys.stderr); break
')
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcodebuild -project "$HIER/Finger.xcodeproj" -scheme Finger -destination "platform=iOS Simulator,id=$UDID" -derivedDataPath /tmp/finger build-for-testing > "$AUS/bau.log" 2>&1 || { grep "error:" "$AUS/bau.log" | head -20; tail -20 "$AUS/bau.log"; exit 1; }
xcrun simctl boot "$UDID" || true; xcrun simctl bootstatus "$UDID" -b > /dev/null
for _ in $(seq 1 24); do last=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$last" -lt 15 ] && break; sleep 10; done
echo "Last: $last ($(date +%T))"
xcrun simctl spawn "$UDID" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true || true
xcrun simctl spawn "$UDID" defaults write com.apple.Preferences DidShowContinuousPathIntroduction -bool true || true
xcrun simctl ui "$UDID" appearance dark || true
python3 "$HIER/server.py" "$ALT" "$NEU" "$AUS" & SERVER=$!
# Videos je Szene, wenn Finger.swift darum bittet
( while [ ! -e "$AUS/ende" ]; do
    for v in "$AUS"/video-[0-9]*; do [ -e "$v" ] || continue
      case "$v" in *.mp4) continue;; esac; [ -e "$v.mp4" ] && continue
      rm -f "$AUS/video-aus"; xcrun simctl io "$UDID" recordVideo --codec h264 --force "$v.mp4" > /dev/null 2>&1 & R=$!
      for _ in $(seq 1 60); do [ -e "$AUS/video-aus" ] && break; sleep 0.5; done
      kill -INT $R; wait $R 2>/dev/null || true
    done; sleep 0.2; done ) & FILM=$!
gut=0
TEST_RUNNER_AUS="$AUS" TEST_RUNNER_SZENEN="${SZENEN:-komm:neu,ki:neu,wahl:neu,satz:neu}" xcodebuild -project "$HIER/Finger.xcodeproj" -scheme Finger -destination "platform=iOS Simulator,id=$UDID" -derivedDataPath /tmp/finger -retry-tests-on-failure -test-iterations 5 test-without-building > "$AUS/finger.log" 2>&1 || gut=1
touch "$AUS/ende"; sleep 2; kill $SERVER $FILM 2>/dev/null || true
grep -E "^(Home|FEHLER)|error:|TEST .*(SUCCEEDED|FAILED)" "$AUS/finger.log" | head -30 || true
exit $gut
