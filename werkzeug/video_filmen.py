#!/usr/bin/env python3
"""Selbst gefilmte Handyvideos ins Kraftbuch bringen (Ablauf: doku/filmen.md). Braucht ffmpeg und Pillow.
  python3 werkzeug/video_filmen.py ansehen /tmp/blaetter roh1.mov roh2.mp4 …   (oder ein Ordner)
      je Video ein Übersichtsbild mit Zeitmarken: welche Übung ist es, von wann bis wann geht eine saubere Wiederholung?
  python3 werkzeug/video_filmen.py einbauen roh.mov <Kennung> --von 2.1 --bis 5.4 [--ende 3.6] [--x .5 --y .5] [--ganz] [--pendel]
      schreibt media/<Kennung>.mp4 und die Standbilder werkzeug/fotos/<Kennung>-0.webp (Start) und -1.webp (Ende)
--x/--y: wo der 4:3-Ausschnitt sitzt (0 links/oben, 1 rechts/unten). --ganz: nichts abschneiden, Rand auffüllen (Hochkant-Aufnahmen).
--pendel: hin und dieselben Bilder zurück (wenn nur eine Richtung sauber ist). Rohvideos nie ins Repo legen (öffentlich, Ortsangaben)."""
import argparse, json, os, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw

HIER = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B, H, FPS, UEBER = 720, 540, 24, 6
RAND = "0xD1EAF7"  # wie .clip.video in src/stil.css


def info(datei):
    d = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=color_transfer:format=duration", "-of", "json", datei]))
    return float(d["format"]["duration"]), d["streams"][0].get("color_transfer", "")


def farben(datei):
    # iPhones filmen oft in HDR; ohne Umrechnen sieht das Video blass und grau aus
    if info(datei)[1] not in ("arib-std-b67", "smpte2084"): return ""
    return "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"


def ansehen(ziel, dateien):
    os.makedirs(ziel, exist_ok=True)
    liste = []
    for d in dateien:
        if os.path.isdir(d): liste += sorted(os.path.join(d, f) for f in os.listdir(d) if f.lower().endswith((".mov", ".mp4", ".m4v")))
        else: liste.append(d)
    for nr, datei in enumerate(liste, 1):
        dauer = info(datei)[0]
        schritt = max(.4, dauer / 30)
        zeiten = [i * schritt for i in range(int(dauer / schritt) + 1) if i * schritt < dauer - .05]
        bilder = []
        with tempfile.TemporaryDirectory() as tmp:
            for i, t in enumerate(zeiten):
                p = os.path.join(tmp, f"{i}.jpg")
                subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", datei, "-frames:v", "1", "-vf",
                                farben(datei) + "scale=320:320:force_original_aspect_ratio=decrease", p], check=True)
                if os.path.exists(p): bilder.append((t, Image.open(p).convert("RGB")))
        if not bilder: print("Kein Bild:", datei); continue
        w, h = bilder[0][1].size
        blatt = Image.new("RGB", (w * 5, h * ((len(bilder) + 4) // 5)), "white")
        for i, (t, b) in enumerate(bilder):
            x, y = i % 5 * w, i // 5 * h
            blatt.paste(b, (x, y)); z = ImageDraw.Draw(blatt)
            z.rectangle([x, y, x + 44, y + 14], fill="black"); z.text((x + 3, y + 2), f"{t:.1f}s", fill="white")
        aus = os.path.join(ziel, f"{nr:02d}-{os.path.splitext(os.path.basename(datei))[0]}.jpg")
        blatt.save(aus, quality=80)
        print(f"{aus}  ({dauer:.1f} s, {os.path.getsize(datei) / 1e6:.1f} MB)")


def einbauen(a):
    if not re.fullmatch(r"[a-z0-9-]+", a.kennung): sys.exit("Kennung: nur Kleinbuchstaben, Ziffern und Bindestriche")
    if f'"{a.kennung}"' not in open(os.path.join(HIER, "src", "10-kern.js"), encoding="utf-8").read():
        print("Hinweis:", a.kennung, "steht nicht in src/10-kern.js. Richtig nur, wenn es eine Katalog-Kennung ist.")
    dauer = info(a.roh)[0]
    bis = min(a.bis or dauer, dauer)
    laenge = bis - a.von
    if laenge < 1: sys.exit("Ausschnitt ist kürzer als 1 Sekunde")
    if a.ganz: bild = f"scale={B}:{H}:force_original_aspect_ratio=decrease,pad={B}:{H}:(ow-iw)/2:(oh-ih)/2:color={RAND}"
    else: bild = f"crop='min(iw,ih*4/3)':'min(ih,iw*3/4)':'(iw-ow)*{a.x}':'(ih-oh)*{a.y}',scale={B}:{H}"
    vf = farben(a.roh) + bild + f",setsar=1,fps={FPS}"
    os.makedirs(os.path.join(HIER, "media"), exist_ok=True); os.makedirs(os.path.join(HIER, "werkzeug", "fotos"), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a.von), "-t", str(laenge), "-i", a.roh, "-map", "0:v:0", "-vf", vf, os.path.join(tmp, "%04d.png")], check=True)
        n = len([f for f in os.listdir(tmp) if f.endswith(".png")])
        pfad = lambda i: os.path.join(tmp, f"{i + 1:04d}.png")
        ende = n // 2 if a.ende is None else max(0, min(n - 1, round((a.ende - a.von) * FPS)))
        for i, k in enumerate((0, ende)):
            Image.open(pfad(k)).convert("RGB").resize((640, 480), Image.LANCZOS).save(os.path.join(HIER, "werkzeug", "fotos", f"{a.kennung}-{i}.webp"), "WEBP", quality=80, method=5)
        if a.pendel:
            reihe = [Image.open(pfad(i)).convert("RGB") for i in range(n)]
            reihe += reihe[-2:0:-1]
        else:  # weiche Schleife: die letzten Bilder blenden ins erste über
            erstes = Image.open(pfad(0)).convert("RGB")
            reihe = (Image.open(pfad(i)).convert("RGB") if i < n - UEBER else Image.blend(Image.open(pfad(i)).convert("RGB"), erstes, (i - n + UEBER + 1) / (UEBER + 1)) for i in range(n))
        aus = os.path.join(HIER, "media", a.kennung + ".mp4")
        # -map_metadata -1: keine Orts- und Geräteangaben aus dem Handy ins öffentliche Repo; -an: kein Ton
        p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{B}x{H}", "-r", str(FPS), "-i", "-", "-an", "-map_metadata", "-1",
            "-c:v", "libx264", "-profile:v", "main", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", aus], stdin=subprocess.PIPE)
        for b in reihe: p.stdin.write(b.tobytes())
        p.stdin.close()
        if p.wait(): sys.exit("ffmpeg ist gescheitert")
    kb = os.path.getsize(aus) // 1024
    print(f"{aus}: {info(aus)[0]:.1f} s, {kb} KB" + ("  (groß: kürzer schneiden)" if kb > 900 else ""))


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
u = p.add_subparsers(dest="was", required=True)
s = u.add_parser("ansehen"); s.add_argument("ziel"); s.add_argument("dateien", nargs="+")
e = u.add_parser("einbauen"); e.add_argument("roh"); e.add_argument("kennung")
e.add_argument("--von", type=float, default=0); e.add_argument("--bis", type=float); e.add_argument("--ende", type=float)
e.add_argument("--x", type=float, default=.5); e.add_argument("--y", type=float, default=.5)
e.add_argument("--ganz", action="store_true"); e.add_argument("--pendel", action="store_true")
a = p.parse_args()
ansehen(a.ziel, a.dateien) if a.was == "ansehen" else einbauen(a)
