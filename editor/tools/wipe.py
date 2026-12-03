"""wipe.py SPEC.json  ->  clean/<out>.jpg  and  /tmp/wp_<name>.jpg (mask preview)
spec: {"src": "...", "out": "...", "crop":[x0,y0,x1,y1] (px, optional, applied last),
       "boxes":[[x0,y0,x1,y1],...]  label text areas (px),
       "lines":[[x0,y0,x1,y1,w],...] arrows (px),
       "black":[[x0,y0,x1,y1],...] areas filled with flat black (labels on black background),
       "colour": optional {"rgb":[r,g,b],"tol":60,"in":[[x0,y0,x1,y1],...]} extra mask by colour inside regions}
Masked pixels are filled by OpenCV inpainting from the surrounding tissue."""
import sys, json, os, cv2, numpy as np
sp = json.load(open(sys.argv[1])); base = os.path.dirname(os.path.abspath(__file__))
im = cv2.imread(os.path.join(base, 'src', sp['src'])); H, W = im.shape[:2]
m = np.zeros((H, W), np.uint8)
for b in sp.get('boxes', []): cv2.rectangle(m, (int(b[0]), int(b[1])), (int(b[2]), int(b[3])), 255, -1)
for l in sp.get('lines', []): cv2.line(m, (int(l[0]), int(l[1])), (int(l[2]), int(l[3])), 255, int(l[4]) if len(l) > 4 else 9)
for c in sp.get('colours', []):
    tgt = np.array(c['rgb'][::-1], np.int16); d = np.abs(im.astype(np.int16) - tgt).max(axis=2) < c.get('tol', 60)
    reg = np.zeros((H, W), bool)
    for r in c['in']: reg[int(r[1]):int(r[3]), int(r[0]):int(r[2])] = True
    cm = (d & reg).astype(np.uint8) * 255; cm = cv2.dilate(cm, np.ones((5, 5), np.uint8), iterations=c.get('grow', 2)); m |= cm
autos = sp.get('auto', []); autos = [autos] if isinstance(autos, dict) else autos
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
for a in autos:  # bright, saturated label ink (text, arrows); 'only' limits it to label areas, 'keep' protects areas
    am = ((hsv[:, :, 1] > a.get('s', 185)) & (hsv[:, :, 2] > a.get('v', 150)) & (hsv[:, :, 1] <= a.get('smax', 255)) & (hsv[:, :, 2] <= a.get('vmax', 255)) & (hsv[:, :, 0] >= a.get('hue', [0, 180])[0]) & (hsv[:, :, 0] <= a.get('hue', [0, 180])[1])).astype(np.uint8) * 255
    if a.get('only'):
        reg = np.zeros((H, W), np.uint8)
        for r in a['only']: reg[int(r[1]):int(r[3]), int(r[0]):int(r[2])] = 255
        am &= reg
    for r in sp.get('keep', []): am[int(r[1]):int(r[3]), int(r[0]):int(r[2])] = 0
    am = cv2.dilate(am, np.ones((3, 3), np.uint8), iterations=a.get('grow', 3)); m |= am
if not m.any(): out = im.copy()
elif sp.get('method', 'fsr') == 'fsr':  # frequency-selective reconstruction: rebuilds tissue texture, not a smear
    out = np.zeros_like(im); cv2.xphoto.inpaint(im, 255 - m, out, cv2.xphoto.INPAINT_FSR_FAST)
else: out = cv2.inpaint(im, m, sp.get('radius', 7), cv2.INPAINT_TELEA)
for b in sp.get('black', []): cv2.rectangle(out, (int(b[0]), int(b[1])), (int(b[2]), int(b[3])), tuple(sp.get('bg', [0, 0, 0])), -1)
if sp.get('crop'): x0, y0, x1, y1 = [int(v) for v in sp['crop']]; out = out[y0:y1, x0:x1]
cv2.imwrite(os.path.join(base, 'clean', sp['out']), out, [cv2.IMWRITE_JPEG_QUALITY, 92])
pv = im.copy(); pv[m > 0] = (pv[m > 0] * 0.3 + np.array([255, 0, 255]) * 0.7).astype(np.uint8)
for b in sp.get('black', []): cv2.rectangle(pv, (int(b[0]), int(b[1])), (int(b[2]), int(b[3])), (0, 255, 0), 2)
cv2.imwrite('/tmp/wp_' + sp['out'], pv)
print(sp['out'], out.shape[1], 'x', out.shape[0])
