# Builds assets/awards/*.webp: every award engraved on the blank metal disc.
# 1) python3 build.py html  -> all.html (symbol scenes), rasterise each <svg> to mask/<id>.png at 512 px
# 2) python3 build.py       -> the webp files
import re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import S
from scenes import SCENES
PH = os.environ.get('PHOSPHOR', '/tmp/ph/package/assets/regular')
OUT = os.environ.get('OUT', '/home/user/buzzcook/assets/awards')
AWARDS = os.environ.get('AWARDS', '/home/user/buzzcook/src/data/awards.ts')
def d(n): return ''.join(re.findall(r'<path[^>]*/>', open(f'{PH}/{n}.svg').read()))
L = dict(single=((1,0,128,128),None), pair=((0.76,0,104,150),(0.42,0,198,60)), under=((0.74,0,128,104),(0.42,0,128,206)), over=((0.74,0,128,152),(0.42,0,128,50)), inside=((1,0,128,128),(0.4,0,128,128)))
T = lambda s,r,x,y: f'translate({x} {y}) rotate({r}) scale({s}) translate(-128 -128)'
if sys.argv[1:] == ['html']:
    html = '<html><body style="margin:0;background:#000">'
    for k,(m,a,l) in list(S.items()) + [(x, (None, None, None)) for x in SCENES if x not in S]:
        if k in SCENES:
            html += f'<svg id="{k}" xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256" style="display:block">{SCENES[k]}</svg>'
            continue
        mm,acc = L[l]
        g = f'<g transform="{T(*mm)}" fill="#fff">{d(m)}</g>'
        if a and acc:
            inner = d(a)
            g += f'<g transform="{T(*acc)}"><g fill="#000" stroke="#000" stroke-width="{16/acc[0]:.0f}" stroke-linejoin="round">{inner}</g><g fill="#fff">{inner}</g></g>'
        html += f'<svg id="{k}" xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256" style="display:block">{g}</svg>'
    open('all.html','w').write(html + '</body></html>'); sys.exit()
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render.py')).read()
exec(src[:src.index('if __name__')])
from PIL import Image
os.makedirs(OUT, exist_ok=True)
EXTRA = ["  a('santa', 60, RECIPE);", "  a('easter', 60, RECIPE);", "  a('pumpkin', 60, RECIPE);"]
for line in open(AWARDS).read().split('\n') + EXTRA:
    m = re.match(r"\s+a\('(\w+)'.*?(\d+), (?:hack|daily|RECIPE|frame|freeze|plus)[^)]*\)?(, true)?\);", line)
    if not m: continue
    k, pts, sec = m.group(1), int(m.group(2)), line.rstrip().endswith(', true);')
    hi, lo = ('#C9D4FF','#7F8FE6') if sec else ('#FFC58A','#FF8A3D') if pts >= 100 else ('#FFE9A8','#D9A441') if pts >= 40 else ('#FFFFFF','#C9CDD3')
    BIG = k in SCENES
    make(k, hi, lo).resize((256,256), Image.LANCZOS).save(f'{OUT}/{k}.webp', quality=86, method=6)
    make(k, hi, lo, on=False).resize((256,256), Image.LANCZOS).save(f'{OUT}/{k}-off.webp', quality=80, method=6)
