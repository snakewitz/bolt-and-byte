"""Generates app/icon.png and app/icon.ico (a bolt on a circuit-green chip). Developer tool: needs Pillow, run only to change the icon."""
from PIL import Image, ImageDraw
import math

S = 512
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.rounded_rectangle((24, 24, S - 24, S - 24), radius=96, fill=(31, 26, 22, 255), outline=(232, 160, 60, 255), width=12)
# chip pins
for i in range(6):
    p = 96 + i * 64
    for (a, b) in ((p, 4), (p, S - 28)):
        d.rectangle((a, b, a + 20, b + 24), fill=(200, 200, 205, 255))
    for (a, b) in ((4, p), (S - 28, p)):
        d.rectangle((a, b, a + 24, b + 20), fill=(200, 200, 205, 255))
d.rounded_rectangle((96, 96, S - 96, S - 96), radius=40, fill=(46, 125, 80, 255), outline=(26, 80, 50, 255), width=8)
# hex bolt head
cx = cy = S // 2
r = 118
hexa = [(cx + r * math.cos(math.radians(60 * k + 30)), cy + r * math.sin(math.radians(60 * k + 30))) for k in range(6)]
d.polygon(hexa, fill=(232, 160, 60, 255), outline=(120, 70, 20, 255))
d.ellipse((cx - 52, cy - 52, cx + 52, cy + 52), fill=(46, 125, 80, 255), outline=(26, 80, 50, 255), width=6)
# "0 1" bits in the hole
d.rectangle((cx - 20, cy - 26, cx - 6, cy + 26), fill=(232, 160, 60, 255))
d.ellipse((cx + 4, cy - 26, cx + 28, cy + 26), outline=(232, 160, 60, 255), width=8)
im.save('app/icon.png')
im.save('app/icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
