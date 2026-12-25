// Für nachgebaute Clouds in den Tests: ergänzt einen Firestore-Ersatz um mergeFields und Transaktionen, wie sie src/11-abgleich.js braucht.
// Im Test: await ctx.addInitScript(require('./wolke.js')); dann in der Seite nach K.FB.fs = {…}: window.__wolke(K.FB.fs)
module.exports = () => { window.__wolke = (fs) => {
  const setzen = fs.setDoc;
  fs.setDoc = async (r, v, o) => {
    if (!o || !o.mergeFields) return setzen(r, v, o);
    const d = await fs.getDoc(r), neu = d.exists() ? JSON.parse(JSON.stringify(d.data())) : {};
    for (const f of o.mergeFields) { const i = f.indexOf('.'), a = i < 0 ? f : f.slice(0, i), b = f.slice(i + 1); if (i < 0) neu[a] = v[a]; else (neu[a] = neu[a] || {})[b] = v[a][b]; }
    return setzen(r, neu);
  };
  fs.runTransaction = async (db, tun) => { const w = []; await tun({ get: (r) => fs.getDoc(r), set: (r, v, o) => { w.push(() => fs.setDoc(r, v, o)); }, delete: (r) => { w.push(() => fs.deleteDoc(r)); } }); for (const x of w) await x(); };
}; };
