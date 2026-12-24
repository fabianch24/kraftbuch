# Erzeugt alle App-Symbole und Startbilder der Hülle aus symbol.png (Hauptordner). Nur nötig, wenn sich das Logo ändert; die Ergebnisse liegen im Repo.
# Aufruf: python3 huelle/symbole.py    (braucht Pillow)
import json, pathlib, shutil
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HIER = pathlib.Path(__file__).resolve().parent
RES, XC = HIER / "android/app/src/main/res", HIER / "ios/App/App/Assets.xcassets"
LOGO = Image.open(HIER.parent / "symbol.png").convert("RGB")
GRUND = LOGO.getpixel((8, 512))  # Randfarbe des Logos
HEX = "#%02X%02X%02X" % GRUND


def weich(groesse):
    # Logo mit weich auslaufendem Rand (das Buch beginnt erst bei 16 %), damit es auf der gleichfarbigen Fläche ohne Kante steht
    maske = Image.new("L", LOGO.size, 0)
    ImageDraw.Draw(maske).rounded_rectangle([60, 60, 964, 964], 120, fill=255)
    bild = LOGO.copy(); bild.putalpha(maske.filter(ImageFilter.GaussianBlur(28)))
    return bild.resize((groesse, groesse), Image.LANCZOS)


def mitte(flaeche, anteil, ebene):
    n = round(min(flaeche.size) * anteil); e = ebene(n)
    flaeche.alpha_composite(e, ((flaeche.width - n) // 2, (flaeche.height - n) // 2)); return flaeche


def einfarbig(groesse):  # für farblich angepasste Symbole ab Android 13: Helligkeit als Deckkraft
    hell = ImageChops.multiply(LOGO.convert("L").point(lambda v: max(0, min(255, round((v - 30) * 1.5)))), weich(1024).getchannel("A"))
    bild = Image.new("RGBA", LOGO.size, (255, 255, 255, 0)); bild.putalpha(hell)
    return bild.resize((groesse, groesse), Image.LANCZOS)


# Android: angepasstes Symbol, 0,775 = alles Wichtige im sicheren Kreis (66 von 108 dp)
for name, faktor in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
    ordner = RES / f"mipmap-{name}"; ordner.mkdir(parents=True, exist_ok=True); n = round(108 * faktor)
    leer = lambda: Image.new("RGBA", (n, n), (*GRUND, 0))
    mitte(leer(), 0.775, weich).save(ordner / "ic_launcher_foreground.png", optimize=True)
    mitte(leer(), 0.775, einfarbig).save(ordner / "ic_launcher_monochrome.png", optimize=True)
    for alt in ("ic_launcher.png", "ic_launcher_round.png"): (ordner / alt).unlink(missing_ok=True)  # erst ab Android 8, dort reicht das angepasste Symbol
(RES / "mipmap-anydpi-v26").mkdir(exist_ok=True)
for name in ("ic_launcher", "ic_launcher_round"):
    (RES / "mipmap-anydpi-v26" / f"{name}.xml").write_text("""<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
""")
(RES / "values/ic_launcher_background.xml").write_text(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{HEX}</color>\n</resources>\n')
for ordner in RES.glob("drawable-*"): shutil.rmtree(ordner)  # Beispielbilder von Capacitor
for alt in ("splash.png", "ic_launcher_background.xml"): (RES / "drawable" / alt).unlink(missing_ok=True)
(RES / "drawable/splash.xml").write_text("""<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/ic_launcher_background" />
    <item android:width="216dp" android:height="216dp" android:gravity="center" android:drawable="@mipmap/ic_launcher_foreground" />
</layer-list>
""")

# iOS: Symbol ohne Transparenz, Startbild mit kleinem Logo (LaunchScreen füllt den Bildschirm damit)
LOGO.resize((1024, 1024)).save(XC / "AppIcon.appiconset/AppIcon-512@2x.png", optimize=True)
for alt in (XC / "Splash.imageset").glob("*.png"): alt.unlink()
start = Image.new("RGBA", (2732, 2732), (*GRUND, 255))
mitte(start, 0.2, weich).convert("RGB").save(XC / "Splash.imageset/splash.png", optimize=True)
(XC / "Splash.imageset/Contents.json").write_text(json.dumps({"images": [{"idiom": "universal", "filename": "splash.png"}], "info": {"version": 1, "author": "xcode"}}, indent=2) + "\n")
print("Symbole fertig, Grundfarbe", HEX)
