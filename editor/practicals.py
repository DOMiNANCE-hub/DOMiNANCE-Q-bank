#!/usr/bin/env python3
"""Build the Anatomy practical stations students see.

  data/practicals/gross.json   Gross anatomy
  data/practicals/micro.json   Microanatomy
  data/practicals/gross-written.json, micro-written.json   stations set without a photo: the description is the specimen

Step one, editor/sc-hb2.py, gathers the first-semester stations from the checked source collections. This step adds the
remaining checked stations that have a photo (basic tissues, skin, limbs), letters the pins A to C, moves every
"red pin" in the wording to its letter, keeps the source sets, and drops multiple choice options, which practicals do
not use. It refuses to build when a station awaiting academic review is still in the sources: the list of those is kept
outside this public repository, in the file named by DQ_REVIEW_HOLD ({"pending": [...], "duplicates": {...}}).

Answers: a short answer is marked by the app, and only against the approved answers listed here. "near" lists forms that
are wrong for one stated reason (side missing, the word "muscle" missing) so the review can explain it. British and
American spellings of the same approved answer are both listed. Longer parts are descriptive: the student checks those.

Run: DQ_REVIEW_HOLD=/path/outside/repo.json python3 editor/practicals.py [--check]"""
import json, os, re, runpy, sys
from collections import Counter, OrderedDict

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda p: json.load(open(os.path.join(R, p), encoding='utf-8'))
SRC = lambda c: load('data/steeplechase/%s.json' % c)

hold = os.environ.get('DQ_REVIEW_HOLD')
if not hold:
    sys.exit('Set DQ_REVIEW_HOLD to the private review list. Building without it could release unverified photos.')
if os.path.realpath(hold).startswith(os.path.realpath(R) + os.sep):
    sys.exit('The review list must stay outside the repository.')
_h = json.load(open(hold, encoding='utf-8'))
HELD = {re.sub(r'^H[MG]-', '', i) for i in list(_h['pending']) + list(_h['duplicates'])}

js = open(os.path.join(R, 'sc.js'), encoding='utf-8').read()
FACULTY = set(re.findall(r"'([^']+)'", re.search(r'facultyHolds = new Set\(\[(.*?)\]\)', js).group(1)))
PART = {k: re.findall(r"'([^']+)'", v) for k, v in re.findall(r"'([A-Z0-9-]+)': \[(.*?)\]", re.search(r'partHolds = \{(.*?)\};', js).group(1))}

runpy.run_path(os.path.join(R, 'editor/sc-hb2.py'))

LETTERS = 'ABC'
COLOURS = 'red|blue|green|yellow|purple|orange'
SHORT_WORDS = 4   # longer keys than this are phrases, not names: the student checks those
norm = lambda s: re.sub(r'\s+', ' ', str(s or '').replace('\u2019', "'").strip()).lower()
unparen = lambda s: re.sub(r'\s+', ' ', re.sub(r'\s*\([^)]*\)', '', s)).strip()
SIDE = re.compile(r'\b(right|left)\s+', re.I)


def spellings(a):
    """The same words in British and American spelling, and with or without a hyphen."""
    out = {a}
    for x, y in [('oesoph', 'esoph'), ('coeli', 'celi'), ('fibre', 'fiber'), ('centre', 'center'),
                 ('keratinised', 'keratinized'), ('tumour', 'tumor'), ('calibre', 'caliber'), ('gall bladder', 'gallbladder')]:
        for v in list(out):
            for p, q in ((x, y), (y, x)):
                if re.search(r'(?<![a-z])' + p, v):
                    out.add(re.sub(r'(?<![a-z])' + p, q, v))
        for p, q in (('haem', 'hem'), ('caec', 'cec'), ('oedem', 'edem'), ('foet', 'fet')):  # one way: "hemidiaphragm" is not "haemidiaphragm"
            for w in [v] + list(out):
                if re.search(r'(?<![a-z])' + p, w):
                    out.add(re.sub(r'(?<![a-z])' + p, q, w))
    for v in list(out):
        if re.search(r'\w (the|a|an) ', v):
            out.add(re.sub(r'(?<=\w) (the|a|an) ', ' ', v))
        if '-' in v:
            out |= {v.replace('-', ' '), v.replace('-', '')}
    return out


def answers(q, whole=False):
    """Approved answers, and near misses with the reason they earn nothing."""
    a = q['answer']
    base = norm(a)
    ok = OrderedDict((norm(x), 1) for x in [a, unparen(a)] + [y for x in q.get('accept') or [] for y in (x, unparen(x))] + ([re.split(r': | showing ', a)[0]] if whole else []) if norm(x))
    near = {norm(x): None for x in q.get('half') or []}
    m = SIDE.search(unparen(a))
    if m:  # an approved answer cannot drop the side that the answer states
        nos = norm(SIDE.sub('', unparen(a)))
        for x in list(ok):
            if x == nos:
                del ok[x]; near[x] = None
    for x in list(near):
        if x in ok:
            del near[x]; continue
        need = []
        if m and not re.search(r'\b(right|left)\b', x):
            need.append('side')
        if 'muscle' in base and 'muscle' not in x:
            need.append('muscle')
        near[x] = '+'.join(need) or 'more'
    full = OrderedDict()
    for x in ok:
        for v in sorted(spellings(x), key=lambda v: v != x):
            full[v] = 1
    nr = {}
    for x, why in near.items():
        for v in spellings(x):
            if v not in full:
                nr[v] = why
    return [x for x in full if x != base], nr


def pin_words(t, L):
    """'at the red pin' becomes 'at pin A' and 'Red pin:' becomes 'Pin A:'."""
    def sub(m):
        c = m.group('c').lower()
        return ('Pin ' if m.group(0)[0].isupper() and not m.group(0).lower().startswith('the ') else 'pin ') + L[c] if c in L else m.group(0)
    t = re.sub(r'(?:the )?\b(?P<c>' + COLOURS + r')[- ]pin\b(?!ned)', sub, t, flags=re.I)
    return re.sub(r'\bthe (' + COLOURS + r')-pinned (\w+)', lambda m: 'the ' + m.group(2) + ' at pin ' + L[m.group(1).lower()] if m.group(1).lower() in L else m.group(0), t, flags=re.I)


# A follow-up points at a pin or a label and never says what the pin shows. These named it. Meaning unchanged.
WORDS = {
    'Which nerve supplies most of the muscles of the soft palate?': 'Which nerve supplies most of its muscles?',
    'Which nerve supplies the fibrous and parietal pericardium?': 'Which nerve supplies its fibrous and parietal layers?',
    'Which ventricle has the thicker myocardium?': 'In which ventricle is this layer thicker?',
    'What lies between it and the vocal fold below?': 'What lies between it and the fold below?',
    'Which substance is absorbed mainly in the terminal ileum?': 'Which substance is absorbed mainly in its terminal part?',
    'Which part of the duodenum receives the bile and pancreatic ducts?': 'Which part of it receives the bile and pancreatic ducts?',
    'Which costal cartilage joins the side of the junction between this and the body of the sternum?': 'Which costal cartilage joins the side of the junction between this and the part labelled 11?',
    'What type of joint forms the anterior, articular part of the sacroiliac joint?': 'What type of joint forms its anterior, articular part?',
    'What type of joint is the pubic symphysis?': 'What type of joint is this?',
    'Which bone does the acromion join at a synovial joint?': 'Which bone does it join at a synovial joint?',
    'Which muscle is attached to the upper lip of the spine and the acromion?': 'Which muscle is attached to its upper lip?',
    'With the arm at the side, the inferior angle lies at the level of which rib?': 'With the arm at the side, it lies at the level of which rib?',
    'Which nerve is at risk when the surgical neck breaks?': 'Which nerve is at risk when the bone breaks here?',
    'Which bone does the trochlea join?': 'Which bone does it join?',
    'A baby\u2019s anterior fontanelle is sunken. What does this most suggest?': 'In a baby this is sunken. What does this most suggest?',
    'Which suture joins the two halves of the frontal bone at birth?': 'Which suture joins its two halves at birth?',
    'What is attached to the apex?': 'What is attached to it?',
    'Why does it have only one facet on its head?': 'Why does it have only one facet?',
}


def usable(q):
    """Parts that cannot stand alone here: written for multiple choice, or about a pin that is on another part of the set."""
    return bool(q.get('text')) and not re.search(r'(^|: )Which of these (muscles |passes|opens)', q['text']) and not re.search(r'-pinned (chamber|valve)', q['text'])


def reword(t):
    for a, b in WORDS.items():
        if t.endswith(a):
            USED.add(a)
            return t[:-len(a)] + b
    return t


USED = set()


def station(s, sid, topic, sets, origin, div):
    qs = [q for q in s['questions'] if usable(q) or q.get('role') == 'id']
    pins = []
    for q in qs:
        for p in q.get('pins') or (s.get('pins') if not any(x.get('pins') for x in qs) else None) or []:
            if not any(p['x'] == o['x'] and p['y'] == o['y'] for o in pins):
                pins.append(p)
    if len(pins) > 3:
        sys.exit('More than three pins: ' + sid)
    L = {}
    for i, p in enumerate(pins):
        if p['c'] in L:
            sys.exit('Two pins of one colour: ' + sid)
        L[p['c']] = LETTERS[i]
    out = []
    for q in qs:
        n = {'k': str(q['k']), 'r': 'i' if q.get('role') == 'id' else 'f', 'x': pin_words(reword(re.sub(r'^\[(.*)\]$', r'\1', q['text'].strip())), L)}
        pl = [L[p['c']] for p in q.get('pins') or []]
        if len(pl) == 1:
            n['p'] = pl[0]
        short = q['type'] == 'short' and (q.get('role') == 'id' or len(unparen(q['answer']).split()) <= SHORT_WORDS) and not re.search(r'[;,]', unparen(q['answer']))
        if short:
            ac, nr = answers(q, div == 'm' and q.get('role') == 'id')
            n.update(t='s', a=q['answer'])
            if ac:
                n['ac'] = ac
            if nr:
                n['nr'] = nr
        else:
            pts = q.get('points') or [q['answer']]
            n.update(t='d', pt=pts)
            if q.get('need') and q['need'] < len(pts):
                n['n'] = q['need']
        if q.get('explain'):
            n['e'] = pin_words(q['explain'], L)
        out.append(n)
    im = s.get('image')
    st = OrderedDict(id=sid, f=s.get('from') or s['id'], t=topic, o=origin, name=s.get('name') or '')
    st['sets'] = sets
    if div == 'g' and im:
        st['sp'] = s.get('spec') or 'photo'
    if s.get('lead'):
        st['lead'] = pin_words(s['lead'], L)
    if im:
        st['img'] = {k: v for k, v in dict(src=im['src'], w=im['w'], h=im['h'], x2=im.get('src2x')).items() if v}
    cr = im and im.get('credit')
    if cr:
        st['cr'] = {k: v for k, v in dict(by=cr.get('by'), lic=cr.get('lic'), url=cr.get('url'), note=cr.get('note')).items() if v}
    if pins:
        st['pins'] = [{k: v for k, v in dict(x=p['x'], y=p['y'], a=p.get('a'), hx=p.get('hx'), hy=p.get('hy'), l=LETTERS[i]).items() if v is not None} for i, p in enumerate(pins)]
    if s.get('marks'):
        st['marks'] = s['marks']
    st['q'] = out
    return st


held = lambda i: i in HELD or i in FACULTY or re.sub(r'~\d+$', '', i) in FACULTY
seen_src = set()
src = {c: {s['id']: s for s in SRC(c)['stations']} for c in ['past', 'originals', 'gross', 'grossorig', 'mastery', 'mock']}
for c in ('past', 'originals'):
    bad = [i for i in src[c] if i in HELD]
    if bad:
        sys.exit('%d stations awaiting review are still in %s.json. Take them out first.' % (len(bad), c))

# ---- gross
G, order = [], load('editor/build/hb2g.json')
G_T = [{'id': t['id'], 'title': t['title']} for t in order['systems']] + [{'id': 'limbs', 'title': 'Limbs: muscles and bones'}]
for s in order['stations']:
    f, bare = s['from'], s['id'][3:]
    sets = []
    own = src['gross'].get(f) or src['grossorig'].get(f)
    if own:
        sets.append(own['set'])
        pr = own.get('prac')
        if pr:
            sets.append(pr)
    mk = src['mock'].get(bare)
    if mk:
        sets += [mk['mset'], mk['set']]
    G.append(station(s, s['id'], s['topic'], sets, s['origin'], 'g'))
    seen_src.add(f)
X_T = {'GP-G04': 'chest-wall', 'GP-G05': 'limbs', 'GP-G06': 'limbs', 'GP-G08': 'pelvis', 'GP-G22': 'bones', 'GO-O07': 'bones', 'GO-O08': 'bones', 'GO-O24': 'bones'}
ISID = re.compile(r'^\s*\[?(identify|name|part labelled|what (organ|type|structure)|which bone)', re.I)
for c in ('gross', 'grossorig'):
    for i, s in src[c].items():
        if i in seen_src or held(i) or not s.get('image') or s.get('hidden'):
            continue
        s = dict(s, questions=[dict(q, role='id' if n == 0 and ISID.match(q['text']) else 'fu') for n, q in enumerate(q for q in s['questions'] if q['k'] not in PART.get(i, []))])
        s['spec'] = 'bone' if X_T[i] == 'bones' else 'cadaver'
        if s['questions']:
            G.append(station(s, 'HG-' + i, X_T[i], [s['set']] + ([s['prac']] if s.get('prac') else []), 'past' if c == 'gross' else 'original', 'g'))

# ---- micro
M, order = [], load('editor/build/hb2m.json')
M_T = [{'id': t['id'], 'title': t['title']} for t in order['systems']] + [
    {'id': 'epi', 'title': 'Epithelium'}, {'id': 'ct', 'title': 'Connective tissue, cartilage and bone'}, {'id': 'muscle', 'title': 'Muscle'},
    {'id': 'skin', 'title': 'Skin'}, {'id': 'endo', 'title': 'Endocrine organs'}]
for s in order['stations']:
    if any(q.get('derived') for q in s['questions']):  # a name nobody has confirmed is not a key
        sys.exit('Unconfirmed identification in ' + s['id'])
    if held(s['from']):
        continue
    own = src[s['ref']['coll']][s['from']]
    M.append(station(s, s['id'], s['topic'], [own['set']], s['origin'], 'm'))
    seen_src.add(s['from'])
MOVE = {'PQ-GYASI-41': 'oral', 'PQ-GYASI-P67': 'oral', 'PQ-GYASI-13-P83': 'oral'}
IDT = re.compile(r'^\s*\[?(identify the (specimen|organ|muscle|type of muscle|tissue|matrix)|identify the specimen or|identify this|what type of muscle)', re.I)
for c in ('past', 'originals'):
    for i, s in src[c].items():
        if i in seen_src or held(i) or not s.get('image') or s.get('hidden') or not s['questions']:
            continue
        s = dict(s, questions=[dict(q, role='id' if n == 0 and q['type'] == 'short' and IDT.match(q['text']) else 'fu') for n, q in enumerate(s['questions'])])
        M.append(station(s, 'HM-' + i, MOVE.get(i, s['system']), [s['set']], 'past' if c == 'past' else 'original', 'm'))

# ---- stations without a photo
def written(coll, i, s, div, origin):
    s = dict(s, questions=[dict(q, role='fu') for q in s['questions']])
    s['name'] = re.sub(r'\s*\((theory only|guided concept / atlas practice)\)', '', s.get('name') or s['title'])
    return station(s, ('HG-' if div == 'g' else 'HM-') + i, s['system'], [s['set']], origin, div)


WG = [written('theory', s['id'], s, 'g', 'original') for s in SRC('theory')['stations'] if not s.get('hidden') and not held(s['id'])]
WM = [written(c, i, s, 'm', 'past' if c == 'past' and s['set'] != 'defs' else 'original') for c in ('past', 'originals') for i, s in src[c].items()
      if not s.get('image') and not s.get('hidden') and not held(i) and s['questions']]
topics_of = lambda c: [{'id': x['id'], 'title': x['title']} for x in SRC(c)['systems']]

SETS = {'g': [dict(id=x['id'], title=x['title']) for x in SRC('gross')['sets'] + SRC('grossorig')['sets'] + SRC('mock')['sets'] if x['id'] != 'mock-all'],
        'm': [dict(id=x['id'], title=x['title']) for x in SRC('past')['sets'] ] + [{'id': 'orig', 'title': 'DOMiNANCE Originals'}]}
os.makedirs(os.path.join(R, 'data/practicals'), exist_ok=True)
problems = []
past_sys = topics_of('past')
for div, name, pool, topics in (('g', 'gross', G, G_T), ('m', 'micro', M, M_T), ('g', 'gross-written', WG, topics_of('theory')), ('m', 'micro-written', WM, past_sys + [t for t in topics_of('originals') if t['id'] not in {x['id'] for x in past_sys}])):
    at = {t['id']: n for n, t in enumerate(topics)}
    pool.sort(key=lambda s: at[s['t']])
    for s in pool:
        ids = [norm(unparen(q.get('a', ''))) for q in s['q'] if q['r'] == 'i']
        for q in s['q']:
            if re.search(r'\b(' + COLOURS + r')\b[- ]pin', q['x'], re.I):
                problems.append(('colour', s['id'], q['x']))
            if q['r'] == 'f':  # a follow-up must not give away what is asked elsewhere at the station
                for a in ids:
                    if a and re.search(r'\b' + re.escape(a) + r'\b', norm(q['x'])):
                        problems.append(('names target', s['id'], q['k'], a, q['x']))
        if s.get('img') and not os.path.exists(os.path.join(R, s['img']['src'])):
            problems.append(('no photo', s['id']))
        if s['f'] in HELD:
            sys.exit('Held station in the build')
    used = {x for s in pool for x in s['sets']}
    d = {'v': 1, 'topics': [t for t in topics if any(s['t'] == t['id'] for s in pool)], 'sets': [x for x in SETS[div] if x['id'] in used], 'stations': pool}
    text = json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n'
    p = os.path.join(R, 'data/practicals', name + '.json')
    if '--check' in sys.argv:
        if open(p, encoding='utf-8').read() != text:
            sys.exit(name + '.json is out of date')
    else:
        open(p, 'w', encoding='utf-8').write(text)
    print(name, len(pool), 'stations,', Counter(q['t'] + q['r'] for s in pool for q in s['q']), Counter(len(s.get('pins', [])) for s in pool), len(text) // 1024, 'KB')
    print(' ', Counter(s['t'] for s in pool))
for w in set(WORDS) - USED:
    print('CHECK | wording rule not used |', w)
for x in problems:
    print('CHECK', *x, sep=' | ')
