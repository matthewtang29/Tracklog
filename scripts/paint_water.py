"""Paints the pond: layers of translucent washes, each with the darker rim real watercolour dries with.
Run: python scripts/paint_water.py   (needs numpy and pillow; the results are committed)"""
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

W, H = 2000, 1300
OUT = "client/public/paint/"

def noise(rng, cell, octaves=4, w=W, h=H):
    total, amp, out = 0, 1.0, np.zeros((h, w), np.float32)
    for o in range(octaves):
        c = max(2, cell / 2**o)
        g = rng.random((int(h / c) + 3, int(w / c) + 3)).astype(np.float32)
        out += amp * np.asarray(Image.fromarray(g).resize((w, h), Image.BICUBIC))
        total += amp
        amp *= 0.5
    out /= total
    return (out - out.mean()) / out.std()

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def pond(name, seed, base, washes, light, strength):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    edge = np.sqrt(((x / W - .5) * 1.75) ** 2 + ((y / H - .5) * 1.6) ** 2)  # 0 in the middle
    img = np.ones((H, W, 3), np.float32) * np.array(base, np.float32) / 255
    # Blot shapes: rounded blooms, from warped noise.
    for i, (colour, level, alpha) in enumerate(washes):
        n = noise(rng, 330 - i * 28, 3) + 2.7 * (edge - .62)
        n += .10 * noise(rng, 16, 2)
        d = n - level
        body = smooth(d, -.015, .05)
        rim = np.exp(-((d - .05) / .045) ** 2)           # pigment gathers at the edge
        inside = .78 + .22 * smooth(d, 0, 1.3)
        a = np.clip(alpha * (body * inside + .30 * rim * body), 0, 1)[..., None]
        img = img * (1 - a) + a * np.array(colour, np.float32) / 255
    # Lifted-out pale blooms near the middle
    n = noise(rng, 260, 3) - 2.2 * (edge - .35) + .12 * noise(rng, 16, 2)
    a = (light[1] * smooth(n, .9, .98))[..., None]
    img = img * (1 - a) + a * np.array(light[0], np.float32) / 255
    # Pigment grain and paper tooth
    img *= (1 + strength * .022 * noise(rng, 60, 5) + strength * .016 * noise(rng, 3, 1))[..., None]
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))
    im.save(OUT + name + ".webp", quality=80, method=6)
    im.resize((900, 585), Image.LANCZOS).save(OUT + name + "-small.webp", quality=78, method=6)

def day():
    pond("day", 11, (133, 183, 232),
         [((104, 160, 222), -.75, .75), ((78, 136, 208), -.15, .7), ((60, 114, 192), .35, .7), ((46, 92, 170), .85, .75), ((35, 72, 145), 1.4, .8)],
         ((158, 201, 238), .42), 1.0)

def night():
    pond("night", 11, (40, 66, 108),
         [((34, 57, 97), -.75, .75), ((28, 48, 85), -.15, .7), ((22, 39, 72), .35, .7), ((17, 31, 59), .85, .75), ((12, 23, 46), 1.4, .8)],
         ((52, 82, 128), .4), 1.2)

def sand():
    # Sand: a small tile that repeats without a seam.
    rng = np.random.default_rng(4)
    T = 360
    f = np.fft.rfft2(rng.normal(size=(T, T)))
    k = np.hypot(np.fft.fftfreq(T)[:, None], np.fft.rfftfreq(T)[None]) + 1e-3
    soft = np.fft.irfft2(f / k ** 1.1 * (k > .012), s=(T, T)); soft /= soft.std()
    speck = rng.random((T, T))
    alpha = np.clip(9 + 6 * soft, 0, 40)
    alpha[speck > .9965] = 70
    tile = np.zeros((T, T, 4), np.uint8); tile[..., :3] = (122, 88, 40); tile[..., 3] = alpha
    Image.fromarray(tile).save(OUT + "sand.webp", quality=70, method=6)

if __name__ == "__main__":
    with ProcessPoolExecutor(3) as pool:
        for job in [pool.submit(f) for f in (day, night, sand)]:
            job.result()
