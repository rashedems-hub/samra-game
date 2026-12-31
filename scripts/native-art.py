# Builds the Android and iOS icons and splash screens from assets/*.png.
# Run from the repo root: python3 scripts/native-art.py
import os
from PIL import Image, ImageDraw
A = 'assets'; R = 'android/app/src/main/res'; X = 'ios/App/App/Assets.xcassets'
icon = Image.open(f'{A}/icon-only.png').convert('RGBA')
fg = Image.open(f'{A}/icon-foreground.png').convert('RGBA')
bg = Image.open(f'{A}/icon-background.png').convert('RGBA')
splash = Image.open(f'{A}/splash.png').convert('RGB')
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in dens.items():
    os.makedirs(f'{R}/mipmap-{d}', exist_ok=True)
    s = int(48 * k)
    icon.resize((s, s), Image.LANCZOS).convert('RGB').save(f'{R}/mipmap-{d}/ic_launcher.png')
    m = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, s * 4, s * 4), fill=255)
    r = icon.resize((s, s), Image.LANCZOS); r.putalpha(m.resize((s, s), Image.LANCZOS))
    r.save(f'{R}/mipmap-{d}/ic_launcher_round.png')
    a = int(108 * k)
    fg.resize((a, a), Image.LANCZOS).save(f'{R}/mipmap-{d}/ic_launcher_foreground.png')
    bg.resize((a, a), Image.LANCZOS).convert('RGB').save(f'{R}/mipmap-{d}/ic_launcher_background.png')
for f in ('mipmap-anydpi-v26/ic_launcher.xml', 'mipmap-anydpi-v26/ic_launcher_round.xml'):
    open(f'{R}/{f}', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
for f in ('drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_background.xml'):
    if os.path.exists(f'{R}/{f}'): os.remove(f'{R}/{f}')
open(f'{R}/values/ic_launcher_background.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B0E2A</color>\n</resources>\n')
def cover(img, w, h):
    W, H = img.size; s = max(w / W, h / H)
    im = img.resize((round(W * s), round(H * s)), Image.LANCZOS)
    l, t = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((l, t, l + w, t + h))
for d, k in dens.items():
    for o, (w, h) in (('port', (320, 480)), ('land', (480, 320))):
        os.makedirs(f'{R}/drawable-{o}-{d}', exist_ok=True)
        cover(splash, int(w * k), int(h * k)).save(f'{R}/drawable-{o}-{d}/splash.png')
cover(splash, 480, 320).save(f'{R}/drawable/splash.png')
icon.convert('RGB').save(f'{X}/AppIcon.appiconset/AppIcon-512@2x.png')
for n in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
    cover(splash, 2732, 2732).save(f'{X}/Splash.imageset/{n}')
print('native art done')
