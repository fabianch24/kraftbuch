"""Liefert zwei Stände der App (alt, neu) unter derselben Adresse aus und nimmt die Messwerte der Seite an.
Aufruf: python3 server.py <Ordner alt> <Ordner neu> <Austausch-Ordner>. Welcher Stand und welche Szene dran ist, steht in stand.json (schreibt Finger.swift)."""
import http.server, json, mimetypes, os, sys
ALT, NEU, AUS = sys.argv[1:4]
HIER = os.path.dirname(os.path.abspath(__file__))
def stand():
    try: return json.load(open(os.path.join(AUS, "stand.json")))
    except Exception: return {"nr": 0, "szene": "komm", "bau": "neu", "modus": ""}
class S(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def raus(self, daten, typ="application/json", code=200):
        self.send_response(code); self.send_header("content-type", typ); self.send_header("content-length", str(len(daten))); self.send_header("cache-control", "no-store"); self.end_headers(); self.wfile.write(daten)
    def do_GET(self):
        u = self.path.split("?")[0].split("#")[0]
        if u == "/stand": return self.raus(json.dumps(stand()).encode())
        if u == "/szene.js": return self.raus(open(os.path.join(HIER, "szene.js"), "rb").read(), "text/javascript")
        if u.endswith("sw.js"): return self.raus(b"", code=404)
        if u.endswith("/"): u += "index.html"
        wurzel = os.path.realpath(ALT if stand().get("bau") == "alt" else NEU); d = os.path.realpath(wurzel + u)
        if not d.startswith(wurzel + os.sep) or not os.path.isfile(d): return self.raus(b"", code=404)
        b = open(d, "rb").read()
        if d.endswith("index.html"): b = b.replace(b"<head>", b'<head><script src="/szene.js"></script>', 1)
        self.raus(b, mimetypes.guess_type(d)[0] or "application/octet-stream")
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get("content-length") or 0)); x = json.loads(b or b"{}")
        with open(os.path.join(AUS, "messung.jsonl"), "ab") as f: f.write(b + b"\n")
        if x.get("was") == "bereit":
            with open(os.path.join(AUS, "bereit.tmp"), "wb") as f: f.write(b)
            os.replace(os.path.join(AUS, "bereit.tmp"), os.path.join(AUS, "bereit.json"))
        self.raus(b"{}")
http.server.ThreadingHTTPServer(("127.0.0.1", 8090), S).serve_forever()
