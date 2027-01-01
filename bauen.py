# Baut das Kraftbuch (eigene Website, Gym-Tagebuch) nach website.
# Aufruf: python3 bauen.py    (braucht Pillow für die App-Symbole)
# Öffentlich sind nur: index.html, einladung.html, teilen.html, ueber(-en).html, vorschau.jpg, robots.txt, sitemap.xml, datenschutz.html, regeln.html, konto-loeschen.html (wenn freigeschaltet), manifest.webmanifest, sw.js, cloud.json, studien.json, katalog.json, version.json, anleitung/, _headers, Symbole, Übungsbilder und die Firebase-Bausteine.
import glob, hashlib, json, os, pathlib, re, shutil, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(HIER, "website")
FIREBASE_VERSION = "12.19.0"  # wie im Klausurtrainer (src/website.py)
DUNKEL, KREIDE, BLAU, ROT, GELB = "#121418", "#F1EFEA", "#2F6BEA", "#D9483B", "#F2C230"


def symbol(groesse):
    # ab 3.29: Fabians Logo (aufgeschlagenes Buch mit Hantel, symbol.png, 09.12.2026); die alte Zeichnung bleibt als Ersatz
    eigen = os.path.join(os.path.dirname(os.path.abspath(__file__)), "symbol.png")
    if os.path.exists(eigen): return Image.open(eigen).convert("RGB").resize((groesse, groesse), Image.LANCZOS)
    # Hantel aus Hantelscheiben (rot 25 kg, blau 20 kg, gelb 15 kg) auf dunklem Grund, 4-fach gezeichnet und verkleinert
    n = groesse * 4
    bild = Image.new("RGB", (n, n), DUNKEL)
    d = ImageDraw.Draw(bild)
    m, s = n / 2, n / 512
    d.rounded_rectangle([m - 190 * s, m - 9 * s, m + 190 * s, m + 9 * s], radius=9 * s, fill=KREIDE)  # Stange
    for seite in (-1, 1):
        for abstand, breite, hoehe, farbe in ((92, 34, 210, ROT), (128, 30, 170, BLAU), (160, 24, 120, GELB)):
            x = m + seite * abstand
            d.rounded_rectangle([x - breite / 2 * s, m - hoehe / 2 * s, x + breite / 2 * s, m + hoehe / 2 * s], radius=10 * s, fill=farbe)
        x = m + seite * 66
        d.rounded_rectangle([x - 6 * s, m - 30 * s, x + 6 * s, m + 30 * s], radius=4 * s, fill=KREIDE)  # Verschluss
    return bild.resize((groesse, groesse), Image.LANCZOS)


REPDB = "https://raw.githubusercontent.com/RepDB/exercise-dataset/f12da458a90f353a86c953f204304d5a8bd98275/"  # fester Stand, Lizenz in werkzeug/katalog.py


GRUND = (219, 241, 253)  # einheitlicher Hintergrund aller Übungsbilder (Mittel der RepDB-Hintergründe)


def vereinheitlichen(pfade, uid, aus):
    # Fabians Wunsch (Guide): Übungsbilder sauberer und einheitlicher. Alle RepDB-Bilder bekommen denselben Hintergrund, die Figur
    # steht mittig und füllt das Bild ähnlich stark, Start und Ende haben denselben Ausschnitt (kein Springen beim Wechsel). Ausgabe 4:3 wie in der App.
    from PIL import ImageChops, ImageFilter
    bilder, masken = [], []
    for pfad in pfade:
        b = Image.open(pfad).convert("RGB")
        ecken = [b.getpixel(xy) for xy in ((2, 2), (b.width - 3, 2), (2, b.height - 3), (b.width - 3, b.height - 3), (b.width // 2, 2))]
        grund = tuple(sorted(e[k] for e in ecken)[2] for k in range(3))  # Median der Ränder
        abstand = ImageChops.difference(b, Image.new("RGB", b.size, grund)).split()
        abstand = ImageChops.lighter(ImageChops.lighter(abstand[0], abstand[1]), abstand[2])
        deckung = abstand.point(lambda d: 0 if d <= 8 else 255 if d >= 18 else (d - 8) * 25)  # weicher Übergang statt harter Kante
        verschoben = Image.merge("RGB", [kanal.point(lambda v, o=GRUND[k] - grund[k]: max(0, min(255, v + o))) for k, kanal in enumerate(b.split())])
        bilder.append(Image.composite(verschoben, Image.new("RGB", b.size, GRUND), deckung))
        masken.append(deckung.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(5)))  # Rauschen entfernen
    w, hh = bilder[0].size
    kaesten = [m.getbbox() for m in masken if m.getbbox()]
    if kaesten:
        l, o, r, u = min(k[0] for k in kaesten), min(k[1] for k in kaesten), max(k[2] for k in kaesten), max(k[3] for k in kaesten)
    else:
        l, o, r, u = 0, 0, w, hh
    bw = max((r - l) * 1.16, (u - o) * 1.16 * 4 / 3, 640 / 1.8)  # 8 % Rand je Seite, Format 4:3, höchstens 1,8-fach vergrößert
    bh = bw * 3 / 4
    mx, my = (l + r) / 2, (o + u) / 2
    box = (round(mx - bw / 2), round(my - bh / 2), round(mx + bw / 2), round(my + bh / 2))
    for n, b in enumerate(bilder):
        flaeche = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), GRUND)
        flaeche.paste(b, (-box[0], -box[1]))
        flaeche.resize((640, 480), Image.LANCZOS).save(os.path.join(aus, f"{uid}-{n}.webp"), "WEBP", quality=82, method=5)
        if n == 0:
            s = max(r - l, u - o) * 1.12
            k = (round(mx - s / 2), round(my - s / 2), round(mx + s / 2), round(my + s / 2))
            vorschau = Image.new("RGB", (k[2] - k[0], k[3] - k[1]), GRUND); vorschau.paste(b, (-k[0], -k[1]))
            vorschau.resize((112, 112), Image.LANCZOS).save(os.path.join(aus, uid + "-k.webp"), "WEBP", quality=72, method=5)


EXTRA = {  # je Eintrag: RepDB-Bild, Schritte, Tipps, englische Schritte, englische Tipps
    # Fabians Wunsch 27.11.: Skullcrusher mit SZ-Stange auf der Schrägbank (Bild: liegendes Trizepsdrücken mit SZ-Stange)
    "sz-schraeg-skull": ("ez-bar-lying-tricep-extension", ["Stelle die Schrägbank auf etwa 30 Grad und leg dich mit den Füßen fest am Boden darauf.",
        "Halte die SZ-Stange mit schulterbreitem Griff über der Brust, die Oberarme zeigen leicht nach hinten.", "Beuge nur die Ellbogen und senke die Stange kontrolliert Richtung Stirn oder knapp dahinter.",
        "Strecke die Arme wieder, ohne die Ellbogen nach außen fallen zu lassen."], ["Die Oberarme bleiben während der Bewegung möglichst ruhig.", "Wähle ein Gewicht, das du ohne Schwung bewegen kannst."],
        ["Set the bench to about 30 degrees and lie down with your feet firmly on the floor.", "Hold the EZ bar with a shoulder-width grip above your chest, upper arms angled slightly back.",
        "Bend only your elbows and lower the bar under control towards your forehead or just behind it.", "Straighten your arms again without letting your elbows flare out."],
        ["Keep your upper arms as still as possible during the movement.", "Pick a weight you can move without swinging."]),
    # Fabians Wunsch 04.12.: einarmige Bizepscurls am Kabelturm (Bild: Curl am Kabel)
    "kabelcurl-einarmig": ("cable-curl", ["Stell den Kabelzug ganz nach unten und häng einen Einzelgriff ein.", "Stell dich seitlich oder frontal zum Turm und greif mit einer Hand im Untergriff, der Arm ist gestreckt.",
        "Beuge den Ellbogen und zieh den Griff Richtung Schulter, der Oberarm bleibt dabei am Körper.", "Senke den Griff langsam, bis der Arm wieder gestreckt ist, dann die andere Seite."],
        ["Mach mit beiden Armen gleich viele Wiederholungen und beginne mit der schwächeren Seite.", "Lehn dich nicht zurück, damit der Bizeps die Arbeit macht."],
        ["Set the cable to the lowest position and attach a single handle.", "Stand side-on or facing the cable and grip with one hand, palm up, arm straight.",
        "Bend your elbow and pull the handle towards your shoulder, keeping your upper arm against your body.", "Lower the handle slowly until your arm is straight, then do the other side."],
        ["Do the same number of reps with both arms and start with your weaker side.", "Don't lean back, so your biceps do the work."]),
}


# Eigene Geräte-Übungen, für die es kein freies Bild gibt (RepDB hat sie nicht, ab 3.239): nur die Anleitung. Sobald ein eigenes Bildpaar
# als werkzeug/vorschau/<Kennung>-0.webp und -1.webp liegt, zeigt die App es von selbst. Je Eintrag: Schritte, Tipps, englisch ebenso.
NUR_ANLEITUNG = {
    "schraeg-brustpresse": (["Stell den Sitz so ein, dass die Griffe etwa auf Höhe der oberen Brust liegen.",
        "Lehn Rücken und Kopf an das Polster, stell die Füße fest auf und zieh die Schulterblätter nach hinten unten.",
        "Drück die Griffe nach vorn oben, bis die Arme fast gestreckt sind.", "Führ die Griffe langsam zurück, bis du eine Dehnung in der Brust spürst."],
        ["Die Schultern bleiben am Polster und wandern nicht nach vorn.", "Halte die Handgelenke gerade über den Ellbogen."],
        ["Set the seat so the handles are about level with your upper chest.", "Rest your back and head against the pad, plant your feet and pull your shoulder blades back and down.",
        "Press the handles forward and up until your arms are almost straight.", "Bring the handles back slowly until you feel a stretch in your chest."],
        ["Keep your shoulders on the pad instead of rolling them forward.", "Keep your wrists straight and in line with your elbows."]),
    "pullover-maschine": (["Stell den Sitz so ein, dass deine Schultergelenke auf Höhe der Drehachse sind, und schnall dich an, falls es einen Gurt gibt.",
        "Hol den Bügel mit dem Fußhebel nach vorn (falls vorhanden), leg die Ellbogen auf die Polster und fass den Bügel locker.",
        "Lass den Fußhebel los und drück die Ellbogen in einem Bogen nach unten bis an die Körperseiten.", "Lass die Arme langsam wieder nach oben, bis der Rücken gut gedehnt ist.",
        "Halte am Ende den Bügel mit dem Fußhebel fest, bevor du die Arme herausnimmst."],
        ["Die Kraft kommt aus den Ellbogen und dem breiten Rücken, die Hände führen nur.", "Geh nur so weit nach oben, wie es die Schultern ohne Schmerz zulassen."],
        ["Set the seat so your shoulder joints line up with the pivot, and fasten the belt if there is one.",
        "Use the foot pedal to bring the bar forward (if there is one), place your elbows on the pads and hold the bar lightly.",
        "Release the pedal and drive your elbows down in an arc to your sides.", "Let your arms rise slowly until you feel a good stretch in your back.",
        "When you finish, hold the bar with the foot pedal before taking your arms out."],
        ["Drive with your elbows and lats, your hands only guide.", "Only go as far up as your shoulders allow without pain."]),
    "belt-squat": (["Leg den Gurt um die Hüfte, knapp über den Hüftknochen bis übers Gesäß, und häng die Kette oder den Haken ein.",
        "Stell dich etwa schulterbreit auf die Trittflächen, richte dich auf und entriegle die Sicherung.",
        "Geh mit aufrechtem Oberkörper in die Hocke, bis die Oberschenkel mindestens waagerecht sind.",
        "Drück dich über den ganzen Fuß wieder hoch.", "Verriegle nach dem Satz die Sicherung, erst dann den Gurt lösen."],
        ["Halte dich an den Griffen nur fürs Gleichgewicht fest, nicht zum Hochziehen.", "Die Knie zeigen in Richtung der Zehen, die Fersen bleiben unten."],
        ["Put the belt around your hips, just above the hip bones and across your glutes, and attach the chain or hook.",
        "Stand on the platforms about shoulder-width apart, straighten up and release the safety catch.",
        "Squat down with an upright torso until your thighs are at least parallel to the floor.", "Drive back up through your whole foot.",
        "After the set, lock the safety catch before unclipping the belt."],
        ["Hold the handles only for balance, don't pull yourself up with them.", "Keep your knees in line with your toes and your heels down."]),
    "pendulum-squat": (["Stell dich mit den Schultern unter die Polster, den Rücken an die Rückenlehne, die Füße etwa schulterbreit auf die Platte.",
        "Drück dich leicht nach oben und entriegle die Sicherungsgriffe.", "Geh langsam so tief in die Hocke, wie Rücken am Polster und Fersen auf der Platte bleiben.",
        "Drück dich über den ganzen Fuß wieder hoch, ohne die Knie hart durchzustrecken.", "Verriegle nach dem Satz die Sicherung, bevor du aussteigst."],
        ["Fang mit wenig Gewicht an, unten ist die Übung deutlich schwerer als oben.", "Füße weiter vorn entlasten die Knie, weiter hinten treffen sie den Oberschenkel stärker."],
        ["Step in with your shoulders under the pads, back against the backrest and feet about shoulder-width on the plate.",
        "Push up slightly and release the safety handles.", "Lower yourself slowly as far as you can while your back stays on the pad and your heels on the plate.",
        "Drive back up through your whole foot without snapping your knees straight.", "After the set, lock the safety before stepping out."],
        ["Start light, the bottom is much harder than the top.", "Feet further forward are easier on the knees, further back hit the quads harder."]),
}


def laden(url, ziel):
    if not os.path.exists(ziel):
        with urllib.request.urlopen(url, timeout=60) as r: daten = r.read(30_000_000)
        open(ziel + ".tmp", "wb").write(daten); os.replace(ziel + ".tmp", ziel)
    return ziel


def repdb():
    # Kraftbuch 3.0: Übungskatalog, Anleitungen und Illustrationen von RepDB (Exercise data by RepDB, repdb.co). Zwischenspeicher .cache/repdb
    # (in GitHub Actions über actions/cache). Bilder nur verkleinert (erlaubt), nie als Datensatz weitergegeben. Rückgabe: {Kennung: 2 Start und Ende, 1 ein Bild}
    cache = os.path.join(HIER, ".cache", "repdb"); os.makedirs(os.path.join(cache, "bilder"), exist_ok=True)
    quelle = laden(REPDB + "exercises.json", os.path.join(cache, "exercises.json"))
    sys.path.insert(0, os.path.join(HIER, "werkzeug")); import katalog
    katalog.ZIEL = pathlib.Path(ZIEL); katalog.main(quelle)
    anl = json.load(open(os.path.join(ZIEL, "anleitung.json"), encoding="utf-8")); os.remove(os.path.join(ZIEL, "anleitung.json"))
    os.makedirs(os.path.join(ZIEL, "anleitung"))
    for uid, a in anl.items(): json.dump(a, open(os.path.join(ZIEL, "anleitung", uid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    zeilen = json.load(open(os.path.join(ZIEL, "katalog.json"), encoding="utf-8"))["uebungen"]
    auftraege = [(z[0], z[1], teil) for z in zeilen for teil in (("start", "peak") if z[9] == "sp" else ("main",))]
    def hole(a):
        try: return a, laden(REPDB + "images/flat/" + a[1] + "-" + a[2] + ".webp", os.path.join(cache, "bilder", a[1] + "-" + a[2] + ".webp"))
        except Exception as e: print("Bild fehlt:", a[1], a[2], e); return a, None
    with ThreadPoolExecutor(16) as ex: ergebnisse = list(ex.map(hole, auftraege))
    aus, da = os.path.join(ZIEL, "abb"), {}
    os.makedirs(aus, exist_ok=True)
    gruppen = {}
    for (uid, rid, teil), pfad in ergebnisse:
        if not pfad: continue
        try:
            with Image.open(pfad) as b: b.verify()
            with Image.open(pfad) as b:
                if not (100 <= b.width <= 4000 and 100 <= b.height <= 4000): raise ValueError("unpassende Größe")
            gruppen.setdefault(uid, {})[1 if teil == "peak" else 0] = pfad
        except Exception as e:
            print("Bild unbrauchbar:", rid, teil, e)
    for uid, teile in gruppen.items():
        if 0 not in teile: continue
        reihe = [teile[n] for n in sorted(teile)]
        vereinheitlichen(reihe, uid, aus)
        da[uid] = len(reihe)
    # ab 3.185 (Fabian: „beim Latziehen ist noch das falsche Vorschaubild“): Übungen mit eigenem Video bekommen Standbilder daraus (Start, Ende)
    eigene = os.path.join(HIER, "werkzeug", "vorschau")
    for n in sorted(os.listdir(eigene)):
        if n.endswith("-0.webp"):
            uid = n[:-7]; reihe = [os.path.join(eigene, f"{uid}-{i}.webp") for i in (0, 1)]
            vereinheitlichen(reihe, uid, aus); da[uid] = 2
    # Eigene Übungen ohne RepDB-Eintrag: Bild der ähnlichsten RepDB-Übung (gleicher Zeichenstil) und eine kurze Anleitung
    for uid, (rid, schritte, tipps, *en) in EXTRA.items():
        vereinheitlichen([laden(REPDB + "images/flat/" + rid + "-" + teil + ".webp", os.path.join(cache, "bilder", rid + "-" + teil + ".webp")) for teil in ("start", "peak")], uid, aus)
        da[uid] = 2
        json.dump([schritte, tipps, *en], open(os.path.join(ZIEL, "anleitung", uid + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    for uid, texte in NUR_ANLEITUNG.items():
        json.dump(texte, open(os.path.join(ZIEL, "anleitung", uid + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    eigene_fotos(os.path.join(HIER, "werkzeug", "fotos"), aus, da)
    print("RepDB:", len(zeilen), "Übungen,", len(da), "mit Bild")
    return da


def eigene_fotos(ordner, aus, da):
    # Selbst gefilmte Übungen (werkzeug/video_filmen.py): echte Fotos, darum ohne vereinheitlichen() (das färbt den Hintergrund um).
    # Sie ersetzen die fremden Bilder derselben Übung.
    if not os.path.isdir(ordner): return
    from PIL import ImageOps
    for n in sorted(os.listdir(ordner)):
        if not n.endswith("-0.webp"): continue
        uid = n[:-7]
        for i in (0, 1):
            b = ImageOps.fit(Image.open(os.path.join(ordner, f"{uid}-{i}.webp")).convert("RGB"), (640, 480), Image.LANCZOS)
            b.save(os.path.join(aus, f"{uid}-{i}.webp"), "WEBP", quality=80, method=5)
            if i == 0: ImageOps.fit(b, (112, 112), Image.LANCZOS).save(os.path.join(aus, uid + "-k.webp"), "WEBP", quality=72, method=5)
        da[uid] = 2


ADRESSE = "https://fabians-kraftbuch.netlify.app/"


def ankommen():
    # ab 3.225: Vorschau für geteilte Links (WhatsApp, iMessage lesen nur diese Angaben, nie den Teil hinter #). Die Seite reicht Code oder Plan im Browser an die App weiter.
    for name, titel, text in (("einladung", "Trainier mit mir im Kraftbuch", "Einladung zum Trainingstagebuch fürs Gym: eintragen, Fortschritt sehen, zusammen trainieren. Kostenlos."),
                              ("teilen", "Ein Trainingsplan für dich", "Im Kraftbuch ansehen und übernehmen. Kostenlos und ohne Anmeldung.")):
        open(os.path.join(ZIEL, name + ".html"), "w", encoding="utf-8").write(f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{titel} · Kraftbuch</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kraftbuch">
<meta property="og:title" content="{titel}">
<meta property="og:description" content="{text}">
<meta property="og:image" content="{ADRESSE}vorschau.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("./" + location.hash);</script>
</head>
<body><p><a href="./">Zum Kraftbuch</a></p></body>
</html>
""")
    shutil.copy(os.path.join(HIER, "vorschau.jpg"), os.path.join(ZIEL, "vorschau.jpg"))
    open(os.path.join(ZIEL, "robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\nSitemap: {ADRESSE}sitemap.xml\n")
    adressen = "".join(f"<url><loc>{ADRESSE}{p}</loc></url>" for p in ("", "ueber.html", "ueber-en.html"))
    open(os.path.join(ZIEL, "sitemap.xml"), "w", encoding="utf-8").write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{adressen}</urlset>\n')


def seiten(anbieter):
    # Ab 3.147 (Vorbereitung App Store): Datenschutz, Regeln und „Konto löschen“ als eigene Seiten (Adressen für die Store-Angaben); die App zeigt denselben Text.
    ordner = os.path.join(HIER, "src", "seiten")
    lies = lambda n: open(os.path.join(ordner, n), encoding="utf-8").read()
    esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
    kontakt = f'<a href="mailto:{esc(anbieter["kontakt"])}">{esc(anbieter["kontakt"])}</a>' if anbieter["kontakt"] else "Adresse wird gerade eingerichtet"
    if not anbieter["kontakt"]: print("ACHTUNG: Kontaktadresse fehlt noch (src/anbieter.json)")
    loeschen = open(os.path.join(HIER, "src", "31-konto-loeschen.js"), encoding="utf-8").read()
    an, aus = ("KONTO", "OHNE") if anbieter["kontoLoeschen"] else ("OHNE", "KONTO")  # Textteile je nachdem, ob „Konto löschen“ freigeschaltet ist
    # Ab 3.169 Datenschutz und Regeln auch auf Englisch (<name>.en.html -> <name>-en.html). Änderungen immer in beiden Fassungen.
    for name in ("datenschutz", "regeln", "datenschutz-en", "regeln-en", "ueber", "ueber-en") + (("konto-loeschen", "konto-loeschen-en") if anbieter["kontoLoeschen"] else ()):
        en = name.endswith("-en")
        inhalt = lies(name.replace("-en", ".en") + ".html"); titel, inhalt = inhalt.split("\n", 1)
        rahmen = lies("rahmen.html")
        if en:
            for a, b in (('lang="de"', 'lang="en"'), ("Zum Kraftbuch", "To Kraftbuch"), ('href="datenschutz.html">Datenschutz', 'href="datenschutz-en.html">Privacy'),
                         ('href="regeln.html">Regeln und Hinweise', 'href="regeln-en.html">Rules and notes'), ('href="konto-loeschen.html">Konto löschen', 'href="konto-loeschen-en.html">Delete account')):
                assert a in rahmen, a; rahmen = rahmen.replace(a, b)
        andere, wort = (name[:-3], "Deutsch") if en else (name + "-en", "English")
        if name != "konto-loeschen" or anbieter["kontoLoeschen"]:
            rahmen = rahmen.replace("</footer>", f' · <a href="{andere}.html">{wort}</a></footer>')
        if en and not anbieter["kontakt"]: kontakt = "address coming soon"
        elif anbieter["kontakt"]: kontakt = f'<a href="mailto:{esc(anbieter["kontakt"])}">{esc(anbieter["kontakt"])}</a>'
        else: kontakt = "Adresse wird gerade eingerichtet"
        s = rahmen.replace("{{INHALT}}", inhalt).replace("{{TITEL}}", titel.removeprefix("<!-- ").removesuffix(" -->"))
        s = s.replace("{{NAME}}", esc(anbieter.get("name_en", anbieter["name"]) if en else anbieter["name"])).replace("{{KONTAKT}}", kontakt).replace("{{FIREBASE}}", FIREBASE_VERSION).replace("/*LOESCHEN*/", loeschen)
        s = re.sub(rf"<!--{aus}-->.*?<!--/{aus}-->", "", s, flags=re.S).replace(f"<!--{an}-->", "").replace(f"<!--/{an}-->", "")
        assert "{{" not in s and "KONTO-->" not in s, name + ": Platzhalter offen"
        if name.startswith("ueber"):  # ab 3.225: Seiten für Suchmaschinen, ohne JavaScript lesbar
            text = "Free gym workout log: sets, weights, rest timer, training plan and progress. No sign-up, works offline." if en else "Kostenloses Trainingstagebuch fürs Gym: Sätze, Gewichte, Pausentimer, Trainingsplan und Fortschritt. Ohne Anmeldung, auch ohne Netz."
            kopf = f'<meta name="description" content="{text}">\n<link rel="canonical" href="{ADRESSE}{name}.html">\n<link rel="alternate" hreflang="de" href="{ADRESSE}ueber.html">\n<link rel="alternate" hreflang="en" href="{ADRESSE}ueber-en.html">\n<meta property="og:title" content="Kraftbuch">\n<meta property="og:description" content="{text}">\n<meta property="og:image" content="{ADRESSE}vorschau.jpg">\n<title>'
            s = s.replace("<title>", kopf, 1)
        open(os.path.join(ZIEL, name + ".html"), "w", encoding="utf-8").write(s)


def main():
    if os.path.isdir(ZIEL):
        shutil.rmtree(ZIEL)
    os.makedirs(os.path.join(ZIEL, "firebase", FIREBASE_VERSION))
    src = os.path.join(HIER, "src")
    stil = open(os.path.join(src, "stil.css"), encoding="utf-8").read() + "\n" + open(os.path.join(src, "fein.css"), encoding="utf-8").read() + "\n" + open(os.path.join(src, "designs.css"), encoding="utf-8").read() + "\n" + open(os.path.join(src, "umbau.css"), encoding="utf-8").read()  # ab 3.266 Feinschliff, ab 3.261 Designs zur Auswahl
    shutil.copytree(os.path.join(src, "schriften"), os.path.join(ZIEL, "schriften"))  # selbst ausgeliefert, nichts von Google; geladen wird nur, was das gewählte Design braucht
    app = "\n".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(src, "[0-9][0-9]-*.js"))))
    rumpf = open(os.path.join(src, "rumpf.html"), encoding="utf-8").read()
    html = rumpf.replace("/*STIL*/", stil).replace("/*APP*/", app)
    assert "/*APP*/" not in html and "/*STIL*/" not in html and html.count("const BILDER = {};") == 1
    html = html.replace("const BILDER = {};", "const BILDER = " + json.dumps(repdb(), separators=(",", ":")) + ";")
    media = os.path.join(HIER, "media")
    videos = sorted(f[:-4] for f in os.listdir(media) if f.endswith(".mp4")) if os.path.isdir(media) else []
    assert html.count("const VIDEOS = [];") == 1
    html = html.replace("const VIDEOS = [];", "const VIDEOS = " + json.dumps(videos) + ";")
    # Englische Oberfläche (ab 3.4): Wörterbuch aus src/i18n_en.json (KI, werkzeug/uebersetzen.mjs) und src/i18n_fix.json (Korrekturen von Hand)
    woerter = {}
    for name in ("i18n_en.json", "i18n_fix.json"):
        pfad = os.path.join(src, name)
        if os.path.exists(pfad): woerter.update(json.load(open(pfad, encoding="utf-8")))
    assert html.count("const I18N_EN = {};") == 1
    html = html.replace("const I18N_EN = {};", "const I18N_EN = " + json.dumps(woerter, ensure_ascii=False, separators=(",", ":")) + ";")
    anbieter = json.load(open(os.path.join(src, "anbieter.json"), encoding="utf-8"))
    assert html.count('const VERSION_FRUEH = "";') == 1
    html = html.replace('const VERSION_FRUEH = "";', 'const VERSION_FRUEH = "' + re.search(r'const VERSION = "([^"]+)"', app).group(1) + '";')
    assert html.count('const KONTAKT = "", KONTO_WEG = false;') == 1
    html = html.replace('const KONTAKT = "", KONTO_WEG = false;', f'const KONTAKT = {json.dumps(anbieter["kontakt"])}, KONTO_WEG = {json.dumps(anbieter["kontoLoeschen"])};')
    open(os.path.join(ZIEL, "index.html"), "w", encoding="utf-8").write(html)
    seiten(anbieter)
    ankommen()
    # Wie im Klausurtrainer (src/website.py): Auth und Firestore importieren firebase-app.js sonst von gstatic.com, dann gibt es
    # zwei App-Instanzen und getAuth scheitert („Component auth has not been registered yet“). Der Import zeigt auf die Kopie daneben.
    cdn = f'from"https://www.gstatic.com/firebasejs/{FIREBASE_VERSION}/firebase-app.js"'
    for f in ("firebase-app.js", "firebase-auth.js", "firebase-firestore.js"):
        s = open(os.path.join(HIER, "firebase", f), encoding="utf-8").read()
        if f != "firebase-app.js":
            assert s.count(cdn) == 1, f + ": Import von firebase-app.js nicht gefunden"
            s = s.replace(cdn, 'from"./firebase-app.js"')
        open(os.path.join(ZIEL, "firebase", FIREBASE_VERSION, f), "w", encoding="utf-8").write(s)
    shutil.copy(os.path.join(HIER, "cloud.json"), os.path.join(ZIEL, "cloud.json"))  # ab 3.30 eigenes Firebase-Projekt (nicht mehr src/cloud.json des Klausurtrainers)
    # Übungsvideos (ab 3.26): media/*.mp4 liegen öffentlich unter media/
    if os.path.isdir(os.path.join(HIER, "media")): shutil.copytree(os.path.join(HIER, "media"), os.path.join(ZIEL, "media"))
    # Studien: nur die Felder, die die App zeigt (ohne Arbeitslisten der Automatik)
    quellen = json.load(open(os.path.join(HIER, "studien", "quellen.json"), encoding="utf-8"))
    datei = os.path.join(HIER, "studien", "studien.json")
    daten = json.load(open(datei, encoding="utf-8")) if os.path.exists(datei) else {"eintraege": []}
    felder = ("pmid", "doi", "titel", "autoren", "jahr", "journal", "art", "thema", "kern", "kurz", "ergebnis", "praxis", "grenzen", "studien", "teilnehmer", "aufgenommen", "en")  # "en" ab 3.210: fehlte, darum standen die Studien auf Englisch halb deutsch
    json.dump({"stand": daten.get("stand"), "themen": quellen["themen"], "eintraege": [{k: e.get(k) for k in felder} for e in daten.get("eintraege", [])]},
              open(os.path.join(ZIEL, "studien.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for name, groesse in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180), ("favicon-64.png", 64)):
        symbol(groesse).save(os.path.join(ZIEL, name), optimize=True)
    manifest = {"name": "Kraftbuch", "short_name": "Kraftbuch", "description": "Dein Trainingstagebuch fürs Gym", "lang": "de",
                "start_url": "./", "scope": "./", "display": "standalone", "background_color": DUNKEL, "theme_color": DUNKEL,
                "icons": [{"src": "icon-192.png?2", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
                          {"src": "icon-512.png?2", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
    json.dump(manifest, open(os.path.join(ZIEL, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # Offline-Hilfe (ab 3.26, Fabian: „richtiges App-Gefühl, das auch offline funktioniert“, „auch ohne WLAN Übungen aussuchen“):
    # Die App startet sofort aus dem Speicher und holt sich im Hintergrund den neuen Stand (wie native Apps). Katalog, Studien und die kleinen
    # Übungsbilder werden nach dem Einrichten im Hintergrund vorgeladen; Bilder und Anleitungen liegen in einem eigenen Speicher, der Updates übersteht.
    version = hashlib.sha1((html + open(os.path.join(ZIEL, "cloud.json"), encoding="utf-8").read()).encode("utf-8")).hexdigest()[:10]  # ab 3.30.1 auch cloud.json: sonst blieb die alte Konfiguration im Speicher des Geräts
    vorab = ["./", "einladung.html", "teilen.html", "manifest.webmanifest", "cloud.json", "katalog.json", "studien.json", "datenschutz.html", "regeln.html", "datenschutz-en.html", "regeln-en.html", "icon-192.png", "apple-touch-icon.png"] + [f"firebase/{FIREBASE_VERSION}/{f}" for f in ("firebase-app.js", "firebase-auth.js", "firebase-firestore.js")]
    import re as _re; stand = (_re.search(r'const BILD_STAND = "([^"]*)"', app) or [None, ""])[1]  # Bilder werden mit ?Stand geladen
    klein = sorted(f"abb/{n}{stand}" for n in os.listdir(os.path.join(ZIEL, "abb")) if n.endswith("-k.webp")) if os.path.isdir(os.path.join(ZIEL, "abb")) else []
    sw = f"""const CACHE = "kraftbuch-{version}", DAUER = "kraftbuch-bilder-1", VORAB = {json.dumps(vorab)}, KLEIN = {json.dumps(klein, separators=(",", ":"))};
self.addEventListener("install", (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(VORAB)).then(() => self.skipWaiting())); }});
self.addEventListener("activate", (e) => {{
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== DAUER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
  bilder(); // ab 3.228: nicht in waitUntil. Solange „activate“ lief, wartete jeder Aufruf der App darauf, im toten WLAN blieb sie weiß
  vorrat();
}});
// ab 3.233: Fehlendes aus VORAB nachholen. Versionen vor 3.228 leerten beim Update den Speicher, während er gerade gefüllt wurde:
// Danach ging die App ohne Netz nicht auf, und die Anmelde-Bausteine fehlten bis zur übernächsten Version.
const vorrat = () => caches.open(CACHE).then(async (c) => {{
  for (const u of VORAB) if (!(await c.match(u))) await c.add(u).catch(() => {{}});
}}).catch(() => {{}});
let amLaden = null; // die kleinen Übungsbilder, die noch fehlen
const bilder = () => amLaden || (amLaden = caches.open(DAUER).then(async (c) => {{
  const da = new Set((await c.keys()).map((r) => r.url)), fehlt = KLEIN.filter((u) => !da.has(new URL(u, location).href));
  for (let i = 0; i < fehlt.length; i += 24) await Promise.all(fehlt.slice(i, i + 24).map((u) => c.add(u).catch(() => {{}})));
}}).catch(() => {{}}).finally(() => {{ amLaden = null; }}));
const holen = (req, c) => fetch(req).then((r) => {{ if (r.ok) c.put(req, r.clone()); return r; }});
self.addEventListener("fetch", (e) => {{
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\\.mp4$/.test(u.pathname)) return; // Videos (Bereichsanfragen) lädt der Browser selbst
  if (e.request.cache === "no-store") return; // ab 3.179: Update-Suche geht am Speicher vorbei (jede Abfrage blieb sonst als eigene Kopie liegen)
  if (/\\.(webp|png|woff2)$/.test(u.pathname) || u.pathname.includes("/anleitung/")) {{ // Bilder und Anleitungen: aus dem Speicher, sonst laden und merken
    e.respondWith(caches.match(e.request).then((r) => r || caches.open(DAUER).then((c) => holen(e.request, c)))); return; }}
  if (u.pathname.includes("/firebase/")) {{ e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((r) => r || fetch(e.request))); return; }}
  const start = new URL("./", location).pathname, seite = e.request.mode === "navigate" && (u.pathname === start || u.pathname === start + "index.html"); // ab 3.147: datenschutz.html und andere Seiten sind nicht die App
  const schluessel = seite ? "./" : e.request;
  if (seite) e.waitUntil(Promise.all([bilder(), vorrat()])); // beim Öffnen nachholen, was noch fehlt
  e.respondWith(caches.open(CACHE).then(async (c) => {{ // sofort aus dem Speicher, im Hintergrund erneuern
    const alt = await c.match(schluessel, {{ ignoreSearch: seite }}), neu = fetch(e.request).then((r) => {{ if (r.ok) c.put(schluessel, r.clone()); return r; }});
    if (alt) {{ e.waitUntil(neu.catch(() => {{}})); return alt; }}
    return seite ? neu.catch(() => c.match("./")) : neu;
  }}));
}});
"""
    open(os.path.join(ZIEL, "sw.js"), "w", encoding="utf-8").write(sw)
    nummer = _re.search(r'const VERSION = "([^"]+)"', app).group(1)  # ab 3.179: die App fragt nur diese kleine Datei nach Updates
    json.dump({"version": nummer}, open(os.path.join(ZIEL, "version.json"), "w", encoding="utf-8"))
    open(os.path.join(ZIEL, "_headers"), "w", encoding="utf-8").write("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: frame-ancestors 'self' https://fabians-ki-zentrale.netlify.app
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/index.html
  Cache-Control: no-cache
/
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/cloud.json
  Cache-Control: no-cache
/version.json
  Cache-Control: no-cache
/studien.json
  Cache-Control: no-cache
/firebase/*
  Cache-Control: public, max-age=31536000, immutable
/abb/*
  Cache-Control: public, max-age=2592000
/schriften/*
  Cache-Control: public, max-age=31536000, immutable
""")
    print("Kraftbuch gebaut:", ", ".join(sorted(os.path.relpath(p, ZIEL) for p in glob.glob(os.path.join(ZIEL, "**", "*"), recursive=True) if os.path.isfile(p))), "· App", round(len(html) / 1024), "KB")


if __name__ == "__main__":
    main()
