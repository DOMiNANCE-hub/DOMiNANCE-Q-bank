# Build data/steeplechase/originals.json from ChatGPT's DOMiNANCE Original stations + Claude's review overrides.
# Run: python3 editor/sc-originals.py [source json dir] [micrographs repo clone]  (photos already in img/sc/manifest.json are reused)
# Only stations marked "ok" in editor/sc-source/review_orig.json are shown; everything else stays hidden.
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
SRC = sys.argv[1] if len(sys.argv) > 1 else R + 'editor/sc-source/originals'
st_src = json.load(open(SRC + '/steeplechase_originals_v1.json'))['stations']
mcq_src = json.load(open(SRC + '/steeplechase_originals_linked_mcqs_v1.json'))['mcqs']
revp = R + 'editor/sc-source/review_orig.json'
rev = json.load(open(revp)) if os.path.exists(revp) else {}
OUT = R + 'img/sc/'; manp = OUT + 'manifest.json'; man = json.load(open(manp))
LIB = json.load(open(R + 'data/steeplechase/learn.json'))
SYS = {'Digestive': ('gi', 'GI tract', '🍔'), 'Oral cavity': ('oral', 'Oral cavity & salivary glands', '👅'), 'Digestive accessory organs': ('liver', 'Liver, gallbladder & pancreas', '🟤'),
       'Cardiovascular': ('cvs', 'Blood vessels & heart', '🫀'), 'Connective tissue': ('ct', 'Connective tissue', '🧵'), 'Endocrine': ('endo', 'Endocrine', '🧪'),
       'Epithelium': ('epi', 'Epithelium', '🧱'), 'Female reproductive': ('female', 'Female reproductive', '♀️'), 'Integumentary': ('skin', 'Skin', '✋'),
       'Lymphatic': ('lymph', 'Lymphoid organs', '🛡️'), 'Male reproductive': ('male', 'Male reproductive', '♂️'), 'Muscle': ('muscle', 'Muscle', '💪'),
       'Respiratory': ('resp', 'Respiratory system', '🫁'), 'Special senses': ('senses', 'Special senses', '👁️'), 'Urinary': ('urinary', 'Urinary system', '🫘')}
# image index: "17B/94a.jpg" -> path
idx = {}
IMGDIR = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/src/micro'  # clone of DOMiNANCE-micrographs
for d, _, fs in os.walk(IMGDIR):
    if '.git' in d: continue
    m = re.search(r'virtual\s+(?:interactive\s+)?(\w+)', d); code = m.group(1) if m else 'Practical 1'
    for f in fs:
        if re.search(r'\.(jpe?g|png)$', f, re.I): idx[f'{code}/{f}'.lower()] = os.path.join(d, f)
def find(k):
    return idx.get(k.lower()) or idx.get(('practical 1/' + k.split('/')[-1]).lower())
def trim(im):
    g = im.convert('L')
    for bg in (255, 0):
        b = ImageChops.difference(g, Image.new('L', g.size, bg)).point(lambda p: 255 if p > 18 else 0).getbbox()
        if b and (b[2]-b[0])*(b[3]-b[1]) < .97*g.size[0]*g.size[1]: im = im.crop(b); g = im.convert('L')
    return im
from PIL import ImageChops
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 40)
except Exception: FONT = None
def save(key, im):
    if key in man: return man[key]
    im = im.convert('RGB'); w, h = im.size; slug = 'orig-' + re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')
    e = {'key': key}
    for j, L in enumerate([900] + ([1400] if max(w, h) > 1100 else [])):
        f = min(1, L / max(w, h)); r = im if f >= 1 else im.resize((round(w*f), round(h*f)), Image.LANCZOS); fn = f'{slug}-{r.size[0]}.webp'
        if not os.path.exists(OUT + fn): r.save(OUT + fn, 'WEBP', quality=72 if j == 0 else 60, method=6)
        if j == 0: e.update(src='img/sc/' + fn, w=r.size[0], h=r.size[1])
        else: e.update(src2x='img/sc/' + fn, w2x=r.size[0])
    man[key] = e; return e
def image_for(s):
    keys = [i['image_key'] for i in (s.get('images') or []) if i.get('image_key')]
    if not keys: return None
    if 'orig/' + '+'.join(keys) in man: return man['orig/' + '+'.join(keys)]
    paths = [find(k) for k in keys]
    if not all(paths): return None
    if len(keys) == 1: return save('orig/' + keys[0], trim(Image.open(paths[0])))
    ims = [trim(Image.open(p)).convert('RGB') for p in paths]; H = 900
    ims = [i.resize((round(i.width*H/i.height), H)) for i in ims]
    S = Image.new('RGB', (sum(i.width for i in ims) + 24*(len(ims)-1), H + 64), 'white'); x = 0; d = ImageDraw.Draw(S)
    for n, i in enumerate(ims):
        S.paste(i, (x, 64)); d.text((x + 8, 8), 'AB'[n] if n < 2 else str(n+1), fill='black', font=FONT); x += i.width + 24
    return save('orig/' + '+'.join(keys), S)
LABEL = re.compile(r'label(l)?ed|pointer|arrow|structures? [A-H]\b', re.I)
def qconv(q, ov):
    a = dict(q['answer'], **ov.get('answer', {})); t = a.get('type'); pts = a.get('key_points') or []
    out = {'k': '', 'text': ov.get('text') or q['text'], 'explain': a.get('explanation') or ''}
    if t == 'short':
        acc = list(dict.fromkeys([a.get('model_answer', '')] + (a.get('accepted_answers') or [])))
        out.update(type='short', answer=a.get('model_answer', ''), accept=acc, marks=a.get('marks_hint') or 1)
    else:
        need = a.get('marks_hint') or len(pts); out.update(type='points', points=pts, need=min(need, len(pts)) if pts else 0, marks=need, answer=a.get('model_answer', ''))
    return out
def learn_key(t):
    from importlib import util
    return None
RULES = [('gastro-?oesophageal', 'gastro-oesophageal-junction'), ('anorectal', 'anorectal-junction'), ('oesophag', 'oesophagus'), ('pylor', 'stomach-pylorus'), ('fundus|fundic|oxyntic|stomach|gastric', 'stomach-fundus'),
         ('duoden', 'duodenum'), ('jejun', 'jejunum'), (r'\bile|ileum', 'ileum'), ('appendix', 'appendix'), ('colon|large intestin|rectum', 'colon'), ('parotid', 'parotid'), ('submandibular', 'submandibular'), ('sublingual', 'sublingual'),
         ('pancrea', 'pancreas'), ('liver|hepat', 'liver'), ('gall', 'gallbladder'), ('papill|taste|tongue', 'tongue'), (r'\blip\b', 'lip'), ('tooth|dentin|enamel', 'tooth'), ('thick skin', 'skin-thick'), ('skin', 'skin-thin'),
         ('skeletal muscle', 'skeletal-muscle'), ('smooth muscle', 'smooth-muscle'), ('cardiac muscle', 'cardiac-muscle'), ('lymph node', 'lymph-node'), ('testis|seminiferous', 'testis'), ('vas deferens|ductus deferens', 'vas-deferens'),
         ('seminal vesicle', 'seminal-vesicle'), ('prostat', 'prostate'), ('ovary|follicle|corpus luteum', 'ovary'), ('vagina', 'vagina'), ('ureter', 'ureter'), ('mammary', 'mammary'), ('parathyroid', 'parathyroid'), ('penis', 'glans-penis')]
def lk(t):
    t = (t or '').lower()
    for p, k in RULES:
        if re.search(p, t): return k if k in LIB else None
mq = {}
for m in mcq_src: mq.setdefault(m['station_id'], []).append(m)
systems = {}; stations = []; shown = 0
for s in st_src:
    o = rev.get(s['id'], {}); sy = SYS.get(s['system'], ('other', 'Other', '🔬')); systems[sy[0]] = {'id': sy[0], 'title': sy[1], 'emo': sy[2]}
    qs = []
    for q in s['questions']:
        ov = o.get('q', {}).get(q['question_id'], {})
        if ov.get('drop') or (LABEL.search(q['text']) and not ov.get('keep')): continue
        qq = qconv(q, ov); qq['k'] = 'abcdefghij'[len(qs)]; qs.append(qq)
    img = image_for(s) if s.get('images') else None
    name = o.get('name') or s.get('proposed_specimen') or ''
    st = {'id': s['id'], 'system': sy[0], 'set': 'orig', 'order': len(stations), 'title': name if not img else 'Station', 'lead': o.get('lead', ''), 'image': img, 'pointers': [], 'questions': qs, 'name': name}
    k = o.get('learn') or lk(name)
    if k: st['learn'] = k
    mc = []
    for m in mq.get(s['id'], []):
        mo = o.get('mcq', {}).get(m['id'], {})
        if mo.get('drop'): continue
        opts = dict(m['options'], **mo.get('options', {}))
        mc.append({'stem': mo.get('stem') or m['question'], 'options': [{'k': k2, 't': opts[k2]} for k2 in sorted(opts)], 'answer': mo.get('answer') or m['correct_answer'],
                   'why': mo.get('why') or m.get('explanation', ''), 'notes': mo.get('notes') or {k2: v for k2, v in (m.get('option_feedback') or {}).items() if k2 != m['correct_answer'] and isinstance(v, str)}})
    if mc and o.get('mcq_ok'): st['mcq'] = mc
    if not (o.get('ok') and qs and (img or not s.get('images'))): st['hidden'] = True
    else: shown += 1
    stations.append(st)
json.dump(man, open(manp, 'w'), indent=1)
json.dump({'note': 'Generated by sc-originals.py. Only Claude-reviewed stations are shown.', 'systems': sorted(systems.values(), key=lambda x: x['title']),
           'sets': [], 'stations': stations}, open(R + 'data/steeplechase/originals.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('stations', len(stations), 'shown', shown, 'with image', sum(1 for x in stations if x['image']))
