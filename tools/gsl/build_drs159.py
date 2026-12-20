"""Build the DRS 159 (GSL I) sign data and images for the GSL module.

Usage (from the repository root):
    python3 tools/gsl/build_drs159.py /path/to/GSL_DOMiNANCE_handover

Inputs
  <handover>/1_signs/manifest.json + images/   original crops (kept untouched; not committed)
  tools/gsl/drs159-descriptions.tsv            descriptions proofread against the lecturer's
                                               DRS 159 handout (id, status, text)
  tools/gsl/drs159-overrides.json              academic review decisions (labels, twins, look-alikes)
Outputs
  data/gsl/drs159-signs.json                   compact sign list used by gsl.js
  img/gsl/159/<id>.webp                        grey-scale WebP, longest side 520 px
"""
import json, re, sys, os, unicodedata
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if not SRC or not (SRC / '1_signs/manifest.json').exists():
    sys.exit('Give the path of the unpacked GSL_DOMiNANCE_handover folder.')

manifest = json.loads((SRC / '1_signs/manifest.json').read_text())['items']
over = json.loads((ROOT / 'tools/gsl/drs159-overrides.json').read_text())
desc = {}
for line in (ROOT / 'tools/gsl/drs159-descriptions.tsv').read_text().splitlines():
    if line.strip():
        i, st, t = line.split('\t')
        desc[i] = (st, t)

items = [x for x in manifest if x.get('course') == 'DRS 159']
byid = {x['id']: x for x in items}
O = over['signs']

# ---- concepts: one per distinct sign (lesson and dictionary copies of the same sign share one) ----
parent = {x['id']: x['id'] for x in items}
def find(a):
    while parent[a] != a:
        parent[a] = parent[parent[a]]; a = parent[a]
    return a
def union(a, b):
    if a in parent and b in parent:
        ra, rb = find(a), find(b)
        if ra != rb: parent[max(ra, rb)] = min(ra, rb)
for x in items:
    for y in x.get('same_answer_as') or []:
        union(x['id'], y)
for i, o in O.items():
    if o.get('concept'): union(i, o['concept'])

def clean_label(a):
    return re.sub(r'\s*\((variant|agent|cultural)\)\s*', '', a, flags=re.I).strip()

def part_group(x):
    if x['part'] == 'Basics': return x['section']
    if x['part'] == 'Lessons': return x['section']
    return {'Pronouns and people': 'People and pronouns', 'Time, season and weather': 'Time and weather'}.get(x['section'], x['section'])

# words that are also ordinary instruction words in the descriptions: never hidden
KEEP = {'YOUR', 'AND', 'WITH', 'CHANGE', 'THE', 'YOU', 'FOR', 'OUT', 'BACK', 'DOWN', 'HAND', 'FROM', 'ONE'}

def mask_words(answer_words, text):
    """Hide the answer inside its own clue (e.g. QUESTION: 'draw a question mark')."""
    out = text
    for w in sorted(answer_words, key=len, reverse=True):
        if len(w) < 3 or w.upper() in KEEP: continue
        out = re.sub(r'(?<![A-Za-z])' + re.escape(w) + r'(?![A-Za-z])', '___', out, flags=re.I)
    return out

twin_of, soft_twin = {}, set()
for t in over['twins']:
    for a in t['ids']:
        twin_of[a] = [b for b in t['ids'] if b != a]
        if t.get('soft'): soft_twin.add(a)

look_of = {}
for gi, g in enumerate(over['lookalikes']):
    for a in g['ids']:
        if a in byid: look_of.setdefault(a, []).append(gi)

out_img = ROOT / 'img/gsl/159'
out_img.mkdir(parents=True, exist_ok=True)
signs, total_bytes = [], 0
for x in items:
    i = x['id']; o = O.get(i, {})
    answer = clean_label(o.get('answer', x['answer']))
    accepted = o.get('accepted') or x['accepted_answers']
    if x['section'] == 'Numerals':  # ZERO (0): the word, or the digits
        m = re.match(r'(.+?)\s*\((\d+)\)', x['answer'])
        answer = m.group(1); accepted = [m.group(1), m.group(2)]
    if x['section'] == 'Common hand shapes':
        base = x['answer'].replace("'", '').strip()
        answer = base; accepted = sorted({base, base.replace(' HAND', '').strip()} - {''})
    st, how = desc.get(i, ('none', ''))
    status = o.get('status') or {'ok': 'verified', 'completed': 'verified', 'faint': 'verified_faint', 'book_error': 'book_error', 'partial': 'partial', 'label_uncertain': 'verify', 'none': 'no_text'}[st]
    if o.get('hideHow'): how = ''
    words = set(re.split(r'[\s/]+', ' '.join(accepted))) | {answer}
    clue = mask_words(words, how) if how else ''
    # image: grey-scale WebP, auto-contrast, longest side 520 px (crops are line drawings or scans)
    im = Image.open(SRC / '1_signs' / x['image'])
    im = ImageOps.exif_transpose(im).convert('L')
    im = ImageOps.autocontrast(im, cutoff=1)
    im.thumbnail((520, 520), Image.LANCZOS)
    dst = out_img / (i[4:] + '.webp')
    im.save(dst, 'WEBP', quality=72, method=6)
    total_bytes += dst.stat().st_size
    flags = list(x.get('flags') or [])
    flags = [f for f in flags if f != 'check_label']
    rec = {
        'id': i, 'c': find(i), 'a': answer, 'acc': accepted,
        'g': part_group(x), 'p': x['pdf_page'],
        'img': 'img/gsl/159/' + dst.name, 'w': im.width, 'h': im.height,
        'how': how, 'clue': clue, 'st': status,
    }
    if o.get('variants'): rec['var'] = o['variants']
    if o.get('verify'): rec['verify'] = True
    if o.get('why'): rec['note'] = o['why']
    if flags: rec['fl'] = flags
    if i in twin_of: rec['twin'] = twin_of[i]; rec['twinSoft'] = i in soft_twin
    if i in look_of: rec['look'] = look_of[i]
    # strict mock exams leave out signs whose label or clue cannot be trusted, and identical-twin drawings
    rec['exam'] = not (o.get('verify') or (i in twin_of and i not in soft_twin) or status in ('book_error_unfixed',))
    signs.append(rec)

order = ['Alphabet', 'Numerals', 'Common hand shapes'] + ['Lesson %d' % n for n in range(1, 11)] + ['People and pronouns', 'Time and weather']
groups = []
for g in order:
    n = sum(1 for s in signs if s['g'] == g)
    if n: groups.append({'id': re.sub(r'[^a-z0-9]+', '-', g.lower()).strip('-'), 'title': g, 'sub': over['lessons'].get(g, ''), 'n': n})
gid = {g['title']: g['id'] for g in groups}
for s in signs: s['g'] = gid[s['g']]

looks = [{'ids': [a for a in g['ids'] if a in byid], 'tell': g['tell']} for g in over['lookalikes']]
data = {
    'course': 'DRS 159', 'title': 'Ghanaian Sign Language I',
    'source': 'R. Adade, Introduction to Sign Language; descriptions proofread against the lecturer\'s DRS 159 handout (Dec 2026)',
    'version': 1, 'groups': groups, 'lookalikes': looks, 'signs': signs,
}
(ROOT / 'data/gsl').mkdir(exist_ok=True)
(ROOT / 'data/gsl/drs159-signs.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
print(len(signs), 'signs,', len({s['c'] for s in signs}), 'distinct,', round(total_bytes / 1024), 'KB of images')
