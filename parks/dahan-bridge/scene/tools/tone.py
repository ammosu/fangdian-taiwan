# Shared tone curve (the web page uses the same one, see src/tone.js). linear scene -> display 0..1
import numpy as np, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def params():
    p = ROOT + '/data/tone.json'
    return json.load(open(p)) if os.path.exists(p) else dict(exposure=1.0, wb=[1, 1, 1], toe=.0, shoulder=.8, sat=1.0)
def tone(x, p=None):
    p = p or params(); x = (np.maximum(x, 0) + np.array(p.get('haze', [0, 0, 0]), np.float32)) * p['exposure'] * np.array(p['wb'], np.float32)
    s = p['shoulder']; y = np.where(x < s, x, 1 - (1 - s) * np.exp(-(np.maximum(x, s) - s) / (1 - s)))      # soft highlight roll-off
    y = np.maximum(y, 1e-7) ** p.get('toe', 1.0)
    l = (y * [.2126, .7152, .0722]).sum(-1, keepdims=True); y = np.clip(np.maximum(l + (y - l) * p['sat'], y * .16), 0, 1)      # deep colours keep a trace of their third channel, as in the footage
    return np.where(y <= .0031308, y * 12.92, 1.055 * np.maximum(y, 1e-9) ** (1 / 2.4) - .055)
def glare(x, f=None, p=None):
    """lens glare: a 1/r^2 skirt around everything bright, as six gaussians one octave apart; their weights were fitted to the glow around the lamps in the footage (floodlights and street lamps agree).
    x linear HxWx3, f focal length in pixels (default: the phone's, for a 1080 wide portrait picture)"""
    import cv2
    p = p or params(); g = p['glare']; x = np.ascontiguousarray(x, np.float32); h, w = x.shape[:2]; f = f or 1658.22 * w / 1080; l = x.max(-1, keepdims=True); b = x * np.clip((l - 1) / 3, 0, 1); o = x.copy()
    for k in range(6):
        s = 5 * 2 ** k * f / 1658.22; d = max(1, int(s / 4)); q = cv2.resize(b, (max(2, w // d), max(2, h // d)), interpolation=cv2.INTER_AREA) if d > 1 else b
        m = int(4 * s / d) + 1; q = cv2.GaussianBlur(cv2.copyMakeBorder(q, m, m, m, m, cv2.BORDER_CONSTANT), (0, 0), s / d)[m:-m, m:-m]; o += g[k] * (cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR) if d > 1 else q)
    return o
def untone(d, p=None):
    """display 0..1 -> linear scene radiance (inverse of tone where nothing clips)"""
    p = p or params(); d = np.clip(d, 0, .985); y = np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4)
    l = (y * [.2126, .7152, .0722]).sum(-1, keepdims=True); y = np.clip(l + (y - l) / p['sat'], 0, .985) ** (1 / p.get('toe', 1.0)); s = p['shoulder']; x = np.where(y < s, y, s - (1 - s) * np.log(np.maximum((1 - y) / (1 - s), 1e-4)))
    return np.maximum(x / p['exposure'] / np.array(p['wb'], np.float32) - np.array(p.get('haze', [0, 0, 0]), np.float32), 0)
