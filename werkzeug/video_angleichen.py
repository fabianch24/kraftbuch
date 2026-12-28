#!/usr/bin/env python3
"""Übungsvideo an die anderen angleichen: Blau und Bodenschatten heller, Schleife ohne Zucken, klein fürs Netz.
Aufruf: python3 werkzeug/video_angleichen.py roh.mp4 media/<Kennung>.mp4 [Schattenbeginn]   (braucht ffmpeg und numpy)
Schattenbeginn (Anteil der Höhe, sonst 0.75): kleiner wählen, wenn der Bodenschatten höher anfängt und oben dunkel bleibt."""
import subprocess, sys
import numpy as np

GRUND, SCHATTEN = (209, 235, 248), (172, 196, 208)  # Zielfarben, passend zu .clip.video in src/stil.css
ein, aus = sys.argv[1], sys.argv[2]
AB = float(sys.argv[3]) if len(sys.argv) > 3 else .75
B, H = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", ein], text=True).strip().split(","))
roh = subprocess.run(["ffmpeg", "-v", "error", "-i", ein, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(roh, np.uint8).reshape(-1, H, B, 3)

# Ausgangsfarben aus dem ersten Bild: Grund = Ecke, Schatten = häufigste bläuliche Farbe im unteren Viertel
alt0 = np.float32(a[0, 5, 5])
unten = a[0, H * 3 // 4:].reshape(-1, 3).astype(np.int16)
blau = unten[(np.abs(unten - alt0).max(axis=1) > 30) & (unten[:, 2] - unten[:, 0] > 25) & (unten[:, 2] - unten[:, 0] < 70)]
if len(blau) > B * H // 100:
    farben, zahl = np.unique(blau // 4, axis=0, return_counts=True)
    alt1 = np.float32(farben[zahl.argmax()] * 4 + 2)
else:
    alt1 = alt0 * 0.7  # kein Schatten im Bild
v = alt1 - alt0
neu0, neu1 = np.float32(GRUND), np.float32(SCHATTEN)
print("Grund", alt0.astype(int), "Schatten", alt1.astype(int))

p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{B}x{H}", "-r", "24", "-i", "-", "-an",
                      "-c:v", "libx264", "-profile:v", "main", "-preset", "veryslow", "-crf", "23", "-tune", "animation", "-g", "240",
                      "-pix_fmt", "yuv420p", "-colorspace", "smpte170m", "-movflags", "+faststart", aus], stdin=subprocess.PIPE)
UEBER = 10  # so viele letzte Bilder blenden weich ins erste über
for i in range(len(a)):
    f = a[i].astype(np.float32)
    k = i - (len(a) - UEBER) + 1
    if k > 0:
        f += (a[0] - f) * (k / (UEBER + 1))
    # Alles auf der Farblinie Grund–Schatten wandert mit (auch die weiche Kante dazwischen), Figur und Gerät bleiben
    t = np.clip(((f - alt0) @ v) / (v @ v), 0, 1)
    t[:int(H * AB)] = 0
    linie = alt0 + t[..., None] * v
    w = np.clip((30 - np.abs(f - linie).max(axis=2)) / 16, 0, 1)
    w *= np.where(t > .05, np.clip((f[..., 2] - f[..., 0] - 20) / 10, 0, 1), 1)  # graues Gerät bleibt grau
    f += w[..., None] * (neu0 + t[..., None] * (neu1 - neu0) - linie)
    p.stdin.write(np.clip(f + .5, 0, 255).astype(np.uint8).tobytes())
p.stdin.close()
sys.exit(p.wait())
