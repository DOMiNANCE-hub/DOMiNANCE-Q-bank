#!/usr/bin/env python3
"""Builds the offline pack manifests read by packs.js. Run from the repository root after gsl.py or practicals.py:
    python3 editor/packs.py            writes data/packs/<id>.json
    python3 editor/packs.py --check    fails when a manifest no longer matches the files it lists
Each entry is [path, content hash, bytes]. packs.js downloads only entries whose hash it does not hold."""
import glob, hashlib, json, os, re, sys

def photos(name):
    return sorted({'img/sc/' + f for f in re.findall(r'[\w.-]+\.webp', open(f'data/practicals/{name}.json', encoding='utf-8').read())})

PACKS = {
    'gsl': sorted(glob.glob('data/gsl/*.json')) + sorted(glob.glob('img/gsl/*.webp')),
    'gross': ['data/practicals/gross-written.json', 'data/practicals/gross.json'] + photos('gross'),
    'micro': ['data/practicals/micro-written.json', 'data/practicals/micro.json'] + photos('micro'),
}
bad = 0; os.makedirs('data/packs', exist_ok=True)
for name, files in PACKS.items():
    rows = [[f, hashlib.sha256(open(f, 'rb').read()).hexdigest()[:12], os.path.getsize(f)] for f in files]
    text = json.dumps({'v': hashlib.sha256(json.dumps(rows).encode()).hexdigest()[:12], 'bytes': sum(r[2] for r in rows), 'files': rows}, separators=(',', ':')); out = f'data/packs/{name}.json'
    if '--check' in sys.argv:
        ok = os.path.exists(out) and open(out).read() == text; bad += not ok; print(name, 'matches' if ok else 'is out of date')
    else: open(out, 'w').write(text); print(name, len(rows), 'files', round(sum(r[2] for r in rows) / 1e6, 1), 'MB')
sys.exit(bad)
