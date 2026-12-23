#!/usr/bin/env python3
"""Build Ghanaian Sign Language I (DRS 159) for the app from the audited inventory in editor/gsl-source.

  data/gsl/signs.json      one entry per sign, with every drawing the book gives of it
  data/gsl/bank-topics.json, bank-signs.json, bank-theory-topics.json, bank-theory.json   the same signs and the theory
                           questions as an ordinary Q Bank course, so practice, saving, results and review are the shared ones
  data/gsl/sentences.json  gloss reading exercises (text, not video)
  img/gsl/<name>.webp      the drawings, under names that do not give the meaning away

Left out until someone checks them against the book (HOLD_* below and flags in the source): faint scans, uncertain labels
and descriptions, labels whose spelling the course has not settled, and theory answers that need a page of the book.
Signs the book draws identically stay in Learn, with a note, but are never asked: the picture cannot tell them apart.

Run: python3 editor/gsl.py [folder holding img/gsl/159]"""
import hashlib, json, os, re, shutil, sys
from collections import Counter, OrderedDict

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = lambda f: json.load(open(os.path.join(R, 'editor/gsl-source', f), encoding='utf-8'))
src = S('drs159-signs.json')
HOLD_THEORY = {'dq-gsl1-' + n: 'needs a page of the book' for n in '0010 0017 0023 0037 0077 0102 0120 0121'.split()}


def why_out(s):
    fl = s.get('fl') or []
    if s.get('verify') or s.get('st') in ('verify', 'partial', 'book_error'):
        return 'label or description uncertain'
    if 'faint_source' in fl or s.get('st') == 'verified_faint':
        return 'faint scan'
    if s.get('var'):
        return 'spelling not settled'
    return ''


out, by = [], OrderedDict()
for s in src['signs']:
    r = why_out(s)
    if r:
        out.append((s['id'], s['a'], r))
    else:
        by.setdefault(s['c'], []).append(s)
name = lambda i: hashlib.md5(('dq-gsl:' + i).encode()).hexdigest()[:10] + '.webp'
# a sign keeps the group it is taught in first (Lessons before the dictionary pages)
rank = {g['id']: n for n, g in enumerate(src['groups'])}
signs, files = [], []
for c, l in by.items():
    l.sort(key=lambda s: rank[s['g']])
    p = l[0]
    acc = []
    for s in l:
        acc += [a for a in s['acc'] if a not in acc]
    how = next((s for s in l if s.get('how')), None)
    e = OrderedDict(id=c, a=p['a'], ac=acc, g=p['g'])
    also = sorted({s['g'] for s in l if s['g'] != p['g']}, key=rank.get)
    if also:
        e['ga'] = also
    e['im'] = []
    for s in l:
        f = name(s['id'])
        files.append((s['img'], f))
        e['im'].append([f, s['w'], s['h']])
    if how:
        e['how'] = how['how']
        clue = next((s.get('clue') for s in l if s.get('clue')), None)
        if clue and not any(re.search(r'\b' + re.escape(a) + r'\b', clue, re.I) for a in acc):
            e['clue'] = clue
    twin = [t for s in l if not s.get('twinSoft') for t in s.get('twin') or []]
    if twin:
        e['learn'] = 1
        e['same'] = [next(x['a'] for x in src['signs'] if x['id'] == t) for t in twin]
    signs.append(e)
ids = {s['id'] for s in signs}
cof = {s['id']: s['c'] for s in src['signs']}
looks = []
for g in src['lookalikes']:
    m = list(OrderedDict((cof[i], 1) for i in g['ids'] if cof[i] in ids))
    if len(m) > 1:
        looks.append({'ids': m, 'tell': g['tell']})
groups = [dict(id=g['id'], title=g['title'], sub=g['sub']) for g in src['groups'] if any(s['g'] == g['id'] for s in signs)]

topics = [dict(id=t['id'], title=t['title'], short=t['short']) for t in sorted(S('gsl1-topics.json'), key=lambda t: t['order'])]
qs = [q for q in S('gsl1-curated.json')['questions'] if q['id'] not in HOLD_THEORY]
sent = [i for i in S('drs159-sentences.json')['items'] if not any(h[8:] in str(i.get('src')) for h in HOLD_THEORY)]


def write(f, d):
    os.makedirs(os.path.join(R, 'data/gsl'), exist_ok=True)
    open(os.path.join(R, 'data/gsl', f), 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n')


write('signs.json', dict(v=1, groups=groups, looks=looks, signs=signs))
tell = {}
for n, g in enumerate(looks):
    for i in g['ids']:
        tell.setdefault(i, []).append(n)
bank = []
for s in signs:
    if s.get('learn'):
        continue
    q = OrderedDict(id=s['id'], type='typed', topicId=s['g'], stem='What does this sign mean?', sign=1,
                    parts=[dict(kind='strict', label='Meaning', answer=s['ac'][0], accept=s['ac'][1:])],
                    images=[dict(src='img/gsl/' + f, w=w, h=h, alt='Drawing of the sign') for f, w, h in s['im']])
    if s.get('how'):
        q['why'] = 'How to sign it: ' + s['how']
    if s.get('clue'):
        q['hint'] = s['clue']
    if tell.get(s['id']):
        q['look'] = tell[s['id']]
    bank.append(q)
write('bank-topics.json', [dict(id=g['id'], title=g['title'] + (': ' + g['sub'][0].lower() + g['sub'][1:] if g['sub'] else ''), short=g['title'], order=n) for n, g in enumerate(groups)])
write('bank-signs.json', dict(v=1, tells=[g['tell'] for g in looks], questions=bank))
write('bank-theory-topics.json', [dict(t, order=n) for n, t in enumerate(t for t in topics if any(q['topicId'] == t['id'] for q in qs))])
KEEP = ('id', 'topicId', 'stem', 'options', 'correctAnswer', 'why', 'notes')
write('bank-theory.json', dict(v=1, questions=[dict({k: q[k] for k in KEEP if q.get(k)}, type='single-best') for q in qs]))
write('sentences.json', dict(v=1, items=[{k: v for k, v in i.items() if k != 'src'} for i in sent]))
D = os.path.join(R, 'img/gsl')
if len(sys.argv) > 1:
    shutil.rmtree(D, ignore_errors=True)
    os.makedirs(D)
    for a, b in files:
        shutil.copy(os.path.join(sys.argv[1], a), os.path.join(D, b))
missing = [b for _, b in files if not os.path.exists(os.path.join(D, b))]
if missing:
    sys.exit('%d drawings missing' % len(missing))
print('source', len(src['signs']), 'drawings,', len(set(cof.values())), 'signs,', len(src['groups']), 'groups,', len(src['lookalikes']), 'confusion groups')
print('app', len(files), 'drawings,', len(signs), 'signs,', sum(1 for s in signs if not s.get('learn')), 'can be asked,', len(groups), 'groups,', len(looks), 'confusion groups')
print('theory', len(qs), 'of', len(qs) + len(HOLD_THEORY), 'in', len(topics), 'topics; exercises', len(sent))
print('held', len(out), Counter(r for *_, r in out))
for i, a, r in out:
    print('  ', a, '|', r, '|', 'another drawing stays' if cof[i] in ids else 'sign held', '|', i)
print('sentences dropped', [i['id'] for i in S('drs159-sentences.json')['items'] if i not in sent])
