#!/bin/bash
# Richtet Safari-Technik (Playwright WebKit) für die iPhone-Prüfung ein. Einmal pro Cloud-Container, dauert ~1–2 Minuten.
#   bash tests/iphone/einrichten.sh
# Weg 1: npx playwright install webkit (geht nur, wenn cdn.playwright.dev erlaubt ist).
# Weg 2 (Cloud-Standard): WebKit aus dem offiziellen Playwright-Abbild von Microsoft (mcr.microsoft.com) holen,
#        nur den Ordner webkit-<nr>, passend zur installierten Playwright-Version. Danach Systembibliotheken per apt.
set -e
ZIEL=${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}
PW=$(node -e "console.log(require('playwright/package.json').version)" 2>/dev/null || true)
if [ -z "$PW" ]; then echo "Playwright fehlt: npm i playwright@1.63.0"; exit 1; fi
if node -e "require('playwright').webkit.executablePath()" >/dev/null 2>&1 && [ -e "$(node -e "console.log(require('playwright').webkit.executablePath())")" ]; then
  echo "WebKit ist schon da."
else
  if ! npx -y playwright@$PW install webkit >/dev/null 2>&1; then
    echo "Playwright-CDN gesperrt, hole WebKit aus mcr.microsoft.com/playwright:v$PW-noble-amd64 …"
    T=$(mktemp -d)
    curl -fsS "https://mcr.microsoft.com/v2/playwright/manifests/v$PW-noble-amd64" -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' > "$T/m.json"
    # Die Ebenen von hinten nach vorn durchsuchen; die mit ms-playwright/webkit-* auspacken.
    for D in $(python3 -c "import json;print(' '.join(l['digest'] for l in reversed(json.load(open('$T/m.json'))['layers'])))"); do
      curl -fsSL "https://mcr.microsoft.com/v2/playwright/blobs/$D" -o "$T/l.tgz"
      if tar -tzf "$T/l.tgz" 2>/dev/null | grep -q '^ms-playwright/webkit-[0-9]*/INSTALLATION_COMPLETE'; then
        mkdir -p "$T/x" && tar -xzf "$T/l.tgz" -C "$T/x" --wildcards 'ms-playwright/webkit-*'
        mkdir -p "$ZIEL" && cp -r "$T/x/ms-playwright/"webkit-* "$ZIEL/" && echo "WebKit nach $ZIEL kopiert."; break
      fi
      rm -f "$T/l.tgz"
    done
    rm -rf "$T"
  fi
fi
# Systembibliotheken (GStreamer, libavif …) per apt, Ubuntu-Spiegel sind erlaubt
if ! node -e "require('playwright').webkit.launch().then(b=>b.close())" >/dev/null 2>&1; then
  npx -y playwright@$PW install-deps webkit >/dev/null 2>&1 || true
fi
node -e "require('playwright').webkit.launch().then(async b=>{console.log('WebKit bereit: Safari-Engine '+b.version());await b.close()})"
