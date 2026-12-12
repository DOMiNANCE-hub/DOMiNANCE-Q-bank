#!/usr/bin/env python3
"""Model stations whose printed letters were lost (black letters on a see-through margin became
black on black): heart front/back (GO-M05/M06) and heart valves (GO-M07). The leader lines are wiped
(straight-line detection + inpainting, /tmp/mdl/clean2.py) and each lettered part gets a coloured pin.
Torso stations (GO-M09/M10): the dark-grey numbers in the margins are turned white.
Run after sc-gross-orig.py:  python3 editor/tools/model-pins.py [/tmp/mdl]"""
import json, os, sys
from PIL import Image
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MDL = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mdl'
OUT = os.path.join(R, 'data/steeplechase/grossorig.json')
# station: (cleaned photo, alt, view note, {question key: (pin colour, x, y, new text)})
SPEC = {
 'GO-M05': ('r05f', 'A heart model seen from the front, with coloured pins', {
   'a': ('red', 0.87, 0.475, 'Identify the chamber at the red pin'),
   'b': ('green', .19, .15, 'Identify the vessel at the green pin'),
   'c': ('yellow', .36, .055, 'Identify the vessel at the yellow pin, the first branch of the arch'),
   'd': ('blue', 0.54, 0.235, 'Identify the vessel at the blue pin'),
   'e': ('purple', .66, .27, 'Identify the ear-like flap at the purple pin'),
   'f': ('orange', 0.095, 0.44, 'Identify the chamber at the orange pin')}),
 'GO-M06': ('r05b', 'A heart model seen from behind, with coloured pins', {
   'a': ('red', .42, .50, 'Identify the chamber at the red pin'),
   'b': ('green', .91, .47, 'Identify the vessel at the green pin, entering the red-pinned chamber'),
   'c': ('yellow', .75, .84, 'Identify the vessel at the yellow pin'),
   'd': ('blue', .36, .28, 'Identify the vessel at the blue pin'),
   'e': (None, 0, 0, 'Which tube of the posterior mediastinum lies directly behind the red-pinned chamber?')}),
 'GO-M07': ('r07c', 'A heart model opened to show the valves, from the front and from the front left, with coloured pins', {
   'a': ('red', 0.11, 0.497, 'Identify the valve at the red pin, and say how many cusps it has'),
   'b': ('green', .145, .37, 'Identify the valve at the green pin'),
   'c': ('yellow', 0.69, 0.42, 'Identify the valve at the yellow pin'),
   'd': ('blue', 0.728, 0.466, 'Identify the white cords at the blue pin'),
   'e': ('purple', .742, .60, 'Identify the muscle at the purple pin'),
   'f': ('orange', .66, .50, 'Identify the valve at the orange pin'),
   'g': (None, 0, 0, 'Just below the orange-pinned valve, the top of the wall between the two ventricles is thin and fibrous instead of muscular. Name this part of the septum'),
   'h': (None, 0, 0, "On the septal wall of the right atrium, the AV node lies in a small triangle bounded by the attachment of the septal cusp of the red-pinned valve, the opening of the coronary sinus and the tendon of Todaro. Name the triangle")}),
}
def save(im, key):
    out = {}
    for L, tag in ((900, 'src'), (1400, 'src2x')):
        c = im.copy(); c.thumbnail((L, L)); p = 'img/sc/gorig-%s-%d.webp' % (key, L)
        c.save(os.path.join(R, p), 'WEBP', quality=82, method=6); out[tag] = p
        if L == 900: out['w'], out['h'] = c.size
        else: out['w2x'] = c.size[0]
    return out
d = json.load(open(OUT))
for s in d['stations']:
    sp = SPEC.get(s['id'])
    if sp:
        key, alt, qs = sp
        img = save(Image.open(os.path.join(MDL, key + '.png')).convert('RGB'), key)
        img.update(key='grossorig/' + key, alt=alt, credit=s['image'].get('credit'))
        s['image'] = img; s['pins'] = []
        for q in s['questions']:
            c, x, y, t = qs[q['k']]; q['text'] = t
            if c: pin = {'x': x, 'y': y, 'c': c}; q['pins'] = [pin]; s['pins'].append(pin)
    if s['id'] in ('GO-M09', 'GO-M10'):  # make the margin numbers readable
        src = '/tmp/wr/%s.jpg' % s['image']['key'].split('/')[1]
        a = np.array(Image.open(src).convert('RGB')).astype(int); v = a.max(axis=2); sat = v - a.min(axis=2)
        import cv2
        black = (v < 20).astype(np.uint8); margin = cv2.morphologyEx(black, cv2.MORPH_CLOSE, np.ones((41, 41), np.uint8)) > 0
        text = margin & (v >= 22) & (sat < 40)
        a[text] = 255
        img = save(Image.fromarray(a.astype(np.uint8)), s['image']['key'].split('/')[1]); img.update({k: s['image'][k] for k in ('key', 'alt', 'credit') if k in s['image']})
        s['image'] = img
json.dump(d, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('done')
