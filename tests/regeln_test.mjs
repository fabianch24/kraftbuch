// Prüft firestore.rules und „Konto löschen“ (src/31-konto-loeschen.js) gegen den Firestore-Nachbau von Google. Läuft nur von Hand, nicht im Ablauf:
//   mkdir /tmp/fsemu && cd /tmp/fsemu && npm init -y && npm i firebase@12 @firebase/rules-unit-testing
//   curl -o emu.jar https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar && java -jar emu.jar --port 8085 &
//   node tests/regeln_test.mjs /tmp/fsemu [andere Regeldatei]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const PAKETE = path.resolve(process.argv[2] || "/tmp/fsemu"), HIER = path.dirname(new URL(import.meta.url).pathname), hole = createRequire(PAKETE + "/index.js");
const { initializeTestEnvironment, assertFails, assertSucceeds } = hole("@firebase/rules-unit-testing"), F = hole("firebase/firestore");
const regeln = fs.readFileSync(process.argv[3] || path.join(HIER, "..", "firestore.rules"), "utf8");
const kontoDatenLoeschen = new Function(fs.readFileSync(path.join(HIER, "..", "src", "31-konto-loeschen.js"), "utf8") + "\nreturn kontoDatenLoeschen;")();
let fehler = 0; const pruefe = async (text, p) => { try { await p; console.log("ok     " + text); } catch (e) { fehler++; console.log("FEHLER " + text + ": " + String(e.message).slice(0, 160)); } };
const env = await initializeTestEnvironment({ projectId: "kb-regeln", firestore: { rules: regeln, host: "127.0.0.1", port: 8085 } }); await env.clearFirestore();
const von = (uid) => env.authenticatedContext(uid).firestore(), ich = von("ich"), lea = von("lea"), tom = von("tom"), max = von("max"), T = Date.now(), CODE = "abcdefgh23456789";
const setz = (db, pfad, d, o) => F.setDoc(F.doc(db, pfad), d, o || {}), lies = (db, pfad) => F.getDoc(F.doc(db, pfad));
await pruefe("eigenen Schutz-Stand anlegen", assertSucceeds(setz(ich, "nutzer/ich/daten/schutz", { code: CODE, blockiert: { max: "Max" }, versteckt: [], t: T })));
await pruefe("fremden Schutz-Stand lesen geht nicht (Code bleibt geheim)", assertFails(lies(lea, "nutzer/ich/daten/schutz")));
await pruefe("ohne Code eintragen geht nicht", assertFails(setz(lea, "freundschaften/lea_ich", { von: "lea", an: "ich", t: T })));
await pruefe("mit falschem Code geht nicht", assertFails(setz(lea, "freundschaften/lea_ich", { von: "lea", an: "ich", t: T, code: "falschfalsch22" })));
await pruefe("bei Person ohne Code geht nicht", assertFails(setz(lea, "freundschaften/lea_tom", { von: "lea", an: "tom", t: T, code: "" })));
await pruefe("mit Code aus dem Link geht es", assertSucceeds(setz(lea, "freundschaften/lea_ich", { von: "lea", an: "ich", t: T, code: CODE })));
await pruefe("Blockierte kommen auch mit Code nicht rein", assertFails(setz(max, "freundschaften/max_ich", { von: "max", an: "ich", t: T, code: CODE })));
await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore(); // Bestand, wie er heute online liegt
  await setz(db, "freundschaften/ich_tom", { von: "ich", an: "tom", t: 1 }); await setz(db, "uebernahme/altich", { neu: "ich", t: 1 });
  await setz(db, "feed/weg_1", { uid: "weg", name: "Weg", t: T, titel: "Alt", sicht: ["weg"] }); await setz(db, "feed/weg_1/kommentare/ich_5", { uid: "ich", name: "Ich", t: 5, text: "alt" }); });
await pruefe("alte Freundschaft ohne Code gilt weiter", assertSucceeds((async () => { await setz(ich, "gym/ich", { name: "Ich", woche: 1, t: T }); await lies(tom, "gym/ich"); })()));
await pruefe("Fremde lesen den Wochenstand nicht", assertFails(lies(max, "gym/ich")));
await pruefe("Beiträge, Stark, Kommentare anlegen", assertSucceeds((async () => {
  await setz(ich, "feed/ich_1", { uid: "ich", name: "Ich", t: T, titel: "Push", sicht: ["ich", "lea", "tom"] }); await setz(lea, "feed/lea_1", { uid: "lea", name: "Lea", t: T, titel: "Beine", sicht: ["ich", "lea"] });
  await setz(lea, "feed/ich_1/kommentare/lea_1", { uid: "lea", name: "Lea", t: T, text: "stark" }); await setz(ich, "feed/lea_1/kommentare/ich_1", { uid: "ich", name: "Ich", t: T, text: "auch" }); await setz(lea, "feed/lea_1/kommentare/lea_2", { uid: "lea", name: "Lea", t: T, text: "danke" });
  await F.updateDoc(F.doc(ich, "feed/lea_1"), { likes: F.arrayUnion("ich") }); await setz(ich, "nutzer/ich/daten/kommentare", { ids: F.arrayUnion("lea_1/ich_1", "weg_1/ich_5") }, { merge: true }); await setz(ich, "nutzer/ich/daten/gym-stamm", { t: 1 }); await setz(lea, "nutzer/lea/daten/gym-stamm", { t: 1 }); })()));
await pruefe("fremde Zuordnung löschen geht nicht", assertFails(F.deleteDoc(F.doc(lea, "uebernahme/altich"))));
await pruefe("Konto löschen läuft durch", kontoDatenLoeschen(F, ich, "ich"));
await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore(), rest = [];
  for (const s of ["feed", "gym", "freundschaften", "uebernahme", "nutzer/ich/daten", "feed/ich_1/kommentare", "feed/lea_1/kommentare", "feed/weg_1/kommentare", "nutzer/lea/daten"]) for (const d of (await F.getDocs(F.collection(db, s))).docs) rest.push(s + "/" + d.id);
  await pruefe("danach ist nur noch Fremdes da: " + rest.join(", "), rest.sort().join() === ["feed/lea_1", "feed/lea_1/kommentare/lea_2", "feed/weg_1", "nutzer/lea/daten/gym-stamm"].join() ? Promise.resolve() : Promise.reject(new Error("Rest stimmt nicht")));
  await pruefe("Stark bei Lea ist zurückgenommen", ((await F.getDoc(F.doc(db, "feed/lea_1"))).data().likes || []).length ? Promise.reject(new Error("noch da")) : Promise.resolve()); });
await env.cleanup(); console.log(fehler ? fehler + " Fehler" : "Regeln: alles ok"); process.exit(fehler ? 1 : 0);
