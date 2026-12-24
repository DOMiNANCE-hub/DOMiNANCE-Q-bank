#!/usr/bin/env python3
"""Builds the offline pack manifests read by packs.js. Run from the repository root after any change of a question file, gsl.py or practicals.py:
    python3 editor/packs.py            writes data/packs/<id>.json
    python3 editor/packs.py --check    fails when a manifest no longer matches the files it lists
Each entry is [path, content hash, bytes]. packs.js downloads only entries whose hash it does not hold."""
import glob, hashlib, json, os, re, sys

def photos(name):
    return sorted({'img/sc/' + f for f in re.findall(r'[\w.-]+\.webp', open(f'data/practicals/{name}.json', encoding='utf-8').read())})

def texts(x): # every question file a course names in the catalogue
    if isinstance(x, str): return {x} if x.startswith('data/') and os.path.exists(x) else set()
    return set().union(*map(texts, x.values() if isinstance(x, dict) else x)) if isinstance(x, (dict, list)) else set()
def courses(): # q-<course key>: the questions of one course, with the drawings they show
    for y in json.load(open('data/catalog.json', encoding='utf-8'))['years']:
        for sem, l in [(s['id'], s['courses']) for s in y.get('semesters', [])] or [('', y.get('courses', []))]:
            for c in l:
                if c.get('status') != 'live' or c['id'].startswith('gsl'): continue
                for part in c.get('semesters') or [c]:
                    key = '.'.join(filter(None, [y['id'], sem])) + '/' + c['id'] + ('.' + part['id'] if part is not c else ''); fs = texts(part.get('systems', []))
                    figs = {m for f in fs for m in re.findall(r'img/hb1/[\w.-]+', open(f, encoding='utf-8').read())}; yield 'q-' + re.sub(r'[/.]', '-', key), sorted(fs | figs)

PACKS = {
    'gsl': sorted(glob.glob('data/gsl/*.json')) + sorted(glob.glob('img/gsl/*.webp')),
    'gross': ['data/practicals/gross-written.json', 'data/practicals/gross.json'] + photos('gross'),
    'micro': ['data/practicals/micro-written.json', 'data/practicals/micro.json'] + photos('micro'),
    **dict(courses()),
}
bad = 0; os.makedirs('data/packs', exist_ok=True)
for name, files in PACKS.items():
    rows = [[f, hashlib.sha256(open(f, 'rb').read()).hexdigest()[:12], os.path.getsize(f)] for f in files]
    text = json.dumps({'v': hashlib.sha256(json.dumps(rows).encode()).hexdigest()[:12], 'bytes': sum(r[2] for r in rows), 'files': rows}, separators=(',', ':')); out = f'data/packs/{name}.json'
    if '--check' in sys.argv:
        ok = os.path.exists(out) and open(out).read() == text; bad += not ok; print(name, 'matches' if ok else 'is out of date')
    else: open(out, 'w').write(text); print(name, len(rows), 'files', round(sum(r[2] for r in rows) / 1e6, 1), 'MB')
sys.exit(bad)
