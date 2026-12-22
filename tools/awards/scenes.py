# Hand-drawn scenes for awards: white strokes on a 256 canvas, engraved by render.py.
import re, os
PH = os.environ.get('PHOSPHOR', '/tmp/ph/package/assets/regular')
def ic(n, s, x, y, r=0, halo=False):
    d = ''.join(re.findall(r'<path[^>]*/>', open(f'{PH}/{n}.svg').read()))
    t = f'translate({x} {y}) rotate({r}) scale({s}) translate(-128 -128)'
    h = f'<g fill="#000" stroke="#000" stroke-width="{14/s:.0f}" stroke-linejoin="round">{d}</g>' if halo else ''
    return f'<g transform="{t}">{h}<g fill="#fff" stroke="none">{d}</g></g>'
def st(body, w=10): return f'<g fill="none" stroke="#fff" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{body}</g>'
def ko(body, w=24): return f'<g fill="#000" stroke="#000" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{body}</g>'
def stack(x, y, n, rx=30, ry=10, h=15):
    s = ''
    for i in range(n):
        yy = y - i * h
        s += f'<path d="M{x-rx},{yy-h} v{h} a{rx},{ry} 0 0 0 {2*rx},0 v{-h}"/>'
    return s + f'<ellipse cx="{x}" cy="{y-n*h}" rx="{rx}" ry="{ry}"/>'
SCENES = {
 # the moon sneaks to an open fridge
 'night': st('<rect x="92" y="70" width="84" height="156" rx="12"/><path d="M92,128 H176"/><path d="M108,92 v18 M108,146 v26"/>'
             '<path d="M176,78 L214,96 V236 L176,218"/>') + st('<path d="M60,150 l-22,8 M62,178 l-24,0 M60,206 l-22,-8"/>', 7)
          + ic('moon', 0.36, 56, 62) + ic('sparkle', 0.2, 112, 40) + ic('sparkle', 0.14, 30, 104),
 # a fried egg that smiles from the pan
 'dish1': st('<circle cx="112" cy="146" r="70"/><path d="M166,100 L226,46" stroke-width="16"/>'
             '<path d="M70,150 c-8,-30 22,-52 46,-40 c26,-12 52,14 40,40 c8,28 -26,44 -46,32 c-22,10 -44,-8 -40,-32 z" stroke-width="8"/>')
          + '<circle cx="112" cy="148" r="21" fill="#fff"/><circle cx="104" cy="143" r="3.4" fill="#000"/><circle cx="120" cy="143" r="3.4" fill="#000"/>'
            '<path d="M102,153 q10,10 20,0" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>',
 # a chef's hat and a pair of slippers
 'dish25': ic('chef-hat', 0.62, 128, 84)
          + st('<g transform="rotate(-10 92 196)"><rect x="68" y="158" width="48" height="78" rx="24"/><path d="M70,196 q22,-18 44,0"/></g>'
               '<g transform="rotate(10 164 196)"><rect x="140" y="158" width="48" height="78" rx="24"/><path d="M142,196 q22,-18 44,0"/></g>', 9),
 # the pot that never cools: a fire under it, seven sparks above
 'streak7': ic('cooking-pot', 0.6, 128, 108) + ic('fire', 0.3, 84, 204) + ic('fire', 0.38, 128, 198) + ic('fire', 0.3, 172, 204),
 # a delivery bag that cries
 'save5000': st('<path d="M70,104 H186 L196,222 H60 Z"/><path d="M100,104 C100,56 156,56 156,104"/>'
                '<path d="M96,150 q10,-10 20,0 M140,150 q10,-10 20,0"/><path d="M108,194 q20,-18 40,0"/>', 10)
          + '<path d="M168,160 q10,16 0,22 q-10,-6 0,-22 z" fill="#fff"/><path d="M90,162 q8,13 0,18 q-8,-5 0,-18 z" fill="#fff"/>',
 # borscht with a heart of steam
 'ua5': st('<path d="M44,132 H212 a84,84 0 0 1 -168,0 Z"/><path d="M96,226 H160"/><path d="M76,150 q26,16 52,0 t52,0" stroke-width="7"/>'
           '<path d="M74,108 q-10,-14 0,-28 q10,-14 0,-28 M182,108 q10,-14 0,-28 q-10,-14 0,-28" stroke-width="8"/>')
        + ic('heart', 0.36, 128, 70),
 # a wok under a rising sun, chopsticks at the ready
 'asia4': st('<circle cx="92" cy="88" r="30"/>' + ''.join(f'<path d="M{92+46*c:.0f},{88-46*q:.0f} l{16*c:.0f},{-16*q:.0f}"/>' for c, q in [(-1, 0), (-0.7, 0.7), (0, 1), (0.7, 0.7)]), 8)
          + ko('<path d="M40,146 H216 a88,76 0 0 1 -176,0 Z"/>', 6) + st('<path d="M36,146 H220 M48,146 a80,72 0 0 0 160,0"/><path d="M36,146 l-18,-8 M220,146 l18,-8"/>')
          + ko('<path d="M150,170 L214,44 M176,176 L232,60"/>', 24) + st('<path d="M150,170 L214,44 M176,176 L232,60"/>', 9),
 # a glass with a whole sea in it
 'water3': st('<path d="M72,44 H184 L170,224 H86 Z"/><path d="M78,104 q12,-12 25,0 t25,0 t25,0 t25,0" stroke-width="8"/>')
          + ic('fish-simple', 0.3, 124, 162) + '<circle cx="150" cy="134" r="5" fill="#fff"/><circle cx="160" cy="120" r="3.5" fill="#fff"/>'
          + ic('boat', 0.2, 112, 84, 0, True),
 # the chef's hat takes a rest in sunglasses
 'hard10': ic('chef-hat', 0.74, 112, 142)
          + ko('<rect x="62" y="112" width="44" height="26" rx="11"/><rect x="118" y="112" width="44" height="26" rx="11"/>', 10)
          + '<rect x="62" y="112" width="44" height="26" rx="11" fill="#fff"/><rect x="118" y="112" width="44" height="26" rx="11" fill="#fff"/>'
          + st('<path d="M104,120 h16 M62,120 l-14,-8 M162,120 l14,-8"/>', 7)
          + st('<path d="M178,70 h26 l-26,30 h26"/>', 9) + st('<path d="M214,34 h16 l-16,19 h16"/>', 7),
 # coin on coin, and something grows
 'save500': st(stack(64, 214, 2) + stack(128, 214, 4) + stack(192, 214, 6), 8) + ic('plant', 0.3, 192, 86),
}

import math
def spoon(x, y, r=0, s=1):  # bowl up, handle down, about 150 tall
    return f'<g transform="translate({x} {y}) rotate({r}) scale({s})"><ellipse cx="0" cy="-52" rx="20" ry="28"/><path d="M0,-24 V76"/></g>'
def forkd(x, y, r=0, s=1):
    return f'<g transform="translate({x} {y}) rotate({r}) scale({s})"><path d="M-16,-80 V-48 a16,16 0 0 0 32,0 V-80 M0,-80 V76"/></g>'
def jar(x, y, w=44, h=64):
    return f'<rect x="{x-w/2}" y="{y-h}" width="{w}" height="{h}" rx="9"/><rect x="{x-w/2+5}" y="{y-h-14}" width="{w-10}" height="12" rx="4"/><path d="M{x-w/2+9},{y-h/2} h{w-18}"/>'
def stars(n, cx, cy, rad, a0, a1, s=0.14):
    return ''.join(ic('star', s, cx + rad * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy - rad * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n))
MOUSTACHE = '<path d="M0,0 c-10,-14 -30,-12 -40,2 c-8,10 -22,8 -26,-2 c2,18 26,26 44,14 c10,-6 18,-8 22,-14 c4,6 12,8 22,14 c18,12 42,4 44,-14 c-4,10 -18,12 -26,2 c-10,-14 -30,-16 -40,-2 z"/>'
TOPHAT = '<path d="M-26,0 V-44 H26 V0 M-42,0 H42 M-26,-14 H26"/>'
SCENES.update({
 # spoon and fork crossed like swords
 'dish5': st(spoon(128, 136, -32, 1.05)) + ko(forkd(128, 136, 32, 1.05), 26) + st(forkd(128, 136, 32, 1.05)) + ic('sparkle', 0.2, 128, 44),
 # a storm over the pot
 'dish50': ic('cloud-lightning', 0.5, 128, 70) + ic('cooking-pot', 0.5, 128, 176),
 # a flame crowned, in a laurel wreath
 'dish100': ic('fire', 0.44, 128, 142) + ic('crown-simple', 0.3, 128, 60)
          + st('<path d="M70,70 a82,82 0 0 0 30,150 M186,70 a82,82 0 0 1 -30,150"/>' + ''.join(
              f'<path d="M{128-82*math.cos(math.radians(a)):.0f},{138+82*math.sin(math.radians(a)):.0f} l-18,-6"/><path d="M{128+82*math.cos(math.radians(a)):.0f},{138+82*math.sin(math.radians(a)):.0f} l18,-6"/>' for a in (-40, -10, 20, 50)), 8),
 # three different dishes, never the same
 'diff10': ic('pizza', 0.4, 128, 66) + ic('bowl-food', 0.4, 70, 168) + ic('fish-simple', 0.4, 186, 168) + st('<path d="M112,138 l16,16 l16,-16"/>', 7),
 # a menu as long as a scroll
 'diff40': st('<path d="M84,40 H196 V200 a20,20 0 0 1 -40,0 V184 H64 a20,20 0 0 0 40,20 H176"/><path d="M108,76 H172 M108,106 H172 M108,136 H150"/><path d="M84,40 V184"/>', 9) + ic('fork-knife', 0.22, 200, 60, 0, True),
 # the peak with a chef's hat on it
 'hard3': st('<path d="M24,214 L104,84 L150,160 L176,122 L232,214 Z"/><path d="M82,120 l22,18 l20,-18"/>') + ic('chef-hat', 0.3, 104, 52, 0, True) + ic('flag-pennant', 0.2, 190, 98),
 # the evidence: a camera over a plate
 'photo1': ic('camera', 0.5, 128, 84) + st('<ellipse cx="128" cy="196" rx="74" ry="22"/><ellipse cx="128" cy="194" rx="40" ry="9"/>', 8) + st('<path d="M58,128 l-16,14 M198,128 l16,14 M128,140 v14"/>', 7),
 # a dish on the phone screen
 'photo10': st('<rect x="76" y="28" width="104" height="200" rx="20"/><path d="M112,46 h32"/>') + ic('bowl-steam', 0.34, 128, 136) + ic('sparkle', 0.2, 206, 56) + ic('sparkle', 0.14, 46, 190),
 # the cover of a magazine
 'photo50': st('<rect x="60" y="30" width="136" height="196" rx="8"/><path d="M78,58 H178" stroke-width="14"/><path d="M78,198 H140 M78,180 H120" stroke-width="7"/>') + ic('pizza', 0.4, 128, 124) + ic('star', 0.18, 176, 196),
 # warming up: the thermometer climbs
 'streak3': ic('thermometer-hot', 0.66, 110, 128) + ic('fire', 0.3, 196, 170) + st('<path d="M176,60 l14,-14 l14,14 M190,46 v48"/>', 8),
 # two weeks without the delivery scooter
 'streak14': ic('moped', 0.56, 128, 132) + ko('<path d="M62,62 L194,194"/>', 26) + st('<circle cx="128" cy="128" r="94"/><path d="M62,62 L194,194"/>', 10),
 # the iron spoon: a spoon on a shield
 'streak30': st('<path d="M128,28 L206,54 V124 c0,54 -40,86 -78,102 c-38,-16 -78,-48 -78,-102 V54 Z"/>') + st(spoon(128, 132, 0, 0.9), 11),
 # the weekend: a chef's hat resting on the couch
 'weekend4': ic('couch', 0.66, 128, 162) + ic('chef-hat', 0.3, 128, 82) + ic('sun', 0.2, 204, 52),
 # a wallet that says thank you
 'save2000': ic('wallet', 0.66, 128, 150) + ic('heart', 0.24, 128, 56) + ic('heart', 0.14, 78, 74) + ic('heart', 0.14, 178, 74),
 # the inspector of shelves
 'fridge15': st('<rect x="50" y="36" width="128" height="184" rx="12"/><path d="M50,100 H178 M50,160 H178"/><circle cx="84" cy="80" r="10"/><rect x="112" y="64" width="22" height="28" rx="5"/><circle cx="92" cy="140" r="10"/><path d="M124,150 v-26 h20 v26"/>', 8)
           + ic('magnifying-glass', 0.44, 178, 176, 0, True),
 # stores for the winter: three jars and a snowflake
 'fridge30': st(jar(72, 214) + jar(128, 214, 48, 84) + jar(184, 214), 8) + ic('snowflake', 0.26, 128, 62),
 # nothing extra in the basket: one carrot
 'buy20': ic('basket', 0.7, 128, 160) + ic('carrot', 0.3, 128, 70, 0, True) + ic('check-circle', 0.2, 206, 60),
 # the master of the list: every line ticked, sealed
 'buy100': st('<rect x="58" y="30" width="126" height="196" rx="10"/>' + ''.join(f'<path d="M78,{y} l8,8 l14,-16 M116,{y} H164"/>' for y in (70, 106, 142, 178)), 8) + ic('seal-check', 0.34, 190, 196, 0, True),
 # a week by the plan: seven days, seven ticks
 'plan7': st('<rect x="34" y="62" width="188" height="150" rx="14"/><path d="M34,100 H222 M78,44 v32 M178,44 v32"/>', 9)
        + ''.join(f'<circle cx="{66+i*41.5:.0f}" cy="{y}" r="9" fill="#fff"/>' for y, n in ((134, 4), (176, 3)) for i in range(n)),
 # everything goes to plan: the fork hits the bull's-eye
 'plan30': st('<circle cx="112" cy="146" r="80"/><circle cx="112" cy="146" r="48"/><circle cx="112" cy="146" r="16"/>', 9) + ko(forkd(170, 88, 225, 0.9), 26) + st(forkd(170, 88, 225, 0.9)),
 # the river person
 'water14': ic('person-simple-swim', 0.6, 128, 100) + st('<path d="M30,176 q20,-18 40,0 t40,0 t40,0 t40,0 t40,0 M50,214 q20,-18 40,0 t40,0 t40,0 t40,0"/>', 9),
 # the honest diary wears a halo
 'diary7': ic('notebook', 0.66, 128, 154) + st('<ellipse cx="128" cy="44" rx="46" ry="12"/>', 8),
 # the accountant of calories: an abacus
 'diary30': st('<rect x="44" y="52" width="168" height="152" rx="12"/><path d="M44,102 H212 M44,154 H212"/>', 9)
          + ''.join(f'<circle cx="{x}" cy="{y}" r="13" fill="#fff"/>' for y, xs in ((77, (76, 104, 180)), (128, (76, 152, 180)), (179, (104, 132, 160))) for x in xs),
 # the scales do not lie
 'weight4': st('<rect x="44" y="48" width="168" height="168" rx="30"/><path d="M84,112 a48,48 0 0 1 88,0 Z"/><path d="M128,110 l18,-26"/>', 9) + st('<path d="M98,170 l16,16 l34,-36"/>', 10),
 # a gourmet in the neighbourhood: the pin with a fork inside
 'out3': st('<path d="M128,226 C92,180 56,150 56,104 a72,72 0 0 1 144,0 c0,46 -36,76 -72,122 Z"/>', 10) + ic('fork-knife', 0.38, 128, 104) + st('<path d="M40,226 h30 M186,226 h30"/>', 8),
 # I know every table: a round table set for four
 'out10': st('<circle cx="128" cy="128" r="46"/><rect x="106" y="24" width="44" height="30" rx="10"/><rect x="106" y="202" width="44" height="30" rx="10"/><rect x="24" y="106" width="30" height="44" rx="10"/><rect x="202" y="106" width="30" height="44" rx="10"/>', 9) + ic('fork-knife', 0.26, 128, 128),
 # the usual, please: a cup with a heart, the third time
 'regular3': st('<path d="M52,96 H180 V160 a40,40 0 0 1 -40,40 H92 a40,40 0 0 1 -40,-40 Z"/><path d="M180,112 h14 a22,22 0 0 1 0,44 h-14"/><path d="M40,226 H192"/>', 9) + ic('heart', 0.24, 116, 146)
           + st('<path d="M84,36 v36 M116,36 v36 M148,36 v36"/>', 9),
 # the photographer of menus
 'menu1': st('<rect x="84" y="62" width="88" height="132" rx="8"/><path d="M102,96 H154 M102,122 H154 M102,148 H136" stroke-width="7"/>', 8)
        + st('<path d="M36,84 V52 a14,14 0 0 1 14,-14 H82 M174,38 H206 a14,14 0 0 1 14,14 V84 M220,172 V204 a14,14 0 0 1 -14,14 H174 M82,218 H50 a14,14 0 0 1 -14,-14 V172"/>', 10) + ic('sparkle', 0.16, 210, 128),
 # the inspector of prices
 'menu5': ic('tag', 0.7, 118, 122) + ic('magnifying-glass', 0.42, 180, 184, 0, True),
 # an Italian at heart: pizza with a moustache
 'it4': ic('pizza', 0.62, 128, 100) + f'<g transform="translate(128 196) scale(1.15)" fill="#fff">{MOUSTACHE}</g>',
 # around the world with a fork
 'world5': ic('globe-hemisphere-west', 0.6, 128, 128) + ko('<ellipse cx="128" cy="128" rx="112" ry="34" transform="rotate(-24 128 128)"/>', 0)[:0]
         + st('<path d="M30,170 a112,34 -24 0 0 196,-84" /><path d="M226,86 a112,34 -24 0 0 -40,-10 M30,170 a112,34 -24 0 0 44,12"/>', 8) + ic('airplane-tilt', 0.24, 214, 54, 0, True),
 # a passport full of stamps
 'world12': st('<rect x="60" y="30" width="136" height="196" rx="14"/><circle cx="128" cy="104" r="36"/><path d="M92,104 H164 M128,68 c-18,22 -18,50 0,72 c18,-22 18,-50 0,-72"/><path d="M96,170 H160 M108,194 H148" stroke-width="7"/>', 8)
          + ko('<circle cx="196" cy="196" r="30"/>', 10) + st('<circle cx="196" cy="196" r="30" stroke-dasharray="10 9"/>', 7) + ic('star', 0.16, 196, 196),
 # the soup baron: a bowl in a top hat
 'soup5': ic('bowl-steam', 0.66, 128, 158) + ko(f'<g transform="translate(128 78) scale(1.1)">{TOPHAT}</g>', 22) + st(f'<g transform="translate(128 78) scale(1.1)">{TOPHAT}</g>', 9),
 # the dough obeys: a rolling pin over it
 'bake5': st('<ellipse cx="128" cy="184" rx="88" ry="34"/>', 9) + ko('<g transform="rotate(-24 128 104)"><rect x="58" y="84" width="140" height="40" rx="12"/><path d="M34,104 h24 M198,104 h24"/></g>', 22)
        + st('<g transform="rotate(-24 128 104)"><rect x="58" y="84" width="140" height="40" rx="12"/><path d="M34,104 h24 M198,104 h24" stroke-width="13"/></g>', 9),
 # the sweet life: a cupcake with a cherry
 'sweet5': st('<path d="M72,144 H184 L170,222 H86 Z"/><path d="M104,150 l6,66 M128,150 v66 M152,150 l-6,66" stroke-width="6"/>'
              '<path d="M64,142 c-10,-26 14,-40 30,-32 c2,-26 36,-34 50,-12 c24,-10 50,14 44,44"/><circle cx="128" cy="60" r="16"/><path d="M134,46 q8,-22 30,-22"/>', 9),
 # grass is food too: a salad bowl that grows
 'green5': st('<path d="M40,146 H216 a88,78 0 0 1 -176,0 Z"/><path d="M96,226 H160"/>') + ic('plant', 0.42, 128, 86) + ic('leaf', 0.22, 62, 104) + ic('leaf', 0.22, 194, 104, 90),
 # the sea wolf: a fish and an anchor
 'fish4': ic('anchor', 0.7, 128, 124) + ic('fish-simple', 0.36, 190, 196, 0, True) + st('<path d="M24,222 q14,-12 28,0 t28,0"/>', 7),
 # the fire-breather
 'hot3': ic('pepper', 0.66, 96, 146) + ic('fire', 0.36, 196, 96) + ic('fire', 0.2, 214, 170) + st('<path d="M150,120 l16,-8 M154,150 l18,4"/>', 7),
 # the chicken tycoon in a top hat
 'chicken8': ic('bird', 0.74, 128, 158) + ko(f'<g transform="translate(96 76) rotate(-14) scale(0.9)">{TOPHAT}</g>', 22) + st(f'<g transform="translate(96 76) rotate(-14) scale(0.9)">{TOPHAT}</g>', 9) + ic('coins', 0.22, 208, 208),
 # a champion's breakfast: the egg on the podium
 'morning8': st('<path d="M30,224 V170 H94 V128 H162 V186 H226 V224 Z"/>', 9) + ic('egg', 0.3, 128, 82) + ic('sun', 0.2, 206, 56) + st('<path d="M120,150 h8 v26"/>', 7),
 # lightning in a stopwatch
 'fast10': st('<circle cx="128" cy="144" r="80"/><path d="M110,30 h36 M128,30 v30 M190,74 l14,-14"/>', 10) + ic('lightning', 0.44, 128, 144),
 # a gamer with a spoon: three lives left
 'game3': ic('game-controller', 0.74, 128, 150) + ic('heart', 0.18, 82, 56) + ic('heart', 0.18, 128, 48) + ic('heart', 0.18, 174, 56),
 # the festive table
 'feast3': st('<path d="M30,150 H226 M52,150 V226 M204,150 V226 M30,150 q14,36 34,0 q30,36 64,0 q34,36 64,0 q20,36 34,0"/>', 8) + ic('cake', 0.4, 128, 96) + ic('confetti', 0.2, 50, 62) + ic('sparkle', 0.16, 208, 58),
 # there is a face: a snapshot that smiles
 'face': st('<g transform="rotate(-6 128 128)"><rect x="56" y="34" width="144" height="188" rx="10"/><rect x="74" y="52" width="108" height="112" rx="4"/><circle cx="110" cy="98" r="5" fill="#fff"/><circle cx="146" cy="98" r="5" fill="#fff"/><path d="M104,124 q24,22 48,0"/><path d="M96,194 H160" stroke-width="7"/></g>', 9),
 # the chef's eye: a heart for a pupil
 'like10': st('<path d="M24,128 C64,66 192,66 232,128 C192,190 64,190 24,128 Z"/>', 10) + ic('heart', 0.3, 128, 130) + st('<path d="M64,62 l-10,-18 M128,48 v-20 M192,62 l10,-18"/>', 8),
 # the strict critic: monocle, moustache, five stars
 'rate10': stars(5, 128, 110, 84, 160, 20, 0.15) + st('<circle cx="160" cy="118" r="26"/><path d="M186,124 q20,40 -6,84" stroke-width="5"/>', 8) + st('<path d="M84,112 q12,-10 24,0"/>', 8)
         + f'<g transform="translate(128 184) scale(1.05)" fill="#fff">{MOUSTACHE}</g>',
 # your own chef: a pencil draws the pot
 'own1': st('<path d="M50,128 H170 V196 a20,20 0 0 1 -20,20 H70 a20,20 0 0 1 -20,-20 Z" stroke-dasharray="14 12"/><path d="M34,128 H186"/>', 9) + ic('pencil-simple', 0.5, 186, 84, 0, True),
 # the author's kitchen: a signed recipe card
 'own5': st('<rect x="36" y="56" width="184" height="150" rx="12"/><path d="M110,92 H196 M110,118 H180" stroke-width="7"/><path d="M60,176 c14,-30 22,-30 26,-8 c4,18 12,-22 22,-22 c12,0 6,28 20,22 c12,-6 18,-22 30,-10 c8,8 22,4 36,-2" stroke-width="7"/>', 9) + ic('chef-hat', 0.24, 76, 100),
 # the owl with a ladle
 'night5': st('<path d="M64,104 c0,-70 128,-70 128,0 v52 c0,84 -128,84 -128,0 Z"/><path d="M70,74 l-10,-34 l34,16 M186,74 l10,-34 l-34,16"/><circle cx="102" cy="112" r="24"/><circle cx="154" cy="112" r="24"/><path d="M120,140 l8,14 l8,-14"/><path d="M96,186 q8,10 16,0 M144,186 q8,10 16,0" stroke-width="6"/>', 9)
         + '<circle cx="102" cy="112" r="8" fill="#fff"/><circle cx="154" cy="112" r="8" fill="#fff"/>' + ko('<path d="M214,92 V186 a16,14 0 0 0 32,0 h-32"/>', 20) + st('<path d="M214,92 V186 M198,186 h32 a16,16 0 0 1 -32,0"/>', 8),
 # the early bird sings at sunrise
 'early': st('<path d="M24,196 H232"/><path d="M76,196 a52,52 0 0 1 104,0"/><path d="M128,116 v-22 M70,138 l-16,-16 M186,138 l16,-16 M44,170 l-20,-6 M212,170 l20,-6"/>', 9) + ic('bird', 0.34, 196, 66) + st('<path d="M140,52 v-22 l16,6 M118,76 v-18 l12,4" stroke-width="6"/>', 6),
 # the collector: three medals in a row
 'ten': ic('medal', 0.5, 70, 136) + ic('medal', 0.5, 186, 136) + ic('medal', 0.62, 128, 124, 0, True),
 # a museum in the kitchen
 'thirty': ic('bank', 0.8, 128, 146) + ic('chef-hat', 0.24, 128, 40, 0, True),
})

SCENES.update({
 # Father Frost in the kitchen: the pot in a winter hat
 'santa': ic('cooking-pot', 0.62, 128, 170) + ko('<path d="M76,104 C92,44 150,30 186,64 L172,104 Z"/>', 14)
        + st('<path d="M80,96 C96,46 148,34 184,66"/><rect x="66" y="94" width="116" height="24" rx="12"/><circle cx="194" cy="74" r="13"/>', 9) + ic('snowflake', 0.2, 44, 60) + ic('snowflake', 0.14, 220, 150),
 # the Easter bread came out well
 'easter': st('<path d="M56,116 V214 H152 V116"/><path d="M48,116 c0,-70 112,-70 112,0 c0,18 -14,18 -14,2 c0,26 -22,26 -22,2 c0,22 -22,22 -22,0 c0,24 -22,24 -22,0 c0,16 -18,14 -18,-4 Z"/><path d="M84,74 l6,8 M112,62 l2,10 M130,80 l8,-6" stroke-width="6"/>', 9)
         + st('<ellipse cx="200" cy="176" rx="28" ry="38"/><path d="M174,170 l12,-12 l14,12 l14,-12 l12,12"/>', 8),
 # the pumpkin king
 'pumpkin': st('<ellipse cx="128" cy="160" rx="88" ry="62"/><ellipse cx="128" cy="160" rx="44" ry="62"/><path d="M128,98 V222"/><path d="M128,98 c0,-16 8,-24 22,-26"/>', 9) + ic('crown-simple', 0.34, 128, 50, 0, True),
})
