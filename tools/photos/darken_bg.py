"""Moves the studio background of opaque photos to the app's page colour.

The recipe photos are shot on one flat dark grey (#222222). When the page colour changes, the photos
must follow it or every photo shows as a box. This shifts only the dark, background-like tones:
a pixel as dark as the background moves by the full difference, and the shift fades out towards
brighter pixels, so food, plates and steam keep their colours. Shadows stay darker than the page.

    python3 tools/photos/darken_bg.py 22 assets/recipes/*/*.webp

A file whose border already has the target tone is left alone, so the script can be run again.
"""
import sys
import numpy as np
from PIL import Image


def border_tone(a):
    b = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    return float(np.median(b))


def darken(path, target):
    im = Image.open(path)
    if im.mode != 'RGB':
        return 'skip'
    a = np.asarray(im).astype(np.float32)
    m = border_tone(a)
    d = m - target
    if abs(d) <= 1 or m > 60:
        return 'same'
    v = a.max(axis=2)
    w = np.clip((m + 56 - v) / 48, 0, 1)
    w = w * w * (3 - 2 * w)
    out = np.clip(a - (d * w)[..., None], 0, 255).astype(np.uint8)
    Image.fromarray(out).save(path, 'WEBP', quality=90, method=4)
    return 'done'


if __name__ == '__main__':
    target = float(sys.argv[1])
    count = {}
    for p in sys.argv[2:]:
        r = darken(p, target)
        count[r] = count.get(r, 0) + 1
    print(count)
