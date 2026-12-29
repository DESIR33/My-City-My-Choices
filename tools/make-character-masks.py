#!/usr/bin/env python3
"""Builds assets/characters/masks/<model>-{head,body}.webp for the six models whose
skin, hair and clothes can be recoloured.

Every Rocketbox model lays its texture out differently, so each needs its own map.
  head: red = skin, green = hair, blue = lips (which take only part of a skin change)
  body: red = shirt, red + green = trousers, green = shoes, blue = skin
Also prints the mean brightness of each region for CHARACTER_TONES in character-looks.js.

  pip install pillow numpy scipy
  python3 tools/make-character-masks.py            # run from the repository root
Coordinates below are in a 640 x 640 view of the texture, top row first.
"""
import io, json, os, struct
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, median_filter

FILES = dict(child='female-child-01', boy='male-child-01', mom='female-adult-01', maya='female-adult-05', neighbor='male-adult-02', casual='male-adult-09')
SIZE = 512
OUT = 'assets/characters/masks'

def colour_maps(name):
    b = open(f'assets/characters/{name}.glb', 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    doc, start = json.loads(b[20:20 + n]), 28 + n
    found = {}
    for image in doc['images']:
        for part in ('head', 'body', 'opacity'):
            if f'{part}_color' in image['name']:
                v = doc['bufferViews'][image['bufferView']]
                o = start + v.get('byteOffset', 0)
                found[part] = Image.open(io.BytesIO(b[o:o + v['byteLength']]))
    return found

def region(shapes, soft=0.0):
    im = Image.new('L', (SIZE * 2, SIZE * 2))
    d = ImageDraw.Draw(im)
    k = SIZE * 2 / 640
    for s in shapes:
        if len(s) == 4 and not isinstance(s[0], tuple):
            d.rectangle([c * k for c in s], fill=255)
        else:
            d.polygon([(x * k, y * k) for x, y in s], fill=255)
    a = np.asarray(im.resize((SIZE, SIZE), Image.LANCZOS), float) / 255
    return gaussian_filter(a, soft) if soft else a

def ellipse(cx, cy, rx, ry):
    return [(cx + rx * np.cos(t), cy + ry * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 40)]

def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def linear(rgb):
    return np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)

def luminance(rgb):
    return linear(rgb) @ np.array([.2126, .7152, .0722])

# Inside of the mouth and the eyeball: never tinted.
MOUTH = [(0, 388), (55, 392), (84, 412), (90, 470), (146, 535), (146, 640), (0, 640)]
EYE = ellipse(176, 592, 56, 60)
# face: what can never be hair (brows, eyes and nostrils are dark too). ears likewise.
HEAD = {
    'child': dict(lips=(320, 259, 33, 12), blond=True, tail=[(338, 588), (352, 540), (366, 508), (395, 488), (440, 458), (492, 428), (530, 420), (560, 398), (640, 398), (640, 640), (338, 640)], ties=[[(338, 588), (470, 588), (470, 640), (338, 640)], [(466, 535), (524, 535), (570, 612), (560, 640), (470, 640)], (0, 108, 40, 158), (602, 108, 640, 158)],
        hair=[[(0, 0), (640, 0), (640, 270), (560, 262), (505, 225), (486, 196), (462, 194), (424, 176), (386, 138), (358, 110), (340, 94), (326, 94), (304, 112), (268, 146), (232, 180), (198, 202), (150, 198), (130, 225), (80, 262), (0, 270)]]),
    'boy': dict(lips=(320, 260, 32, 11), hair=[(0, 0, 640, 320)], face=[[(238, 122), (285, 132), (330, 138), (400, 126), (425, 165), (432, 208), (455, 205), (468, 190), (510, 205), (512, 262), (470, 330), (170, 330), (132, 262), (136, 205), (175, 200), (190, 212), (212, 210), (222, 165)]]),
    'mom': dict(lips=(320, 262, 32, 14), blond=True, tail=[(300, 540), (440, 440), (545, 385), (640, 385), (640, 640), (300, 640)], ties=[[(430, 495), (470, 455), (525, 445), (530, 500), (515, 512)], [(585, 385), (640, 385), (640, 480), (608, 440)], (0, 66, 54, 118), (582, 62, 640, 115)],
        hair=[[(0, 0), (640, 0), (640, 262), (560, 245), (510, 205), (462, 195), (446, 208), (445, 165), (432, 128), (400, 100), (360, 82), (320, 72), (280, 84), (240, 100), (212, 128), (200, 165), (198, 208), (165, 195), (130, 205), (70, 245), (0, 262)]]),
    'maya': dict(lips=(319, 260, 32, 13), hair=[(0, 0, 640, 365)], face=[[(228, 125), (300, 108), (350, 108), (385, 125), (408, 165), (425, 210), (447, 260), (452, 330), (440, 365), (232, 365), (200, 325), (165, 278), (170, 262), (158, 262), (160, 238), (180, 232), (200, 190), (215, 140)]]),
    'neighbor': dict(lips=(320, 261, 33, 13), hair=[(0, 0, 640, 335)], face=[[(238, 108), (320, 90), (385, 105), (412, 125), (420, 180), (430, 205), (450, 255), (460, 200), (505, 200), (510, 268), (470, 335), (175, 335), (130, 268), (134, 202), (190, 200), (196, 250), (212, 200), (222, 160)]]),
    'casual': dict(lips=(318, 261, 34, 13), tail=[(330, 520), (450, 405), (640, 405), (640, 640), (330, 640)], hair=[(0, 0, 640, 312)], face=[[(222, 108), (330, 92), (412, 100), (428, 160), (446, 205), (462, 192), (512, 200), (520, 250), (500, 268), (520, 312), (120, 312), (140, 268), (128, 245), (140, 196), (190, 194), (200, 160)]]),
}
# Boxes and outlines around each garment. Clothes on this atlas are separate islands.
BODY = {
    'child': dict(shirt=[(214, 0, 426, 560), (209, 170, 215, 332), (425, 170, 431, 332)], trousers=[(0, 340, 213, 640), (427, 340, 640, 640)], shoes=[[(138, 0), (213, 0), (213, 184), (74, 184), (132, 92)], [(427, 0), (502, 0), (508, 92), (566, 184), (427, 184)]], skin=[[(0, 0), (132, 0), (128, 90), (66, 176), (0, 176)], [(508, 0), (640, 0), (640, 176), (574, 176), (512, 90)]]),
    'boy': dict(shirt=[(206, 0, 434, 548), [(0, 278), (198, 278), (200, 340), (160, 535), (0, 535)], [(640, 278), (442, 278), (440, 340), (480, 535), (640, 535)]], trousers=[(0, 0, 196, 296), (446, 0, 640, 296)], shoes=[[(145, 448), (210, 448), (270, 640), (134, 640), (150, 545)], [(495, 448), (430, 448), (370, 640), (506, 640), (490, 545)]], skin=[[(0, 536), (150, 536), (146, 560), (134, 640), (0, 640)], [(640, 536), (490, 536), (494, 560), (506, 640), (640, 640)]]),
    'mom': dict(shirt=[(206, 0, 434, 640), (120, 160, 208, 348), (432, 160, 516, 348), (0, 160, 38, 348), (602, 160, 640, 348)], trousers=[(0, 350, 205, 640), (436, 350, 640, 640)], shoes=[[(138, 0), (212, 0), (212, 184), (84, 184), (138, 90)], [(502, 0), (428, 0), (428, 184), (556, 184), (502, 90)]], skin=[[(0, 0), (134, 0), (134, 90), (80, 172), (0, 172)], [(640, 0), (506, 0), (506, 90), (560, 172), (640, 172)], (17, 184, 140, 318), (498, 184, 623, 318)], neck=[[(302, 290), (338, 290), (322, 350)]]),
    'maya': dict(shirt=[(190, 0, 450, 640), (0, 178, 246, 332), (394, 178, 640, 332)], trousers=[(0, 348, 196, 640), (440, 348, 640, 640)], shoes=[(118, 0, 202, 96), (438, 0, 522, 96)], skin=[[(0, 0), (118, 0), (126, 92), (200, 92), (200, 186), (90, 186), (60, 170), (0, 170)], [(640, 0), (522, 0), (514, 92), (440, 92), (440, 186), (550, 186), (580, 170), (640, 170)]], keep=[[(285, 262), (358, 262), (352, 330), (338, 455), (318, 455), (308, 380), (280, 320)], (184, 470, 456, 640)]),
    'neighbor': dict(shirt=[(206, 30, 434, 548), [(0, 278), (198, 278), (200, 340), (160, 535), (0, 535)], [(640, 278), (442, 278), (440, 340), (480, 535), (640, 535)]], trousers=[(0, 0, 196, 296), (446, 0, 640, 296)], shoes=[[(145, 448), (210, 448), (270, 640), (134, 640), (150, 545)], [(495, 448), (430, 448), (370, 640), (506, 640), (490, 545)]], skin=[[(0, 536), (150, 536), (146, 560), (134, 640), (0, 640)], [(640, 536), (490, 536), (494, 560), (506, 640), (640, 640)]]),
    'casual': dict(shirt=[(206, 0, 434, 548), [(0, 278), (198, 278), (198, 366), (0, 366)], [(640, 278), (442, 278), (442, 366), (640, 366)]], trousers=[(0, 0, 196, 296), (446, 0, 640, 296)], shoes=[[(160, 448), (210, 448), (270, 640), (134, 640), (150, 545)], [(480, 448), (430, 448), (370, 640), (506, 640), (490, 545)]], skin=[[(0, 367), (194, 367), (172, 450), (150, 560), (134, 640), (0, 640)], [(640, 367), (446, 367), (468, 450), (490, 560), (506, 640), (640, 640)]]),
}

def hairness(rgb, blond):
    if not blond:
        return 1 - ramp(gaussian_filter(luminance(rgb), .7), .045, .17)
    # Fair hair is as bright as skin but yellower: compare red against green.
    r, g, b = (gaussian_filter(linear(rgb)[..., i], 1.6) + 1e-3 for i in range(3))
    return 1 - ramp(r / g, 1.36, 1.66)

def head(name, im):
    spec = HEAD[name]
    rgb = np.asarray(im.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), float) / 255
    blond = spec.get('blond', False)
    zone = region(spec['hair'], 5 if blond else 1.5)
    hair = zone if blond else zone * hairness(rgb, False)
    if blond:   # the outline gives the shape, the colour gives the strands along it
        edge = np.clip(1 - np.abs(region(spec['hair'], 14) - .5) * 2.2, 0, 1)
        wide = region(spec['hair'], 14)
        hair = np.clip(zone * (1 - edge) + edge * ramp(wide * .75 + hairness(rgb, True) * .5, .34, .86), 0, 1)
    if 'face' in spec:
        hair = hair * (1 - region(spec['face'], 3))
    if 'tail' in spec:
        hair = np.maximum(hair, region([spec['tail']]))
    if 'ties' in spec:
        hair = hair * (1 - region(spec['ties'], 1))
    if name == 'casual':    # a grey parting that reads as scalp
        hair = np.maximum(hair, region([(0, 0, 640, 78)]))
    fixed = region([MOUTH, EYE] + spec.get('ties', []), .8)
    skin = np.clip(1 - hair - fixed, 0, 1)
    if 'tail' in spec:
        skin = skin * (1 - region([spec['tail']]))
    cx, cy, rx, ry = spec['lips']
    lips = region([ellipse(cx, cy, rx, ry)], 4) * skin
    return rgb, np.stack([skin, hair, lips], -1)

def body(name, im):
    spec = BODY[name]
    rgb = np.asarray(im.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), float) / 255
    # The first shirt box is the torso. Where outlines touch, the smaller garment wins.
    torso = region(spec['shirt'][:1])
    if 'keep' in spec:
        torso = torso * (1 - region(spec['keep'], .8))
    shoes = region(spec['shoes']) * (1 - torso)
    skin = region(spec['skin'], .6) * (1 - torso) * (1 - shoes)
    sleeves = region(spec['shirt'][1:]) * (1 - shoes) * (1 - skin)
    shirt = np.maximum(torso, sleeves)
    if 'neck' in spec:
        neck = region(spec['neck'], .6)
        shirt, skin = shirt * (1 - neck), np.maximum(skin, neck)
    trousers = region(spec['trousers']) * (1 - shirt)
    return rgb, np.stack([np.maximum(shirt, trousers), np.maximum(trousers, shoes), skin], -1)

def mean(values, weight, rgb):
    w = weight * (rgb.sum(-1) > .06)     # skip the black gaps between islands
    return float((values * w).sum() / max(w.sum(), 1))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, file in FILES.items():
        maps = colour_maps(file)
        rgb, h = head(name, maps['head'])
        Image.fromarray((h * 255).round().astype('uint8')).save(f'{OUT}/{name}-head.webp', quality=88, method=6)
        face = region([ellipse(320, 215, 95, 85)])
        tone = [mean(linear(rgb)[..., i], h[..., 0] * (1 - h[..., 2]) * face, rgb) for i in range(3)]
        hair = mean(luminance(rgb), h[..., 1], rgb)
        rgb, b = body(name, maps['body'])
        Image.fromarray((b * 255).round().astype('uint8')).save(f'{OUT}/{name}-body.webp', quality=88, method=6)
        trousers = np.minimum(b[..., 0], b[..., 1])
        lum = luminance(rgb)
        strands = ''
        if 'opacity' in maps:
            o = np.asarray(maps['opacity'].convert('RGBA'), float) / 255
            strands = f",strands:{(luminance(o[..., :3]) * (o[..., 3] > .5)).sum() / (o[..., 3] > .5).sum():.3f}"
        print(f" {name}:{{skin:[{','.join(f'{c:.3f}' for c in tone)}],hair:{hair:.3f}{strands},shirt:{mean(lum, b[..., 0] - trousers, rgb):.3f},trousers:{mean(lum, trousers, rgb):.3f},shoes:{mean(lum, b[..., 1] - trousers, rgb):.3f}}},")
