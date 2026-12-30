# Foto finte per i test: python3 -I foto.py N  ->  JSON [{sesso, normale, triste, felice}] (JPEG in data URL)
import base64, io, json, random, sys
from PIL import Image, ImageDraw

PELLE = ['#f2c9a1', '#e0a878', '#c98a5b', '#8d5a3b', '#f7dcc0']
CAPELLI = ['#2b1a12', '#5a3417', '#a8672a', '#d9b04a', '#777777', '#b5341f']
SFONDO = ['#7fb7be', '#d3a4c4', '#e8c547', '#8fbf7f', '#e07a5f', '#9d8fd6', '#6fa8dc']

def viso(k, umore):
    r = random.Random(k)
    S = 480
    im = Image.new('RGB', (S, S), r.choice(SFONDO)); d = ImageDraw.Draw(im)
    pelle, cap, donna = r.choice(PELLE), r.choice(CAPELLI), k % 2 == 1
    if donna: d.ellipse((80, 40, 400, 470), fill=cap)
    d.rectangle((200, 380, 280, 480), fill=pelle)
    d.ellipse((60, 430, 420, 700), fill=r.choice(SFONDO))
    d.ellipse((110, 70, 370, 430), fill=pelle)
    d.pieslice((100, 50, 380, 300), 180, 360, fill=cap)
    if not donna and k % 3 == 0: d.chord((120, 250, 360, 432), 10, 170, fill=cap)
    for x in (185, 295):
        d.ellipse((x - 26, 205, x + 26, 245), fill='white'); d.ellipse((x - 11, 214, x + 11, 238), fill='#222222')
        dy = {'normale': (0, 0), 'triste': (-16, 16), 'felice': (0, 0)}[umore]
        a, b = (dy[1], dy[0]) if x < 240 else (dy[0], dy[1])
        d.line((x - 30, 185 + a, x + 30, 185 + b), fill=cap, width=10)
    if k % 4 == 2:
        for x in (185, 295): d.ellipse((x - 40, 190, x + 40, 260), outline='#111111', width=7)
        d.line((225, 222, 255, 222), fill='#111111', width=7)
    d.polygon([(240, 230), (222, 295), (258, 295)], fill='#00000022' if False else '#b57a55')
    if umore == 'felice': d.chord((175, 290, 305, 390), 0, 180, fill='#8a1c1c'); d.rectangle((195, 340, 285, 354), fill='white')
    elif umore == 'triste':
        d.arc((185, 335, 295, 410), 190, 350, fill='#8a1c1c', width=10); d.ellipse((170, 255, 188, 290), fill='#5bb8f0')
    else: d.line((195, 350, 285, 350), fill='#8a1c1c', width=10)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=80)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

n = int(sys.argv[1])
json.dump([{'sesso': 'f' if k % 2 else 'm', **{u: viso(k, u) for u in ('normale', 'triste', 'felice')}} for k in range(n)], sys.stdout)
