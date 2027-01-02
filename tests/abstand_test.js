// Abstände (ab 3.282, Fabian): margin, padding und gap nur in festen Stufen (4, 8, 12, 16, 24, 32, 48), als var(--a…) in src/*.css.
// Erlaubt sind 0, 1 Punkt (Haarlinie), Werte ab 56 (Platz für Leisten) und die Rückfallwerte in env(safe-area-…).
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const EIGENSCHAFT = /(?<![-\w])((?:padding|margin)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?|(?:row-|column-|grid-)?gap)\s*:\s*([^;{}]+)/g;
const funde = [];
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.css')).concat('seiten/rahmen.html')) {
  const text = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  text.split('\n').forEach((zeile, i) => {
    for (const m of zeile.matchAll(EIGENSCHAFT)) {
      const wert = m[2].replace(/env\([^()]*\)/g, '');
      for (const z of wert.matchAll(/(?<![\w.#-])-?(\d*\.?\d+)(px|rem|em)\b/g)) {
        const px = +z[1] * (z[2] === 'px' ? 1 : 16);
        if (px > 1 && px < 56) funde.push(f + ':' + (i + 1) + '  ' + m[1] + ': ' + m[2].trim());
      }
    }
  });
}
if (funde.length) { console.log('FEHLER Abstände außerhalb der Stufen (var(--a4|8|12|16|24|32|48) benutzen):\n' + funde.join('\n')); process.exit(1); }
console.log('ok     Abstände: nur feste Stufen');
