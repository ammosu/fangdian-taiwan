# Boards, printed panels and the P28 plate, rectified from the footage (needs the local frames in .work/ref) -> assets/tex, data/pictures.json
import sys, os, json; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, ROOT + '/.work')
from fences import *
from PIL import Image, ImageDraw, ImageFont
O = ROOT + '/assets/tex/'; PIC = {}
def save(n, im, q=90, **k): cv2.imwrite(O + n + '.webp', np.clip(im, 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); PIC[n] = dict(f=f'tex/{n}.webp', **k); return im
def level(t, top=.75, per_channel=0.0):
    """scale so that the brightest paper is a plausible white (linear light), optionally removing the lamp's tint"""
    l = np.where(t / 255 <= .04045, t / 255 / 12.92, ((t / 255 + .055) / 1.055) ** 2.4); p = np.percentile(l.reshape(-1, 3), 96, 0); g = top / p.max(); w = (p.max() / np.maximum(p, 1e-3)) ** per_channel; l = np.clip(l * g * w, 0, 1); return np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055) * 255
def sharpen(t, s=1.2, a=.7): return t + a * (t - cv2.GaussianBlur(t, (0, 0), s))
def hole(k, q, ppm, dil=5):
    m = excl(k, 'r', dil); nm = N[k]; keep = IM[nm] if nm in IM else im(nm); IM[nm] = np.dstack([m] * 3).astype(np.float32); h, _, _ = one(k, *q, ppm); IM[nm] = keep; return h[..., 0] > .3
def comp(q, frames, ppm, dil=5, extra=()):
    S_, W_ = [], []
    for f in frames:
        k = list(N).index(f + '.jpg'); t, ok, _ = one(k, *q, ppm); S_.append(t.astype(np.float32)); W_.append((ok & ~hole(k, q, ppm, dil)).astype(np.float32))
    s, w = np.stack(S_), np.stack(W_); ref = s[0]
    for i in range(1, len(s)):
        m = (w[0] > 0) & (w[i] > 0); s[i] *= (np.median(ref[m], 0) / np.maximum(np.median(s[i][m], 0), 1)).clip(.6, 1.6) if m.sum() > 200 else 1
    l = np.where(w > 0, s.mean(3), np.nan); med = np.nanmedian(l, 0); wt = np.exp(-((np.nan_to_num(l) - np.nan_to_num(med)) / 10) ** 2) * w + 1e-9 * w; o = (s * wt[..., None]).sum(0) / np.maximum(wt.sum(0), 1e-12)[..., None]; miss = (w.sum(0) == 0).astype(np.uint8)
    for x0, y0, x1, y1 in extra: miss[y0:y1, x0:x1] = 1
    return cv2.inpaint(np.clip(o, 0, 255).astype(np.uint8), cv2.dilate(miss, np.ones((3, 3), np.uint8)), 7, cv2.INPAINT_TELEA).astype(np.float32)
os.makedirs(O, exist_ok=True); fr = lambda f: list(N).index(f + '.jpg')
# notice boards
t, _, _ = one(fr('v07/0001'), *quad(*S['boardo']), 700); h, w = t.shape[:2]; t = sharpen(cv2.bilateralFilter(np.clip(t, 0, 255).astype(np.float32), 5, 18, 2), 3, .8)
x0, y0, x1, y1 = int(.585 * w), int(.045 * h), int(.945 * w), int(.385 * h); a = np.zeros((y1 - y0, x1 - x0, 3), np.float32); yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] / np.array(a.shape[:2]).reshape(2, 1, 1); a[:] = (96, 92, 84); a[yy < .42] = (158, 168, 158); a += (30 * np.sin(xx * 9 + np.sin(yy * 5) * 2) * (yy > .3))[..., None]; t[y0:y1, x0:x1] = cv2.GaussianBlur(a, (0, 0), 9)      # the photograph on the board is replaced by a plain grey view
save('boardo', level(t, .8), 92)
t, _, _ = one(fr('v07/0577'), *quad(*S['boardw']), 700); h, w = t.shape[:2]; t = t[int(.088 * h):int(.995 * h), int(.012 * w):int(.988 * w)]; save('boardw', level(sharpen(cv2.bilateralFilter(np.clip(t, 0, 255).astype(np.float32), 5, 16, 2), 2.5, .8), .85), 92)
p = np.array([-16.25, -.3, 0]); d = np.array([.35, 1.55, 0]); q = quad(p + .365 * d, p + .955 * d, .875, 1.405); t, _, _ = one(fr('v10/0001'), *q, 400); t = np.clip(t, 0, 255); m = ((t[..., 0] > t[..., 2] * 1.75) & (t.mean(2) < 150)).astype(np.uint8); m = cv2.dilate(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)), np.ones((15, 15), np.uint8)); t = cv2.inpaint(t.astype(np.uint8), m, 9, cv2.INPAINT_TELEA).astype(np.float32); save('boardw3', level(sharpen(t, 2, .6), .8), 90)
# printed panels
z = (.20, 2.03)
f1 = comp(quad(*F_['fence1'], *z), ['v07/0085', 'v07/0097', 'v07/0113', 'v07/0131', 'v07/0150', 'v07/0161', 'v09/0003'], 130, 21, ()); H, W_ = f1.shape[:2]; X = lambda f: int(f * W_); f1[:, X(.895):X(.975)] = f1[:, X(.815):X(.895)][:, ::-1]; e = f1[:, X(.012):X(.02)].mean((0, 1)); f1[:, X(.978):] = e; f1[:int(.055 * H), X(.5):] = e; f1[int(.945 * H):, X(.5):] = e
g = cv2.GaussianBlur(f1, (0, 0), 7); m = np.zeros((H, W_), np.float32); m[:, X(.53):X(.645)] = 1; m[:, X(.88):X(.975)] = .8; m[:, X(.30):X(.44)] = .7; m = cv2.GaussianBlur(m, (0, 0), 7)[..., None]; f1 = f1 * (1 - m) + g * m; save('fence1', level(sharpen(f1, 1.5), .75, .5))
f2 = comp(quad(*F_['fence2'], *z), ['v07/0040', 'v07/0056', 'v07/0065'], 130, 5); H, W_ = f2.shape[:2]; b = cv2.medianBlur(f2.astype(np.uint8), 15).astype(np.float32); m = np.zeros((H, W_), np.float32); cv2.ellipse(m, (int(.26 * W_), int(.62 * H)), (int(.17 * W_), int(.30 * H)), 0, 0, 360, 1, -1); m = cv2.GaussianBlur(m, (0, 0), 9)[..., None]; save('fence2', level(sharpen(f2, 1.5) * (1 - m) + b * m, .75, .5))
f3 = comp(quad(*F_['fence3'], *z), ['v07/0001', 'v07/0017', 'v07/0040', 'v10/0019'], 130, 9); save('fence3', level(sharpen(f3, 1.5), .6, .5))
f4 = comp(quad(*F_['fence4'], *z), ['v07/0150', 'v07/0131', 'v07/0161', 'v07/0113'], 130, 9); H, W_ = f4.shape[:2]; X = lambda f: int(f * W_); Y = lambda f: int(f * H)
f4[Y(.72):, X(.42):X(.72)] = cv2.resize(f4[Y(.66):Y(.86), X(.18):X(.42)], (X(.72) - X(.42), H - Y(.72))); f4[:, X(.02):X(.12)] = f4[:, X(.13):X(.23)][:, ::-1]; e = np.array([214, 196, 186.]); m = np.zeros((H, W_), np.float32); m[Y(.70):Y(.78), X(.40):X(.74)] = 1; m[:, X(.39):X(.45)] = 1; m[:, X(.69):X(.75)] = 1; m[:, X(.10):X(.15)] = 1; m[:Y(.5), X(.25):X(.8)] *= 0; m = cv2.GaussianBlur(m, (0, 0), 8)[..., None]; f4 = f4 * (1 - m) + cv2.GaussianBlur(f4, (0, 0), 9) * m
f4[Y(.93):] = e; f4[:Y(.05)] = e; f4[:, :X(.015)] = e; f4[:, X(.985):] = e; f4[:, X(.545):X(.565)] = e; save('fence4', level(sharpen(f4, 1.5), .75, .75))
# plate: re-set in a matching face, colours from the footage
im_ = Image.new('RGB', (640, 340), '#e9efec'); dr = ImageDraw.Draw(im_); dr.rounded_rectangle((7, 7, 633, 333), 10, fill='#1a8c86'); ft = ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf', 270); ft.set_variation_by_axes([330, 100]); x = 72
for c, dx in (('P', 172), ('2', 175), ('8', 0)): dr.text((x, 168), c, font=ft, fill='#f4f7f5', anchor='lm'); x += dx
save('sign28', np.array(im_)[..., ::-1].astype(np.float32), 95)
json.dump(PIC, open(ROOT + '/data/pictures.json', 'w'), indent=1)
if os.path.exists(ROOT + '/.work/sheets'):
    a = [cv2.imread(O + n + '.webp') for n in PIC]; cv2.imwrite(ROOT + '/.work/sheets/pic.jpg', np.vstack([np.hstack([cv2.copyMakeBorder(cv2.resize(x, None, fx=300 / x.shape[0], fy=300 / x.shape[0], interpolation=cv2.INTER_AREA), 0, 0, 0, 8, 0) for x in g] + [np.zeros((300, 1, 3), np.uint8)])[:, :2100] if 0 else cv2.copyMakeBorder((r := np.hstack([cv2.copyMakeBorder(cv2.resize(x, None, fx=300 / x.shape[0], fy=300 / x.shape[0], interpolation=cv2.INTER_AREA), 0, 4, 0, 8, 0) for x in g])), 0, 0, 0, 2300 - r.shape[1], 0) for g in (a[:3] + a[7:], a[3:5], a[5:7])]))
