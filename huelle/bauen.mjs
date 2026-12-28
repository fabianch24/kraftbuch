// Macht aus der fertigen Web-App (website/, gebaut mit python3 bauen.py) die Dateien der App-Hülle: www/, Pausenton, Versionsnummern.
// Aufruf in huelle/: node bauen.mjs [--sync]   (--sync überträgt www/ danach nach android/ und ios/)
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HIER = import.meta.dirname, WEB = path.join(HIER, "..", "website"), ZIEL = path.join(HIER, "www");
if (!fs.existsSync(path.join(WEB, "index.html"))) throw new Error("website/ fehlt. Zuerst im Hauptordner: python3 bauen.py");
const ersetze = (text, alt, neu) => { const n = text.split(alt).length - 1; if (n !== 1) throw new Error(`„${alt}“ steht ${n}-mal in index.html, erwartet: einmal`); return text.replace(alt, () => neu); };

// Nicht mit in die App: Offline-Hilfe und Kopfzeilen (alles liegt schon auf dem Handy) und KI-Videos, die nicht storetauglich sind (Lizenz von RepDB, doku/app-stores.md).
// Neue Videos nur aus Text (doku/uebungsvideos.md) hier eintragen (nach dem Alphabet, wie der Bau).
const VIDEOS = ["beinbeuger", "beinpresse", "facepull", "kh-curls", "latziehen", "lh-rudern", "rdl", "trizeps-kabel"];
const OHNE = new Set(["sw.js", "_headers", "manifest.webmanifest", "robots.txt", "sitemap.xml", "vorschau.jpg", "einladung.html", "teilen.html", "ueber.html", "ueber-en.html"]); // auch Seiten nur für Suchmaschinen und Link-Vorschau
fs.rmSync(ZIEL, { recursive: true, force: true });
fs.cpSync(WEB, ZIEL, { recursive: true, filter: (q) => { const r = path.relative(WEB, q); return !OHNE.has(r) && !(path.dirname(r) === "media" && !VIDEOS.includes(path.parse(r).name)); } });
// Anmeldung nur, wenn die Firebase-Datei der App da ist (LIESMICH.md, „Anmeldung einrichten“). Ohne sie läuft die App ohne Konto.
const IOS_FIREBASE = path.join(HIER, "ios/App/App/GoogleService-Info.plist");
const ANMELDUNG = { android: fs.existsSync(path.join(HIER, "android/app/google-services.json")), ios: fs.existsSync(IOS_FIREBASE) };
let html = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
html = html.replace(/const VIDEOS = (\[[^\]]*\]);/, (_, l) => `const VIDEOS = ${JSON.stringify(JSON.parse(l).filter((v) => VIDEOS.includes(path.parse(v).name)))};`);
if (!html.includes(`const VIDEOS = ${JSON.stringify(VIDEOS)};`)) throw new Error("Liste der Videos passt nicht");
html = ersetze(html, '<link rel="manifest" href="manifest.webmanifest">\n', "");
html = ersetze(html, '<script>\n(function () {\n"use strict";', '<script src="bruecke.js"></script>\n<script>\n(function () {\n"use strict";');
fs.writeFileSync(path.join(ZIEL, "index.html"), html);
await build({ entryPoints: [path.join(HIER, "bruecke.js")], define: { __ANMELDUNG__: JSON.stringify(ANMELDUNG) }, outfile: path.join(ZIEL, "bruecke.js"), bundle: true, minify: true, format: "iife", target: ["safari16", "chrome111"], charset: "utf8" });

// Pausenton: dieselben zwei Töne wie ton("pause") in src/20-training.js, als Datei für die Mitteilung
const RATE = 44100, N = Math.round(RATE * 0.75), wav = Buffer.alloc(44 + N * 2);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + N * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) {
  const t = i / RATE; let v = 0;
  for (const ab of [0, 0.35]) if (t >= ab && t < ab + 0.26) v += 0.7 * (0.001 / 0.7) ** Math.min(1, (t - ab) / 0.25) * Math.min(1, (t - ab) / 0.004) * Math.sin(2 * Math.PI * 880 * (t - ab));
  wav.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
}
fs.writeFileSync(path.join(ZIEL, "pause.wav"), wav); // iOS sucht ihn hier
const raw = path.join(HIER, "android/app/src/main/res/raw"); fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, "pause.wav"), wav); // Android hier

// Versionsnummer: Android liest sie selbst aus src/40-start.js, für iOS steht sie im Xcode-Projekt
const version = /const VERSION = "(\d+)\.(\d+)\.(\d+)"/.exec(fs.readFileSync(path.join(HIER, "../src/40-start.js"), "utf8")), [, a, b, c] = version.map(Number);
const xcode = path.join(HIER, "ios/App/App.xcodeproj/project.pbxproj");
let projekt = fs.readFileSync(xcode, "utf8");
if (ANMELDUNG.ios) { // einmal ins Xcode-Projekt eintragen: die Datei selbst und die Rücksprung-Adresse von Google
  const nach = (text, vor, neu) => { if (!text.includes(vor)) throw new Error(`„${vor.trim()}“ fehlt im Xcode-Projekt`); return text.replace(vor, () => vor + neu); };
  const REF = "4B42505249560000000000B1 /* GoogleService-Info.plist */", BAU = "4B42505249560000000000B2 /* GoogleService-Info.plist in Resources */";
  if (!projekt.includes(REF)) {
    projekt = nach(projekt, "/* Begin PBXBuildFile section */\n", `\t\t${BAU} = {isa = PBXBuildFile; fileRef = ${REF}; };\n`);
    projekt = nach(projekt, "/* Begin PBXFileReference section */\n", `\t\t${REF} = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "GoogleService-Info.plist"; sourceTree = "<group>"; };\n`);
    projekt = nach(projekt, "\t\t\t\t4B42505249560000000000A1 /* PrivacyInfo.xcprivacy */,\n", `\t\t\t\t${REF},\n`);
    projekt = nach(projekt, "\t\t\t\t4B42505249560000000000A2 /* PrivacyInfo.xcprivacy in Resources */,\n", `\t\t\t\t${BAU},\n`);
  }
  const adresse = /<key>REVERSED_CLIENT_ID<\/key>\s*<string>([^<]+)<\/string>/.exec(fs.readFileSync(IOS_FIREBASE, "utf8")), info = path.join(HIER, "ios/App/App/Info.plist"), alt = fs.readFileSync(info, "utf8");
  if (!adresse) throw new Error("REVERSED_CLIENT_ID fehlt in GoogleService-Info.plist. In Firebase zuerst Google als Anmeldung einschalten, dann neu laden.");
  if (!alt.includes(adresse[1])) fs.writeFileSync(info, nach(alt, '<plist version="1.0">\n<dict>\n', `\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${adresse[1]}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n`));
}
fs.writeFileSync(xcode, projekt.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${a}.${b}.${c};`).replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${a * 1000000 + b * 1000 + c};`));
console.log(`Hülle ${a}.${b}.${c}: www/ fertig, Anmeldung: Android ${ANMELDUNG.android ? "an" : "aus"}, iPhone ${ANMELDUNG.ios ? "an" : "aus"}`);
if (process.argv.includes("--sync")) execFileSync("npx", ["cap", "sync"], { cwd: HIER, stdio: "inherit" });
