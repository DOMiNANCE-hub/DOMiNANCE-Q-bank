#!/usr/bin/env python3
"""Build the permanent HB2 first-semester Anatomy Steeplechase pools.

  data/steeplechase/hb2g.json   Gross anatomy stations
  data/steeplechase/hb2m.json   Microanatomy stations
  docs/hb2-steeplechase/*       inventory, syllabus coverage, past-question analysis and review list

Nothing is written into the source collections. Every station keeps a 'from' (its source station, so faculty holds
in sc.js still apply) and a 'ref' (source collection and question keys) for verification.

Gross: the identification stations come from editor/sc-mock.py run over the whole HB2 first-semester pool
(SC_MOCK_SCOPE=hb2: the mock's systems plus the abdomen, oral cavity, breast and pelvis), so every pin, name,
side rule, half mark and option list checked for the mock is kept. Follow-ups come from the source station
(the questions asked about the same structure) or, when the source has none, from editor/hb2_followups.py.
Micro: photomicrograph stations from past.json and originals.json in the HB2 first-semester systems.

Each question has role 'id' (identify the pinned, labelled or whole specimen) or 'fu' (follow-up); identification
questions carry 'sid', a stable structure id for progress and spaced repetition. The app derives the
identification-only pools from these files at load time.

Run: python3 editor/sc-hb2.py"""
import contextlib, csv, io, json, os, re, runpy, sys
from collections import Counter, defaultdict

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hb2_followups import LIB  # noqa: E402

DATA = lambda c: os.path.join(R, 'data/steeplechase', c + '.json')
DOCS = os.path.join(R, 'docs/hb2-steeplechase')
load = lambda c: json.load(open(DATA(c), encoding='utf-8'))
slug = lambda t: re.sub(r'[^a-z0-9]+', '-', re.sub(r'\([^)]*\)', '', str(t).lower())).strip('-')
REVIEW = []  # (severity, division, station, part, issue, detail)


def review(sev, div, sid, part, issue, detail=''):
    REVIEW.append((sev, div, sid, part, issue, detail))


# ------------------------------------------------------------------ gross
os.environ['SC_MOCK_SCOPE'] = 'hb2'
with contextlib.redirect_stdout(io.StringIO()):
    M = runpy.run_path(os.path.join(R, 'editor/sc-mock.py'))
ID_STATIONS, is_id, PART, HOLDS = M['order'], M['is_id'], M['PART'], M['HOLDS']
SRC = {c: {s['id']: s for s in load(c)['stations']} for c in ['gross', 'grossorig', 'mastery']}

# Topics follow the HB2 first-semester syllabus (SMS 251, Gross Anatomy II) and the practical outlines.
G_TOPICS = [
    ("heart", "Heart: chambers, valves and surfaces", "🫀", ["cvs-inside", "cvs-outside"]),
    ("mediastinum", "Mediastinum and great vessels", "🩸", ["cvs-vessels"]),
    ("upper-airway", "Nose, pharynx and larynx", "👃", ["resp-nose", "resp-larynx"]),
    ("lungs", "Trachea, bronchi, lungs and pleura", "🫁", ["resp-trachea", "resp-lungs"]),
    ("chest-wall", "Chest wall and diaphragm", "🛡️", ["resp-wall"]),
    ("neck", "Neck: infrahyoid region", "🧣", ["sys:neck"]),
    ("oral", "Mouth and tongue", "👅", ["abd-oral"]),
    ("abdo-wall", "Abdominal walls and great vessels", "🧱", ["abd-wall"]),
    ("gut", "Stomach, intestines and peritoneum", "🍽️", ["abd-gut"]),
    ("liver", "Liver, biliary tree, pancreas and spleen", "🟤", ["abd-liver"]),
    ("pelvis", "Breast, urinary bladder and pelvis", "🧬", ["sys:repro"]),
    ("bones", "Bones (osteology review)", "🦴", ["bones-skull", "bones-spine", "bones-ul", "bones-ll"]),
]
TOPIC_OF = {}
for tid, _, _, regs in G_TOPICS:
    for r in regs:
        TOPIC_OF[r] = tid

# library follow-ups by structure name
FU_LIB = {}
for e in LIB:
    for k in e['keys']:
        FU_LIB[k] = e
SIDE = re.compile(r'^(right|left)\s+', re.I)


def lib_key(answer):
    a = SIDE.sub('', answer.strip()).lower()
    for k in (a, re.sub(r'\s*\([^)]*\)', '', a).strip(), re.sub(r'\bthe (right|left) ', 'the ', a)):
        if k in FU_LIB:
            return k
    return None


def cue(q):
    """How a follow-up names the structure it is about: 'Blue pin', 'Structure labelled iv'."""
    m = re.search(r'at the (\w+) pin', q['text'])
    if m:
        return m.group(1).capitalize() + ' pin'
    m = re.search(r'(labelled|numbered|marked) [‘"]?([A-Za-z0-9]+)', q['text'])
    if m:
        return 'Structure ' + m.group(1) + ' ' + m.group(2)
    m = re.search(r'outlined in (\w+)', q['text'])
    if m:
        return 'Area outlined in ' + m.group(1)
    m = re.search(r'tagged (\w+)', q['text'])
    if m:
        return 'Structure tagged ' + m.group(1)
    return 'About part ' + str(q['k'])  # never the structure's name: that would give the identification away


def part_held(sid, k):
    return re.sub(r'^(p\d+)[a-z]$', r'\1', str(k)) in set(PART.get(sid, []))


def fu_from_lib(q, n):
    key = lib_key(q['answer'])
    if not key:
        return None
    e = FU_LIB[key]
    c = cue(q)
    f = {'k': 'f' + str(n), 'role': 'fu', 'type': e['type'], 'text': (c + ': ' if c else '') + e['q'], 'explain': e['explain'], 'marks': e.get('need', 1),
         'lib': key, 'srcref': e['ref']}
    if e['type'] == 'short':
        f['answer'], f['accept'] = e['answer'], e['accept']
    else:
        f['points'], f['need'], f['answer'] = e['points'], e['need'], '; '.join(e['points'])
    if q.get('pins'):
        f['pins'] = q['pins']
    return f


gross, structures = [], Counter()
for m in ID_STATIONS:
    st = {k: v for k, v in m.items() if k not in ('set', 'prac', 'mset', 'order', 'tag', 'src', 'title')}
    st['id'] = 'HG-' + m['id']
    st['from'] = m['from']
    st['origin'] = 'past' if m['src'] == 'gross' else 'original'
    st['tag'] = 'Past station' if m['src'] == 'gross' else 'DOMiNANCE Original'
    st['topic'] = TOPIC_OF.get(m.get('region')) or TOPIC_OF.get('sys:' + m['system'])
    st['title'] = 'Station'
    if not st['topic']:
        review('high', 'gross', st['id'], '', 'No HB2 topic', m.get('region') or m['system'])
        continue
    ref = {'coll': m['src'], 'station': m['from'], 'ids': []}
    qs, n = [], 0
    src = SRC.get(m['src'], {}).get(m['from'])
    src_ids = [q['k'] for q in src['questions'] if is_id(q, src['id'])] if src else []
    for q in m['questions']:
        nq = dict(q)
        nq['role'] = 'id'
        nq['sid'] = slug(SIDE.sub('', q['answer']))
        structures[nq['sid']] += 1
        qs.append(nq)
        follow = []
        if m['src'] == 'mastery':  # p3 -> p3a, p3b
            sk = next((x['k'] for x in src['questions'] if re.match(r'p\d+$', x['k']) and x['answer'] == q['answer']), None)
            ref['ids'].append(sk)
            if sk:
                follow = [dict(x) for x in src['questions'] if re.match(re.escape(sk) + r'[a-z]$', x['k']) and not part_held(src['id'], x['k'])]
                for f in follow:  # the source part had its own red pin: point at this station's coloured pin instead
                    c = cue(q)
                    f['text'] = (c + ': ' if c else '') + f['text']
                    if q.get('pins'):
                        f['pins'] = q['pins']
        elif src:
            ref['ids'].append(q['k'])
            # source follow-ups that come after this identification and before the next one
            ks = [x['k'] for x in src['questions']]
            if q['k'] in ks:
                i = ks.index(q['k'])
                nxt = [j for j in range(i + 1, len(ks)) if ks[j] in src_ids]
                end = nxt[0] if nxt else len(ks)
                mine = [x['k'] for x in m['questions']]
                follow = [dict(x) for x in src['questions'][i + 1:end] if x['k'] not in mine and not is_id(x, src['id']) and not part_held(src['id'], x['k'])]
        if not follow:
            f = fu_from_lib(q, n + 1)
            if f:
                follow = [f]
        for f in follow:
            n += 1
            f['k'] = 'f' + str(n) if f.get('lib') else f['k']
            f['role'] = 'fu'
            f.setdefault('about', nq['sid'])
            qs.append(f)
    # source follow-ups before the first identification (rare): keep them after it
    if src and m['src'] != 'mastery':
        ks = [x['k'] for x in src['questions']]
        first = min([ks.index(x['k']) for x in m['questions'] if x['k'] in ks] or [0])
        if src_ids and ks.index(src_ids[0]) == first and first > 0:
            for x in src['questions'][:first]:
                if not is_id(x, src['id']) and not part_held(src['id'], x['k']) and x['k'] not in [y['k'] for y in qs]:
                    y = dict(x); y['role'] = 'fu'; qs.append(y)
    # one key per part
    seen = Counter()
    for q in qs:
        seen[q['k']] += 1
        if seen[q['k']] > 1:
            q['k'] = q['k'] + '-' + str(seen[q['k']])
    st['questions'] = qs
    st['ref'] = ref
    st['nfu'] = sum(1 for q in qs if q['role'] == 'fu')
    gross.append(st)

# ------------------------------------------------------------------ micro
M_TOPICS = [
    ("cvs", "Heart and blood vessels", "🫀", ["cvs"]),
    ("lymph", "Lymphoid organs", "🛡️", ["lymph"]),
    ("resp", "Respiratory system", "🫁", ["resp"]),
    ("oral", "Oral cavity and salivary glands", "👅", ["oral"]),
    ("gi", "Oesophagus, stomach and intestines", "🍽️", ["gi"]),
    ("liver", "Liver, gallbladder and pancreas", "🟤", ["liver"]),
    ("urinary", "Urinary system", "💧", ["urinary"]),
    ("male", "Male reproductive system", "♂️", ["male"]),
    ("female", "Female reproductive system", "♀️", ["female"]),
]
M_SYS = {s: t[0] for t in M_TOPICS for s in t[3]}

# canonical organ names: (name, family, pattern on the station name or answer, accepted alternatives)
CANON = [
    ("Gastro-oesophageal junction", "gi", r"gastro-?\s?oesophageal|oesophagogastric", ["oesophagogastric junction", "gastroesophageal junction", "cardia"]),
    ("Anorectal junction", "gi", r"anorectal", ["recto-anal junction", "anal canal"]),
    ("Oesophagus", "gi", r"^oesophagus|^esophagus", ["esophagus"]),
    ("Stomach (pyloric region)", "stomach", r"pyloric|pylorus", ["pylorus", "pyloric stomach", "stomach"]),
    ("Stomach (fundus/body)", "stomach", r"fundic|fundus|oxyntic|^stomach", ["stomach", "fundus of stomach", "body of stomach", "fundic stomach"]),
    ("Duodenum", "gi", r"^duoden", ["small intestine (duodenum)"]),
    ("Jejunum", "gi", r"^jejunum$", ["small intestine (jejunum)"]),
    ("Ileum", "gi", r"^ileum", ["small intestine (ileum)"]),
    ("Vermiform appendix", "gi", r"appendix", ["appendix"]),
    ("Colon", "gi", r"^colon$|^colon \(|large intestine wall|^large intestine$", ["large intestine"]),
    ("Liver", "gland", r"^liver$|^liver:|^liver \(", ["hepar"]),
    ("Gallbladder", "gland", r"^gall ?bladder", ["gall bladder"]),
    ("Pancreas", "gland", r"^pancreas", ["exocrine pancreas"]),
    ("Parotid gland", "gland", r"^parotid", ["parotid", "parotid salivary gland"]),
    ("Submandibular gland", "gland", r"^submandibular", ["submandibular", "submandibular salivary gland"]),
    ("Sublingual gland", "gland", r"^sublingual", ["sublingual", "sublingual salivary gland"]),
    ("Lip", "oral", r"^lip|cutaneous aspect of lip", ["lips"]),
    ("Tongue", "oral", r"^tongue", []),
    ("Tooth", "oral", r"^tooth", ["teeth", "developing tooth"]),
    ("Elastic artery", "vessel", r"^elastic artery", ["aorta", "conducting artery", "large artery"]),
    ("Muscular artery", "vessel", r"^muscular artery$|^muscular artery wall|^muscular artery,", ["medium-sized artery", "distributing artery", "medium sized artery"]),
    ("Capillary", "vessel", r"^capillary", ["capillaries"]),
    ("Lymph node", "lymph", r"^lymph node$", ["lymph gland"]),
    ("Spleen", "lymph", r"^spleen", []),
    ("Thymus", "lymph", r"^thymus", ["thymus gland"]),
    ("Trachea", "resp", r"^trachea$", []),
    ("Epiglottis", "resp-upper", r"^epiglottis", []),
    ("Larynx", "resp-upper", r"^larynx", []),
    ("Intrapulmonary bronchus", "airway", r"^intrapulmonary bronchus$", ["bronchus", "secondary bronchus"]),
    ("Terminal bronchiole", "airway", r"^terminal bronchiole$", ["bronchiole"]),
    ("Lung (respiratory portion)", "airway", r"^respiratory portion of lung$|^lung parenchyma|^alveolar wall$", ["lung", "alveoli", "respiratory portion"]),
    ("Kidney", "urinary", r"^kidney|^renal cortex", ["renal cortex", "kidney cortex"]),
    ("Ureter", "urinary", r"^ureter", []),
    ("Urinary bladder", "urinary", r"^urinary bladder", ["bladder"]),
    ("Testis", "male", r"^testis|seminiferous tubule", ["testes", "testicle"]),
    ("Epididymis", "male", r"^epididym|^ductus epididymidis$|^epididymal duct", ["ductus epididymidis", "duct of the epididymis"]),
    ("Ductus deferens", "male", r"^ductus deferens$|^vas deferens", ["vas deferens"]),
    ("Prostate gland", "male", r"^prostate", ["prostate"]),
    ("Seminal vesicle", "male", r"^seminal vesicle", ["seminal gland"]),
    ("Penis", "male", r"penis|corpus spongiosum", []),
    ("Ovary", "female", r"^ovar", []),
    ("Uterine tube", "female", r"uterine tube", ["fallopian tube", "oviduct"]),
    ("Uterus", "female", r"^uterine wall|^uterus", ["endometrium", "myometrium"]),
    ("Vagina", "female", r"^vagina", []),
]
FAMILIES = {
    "gi": ["Oesophagus", "Gastro-oesophageal junction", "Stomach (fundus/body)", "Duodenum", "Jejunum", "Ileum", "Colon", "Vermiform appendix", "Anorectal junction"],
    "stomach": ["Oesophagus", "Duodenum", "Gastro-oesophageal junction", "Colon"],
    "gland": ["Liver", "Pancreas", "Parotid gland", "Submandibular gland", "Sublingual gland", "Gallbladder"],
    "oral": ["Lip", "Tongue", "Tooth"],
    "vessel": ["Elastic artery", "Muscular artery", "Capillary"],
    "lymph": ["Lymph node", "Spleen", "Thymus"],
    "resp": ["Trachea", "Oesophagus", "Intrapulmonary bronchus"],
    "resp-upper": ["Trachea", "Tongue"],
    "airway": ["Trachea"],
    "urinary": ["Kidney", "Ureter", "Urinary bladder"],
    "male": ["Testis", "Epididymis", "Ductus deferens", "Prostate gland", "Seminal vesicle", "Penis"],
    "female": ["Ovary", "Uterine tube", "Uterus", "Vagina"],
}
# look-alikes from other systems that students mix up (the commonly confused tissues)
LOOKALIKE = {
    "Oesophagus": ["Vagina"], "Vagina": ["Oesophagus"], "Ureter": ["Ductus deferens"], "Ductus deferens": ["Ureter", "Uterine tube"],
    "Gallbladder": ["Seminal vesicle"], "Seminal vesicle": ["Gallbladder"], "Parotid gland": ["Pancreas"], "Pancreas": ["Parotid gland"],
    "Thymus": ["Lymph node"], "Lymph node": ["Thymus", "Spleen"], "Spleen": ["Lymph node"], "Colon": ["Vermiform appendix"],
    "Vermiform appendix": ["Colon"], "Testis": ["Ovary"], "Ovary": ["Testis"], "Trachea": ["Oesophagus"], "Uterine tube": ["Seminal vesicle"],
    "Lip": ["Tongue"], "Tongue": ["Lip"], "Urinary bladder": ["Ureter", "Oesophagus"], "Prostate gland": ["Seminal vesicle"],
    "Stomach (fundus/body)": ["Stomach (pyloric region)"], "Stomach (pyloric region)": ["Stomach (fundus/body)", "Duodenum"],
    "Duodenum": ["Stomach (pyloric region)", "Jejunum"], "Jejunum": ["Ileum", "Duodenum"], "Ileum": ["Jejunum"],
}
CANON_BY = {c[0]: c for c in CANON}


def canon(text):
    t = str(text or '').strip().lower()
    if not t or re.search(r'versus|·|schematic|drawing|not established|favoured|and |, |;', t):
        t2 = re.split(r'\s*\(|,', t)[0].strip()
        if re.search(r'versus|·|schematic|drawing|not established|favoured|;| and ', t2) or not t2:
            return None
        t = t2
    for c in CANON:
        if re.search(c[2], t):
            return c
    return None


def options(name):
    """Five choices: the organ, its look-alikes from other systems, then organs of the same family."""
    out = [name]
    for x in LOOKALIKE.get(name, []) + FAMILIES[CANON_BY[name][1]]:
        if x != name and x not in out:
            out.append(x)
        if len(out) >= 5:
            break
    return out if len(out) >= 4 else None


ID_TEXT = re.compile(r"^\s*\[?Identify (the|this) (organ|organ/gland|specimen|structure|segment|part of the organ)( or tissue)?( shown| in this)?|^\s*\[?Identify this (organ|specimen)", re.I)
micro = []
for coll in ['past', 'originals']:
    for s in load(coll)['stations']:
        if s['system'] not in M_SYS:
            continue
        sid = 'HM-' + s['id']
        if s.get('hidden'):
            continue
        if not s.get('image'):
            review('info', 'micro', sid, '', 'No photomicrograph: left out (cannot be identified)', s.get('name') or s['questions'][0]['text'][:80] if s['questions'] else '')
            continue
        if not s['questions']:
            review('medium', 'micro', sid, '', 'Station has no questions', '')
            continue
        st = {k: v for k, v in s.items() if k not in ('set', 'order', 'questions', 'mcq', 'hidden')}
        st['id'], st['from'], st['origin'] = sid, s['id'], 'past' if coll == 'past' else 'original'
        st['tag'] = 'Past station' if coll == 'past' else 'DOMiNANCE Original'
        st['topic'] = M_SYS[s['system']]
        st['title'] = 'Station'
        if s.get('mcq'):
            st['mcq'] = s['mcq']
        qs = []
        organ = canon(s.get('name'))
        for q in s['questions']:
            nq = dict(q)
            whole = ID_TEXT.match(q['text']) and q.get('type') == 'short' and q.get('answer')
            labelled = re.match(r'^\s*\[?Identify the (structure|part|cells?)s? (labell?ed|indicated|marked)', q['text'], re.I) and q.get('type') == 'short' and q.get('answer') and len(q['answer']) < 60
            if whole or labelled:
                nq['role'] = 'id'
                c = canon(q['answer']) if whole else None
                nq['sid'] = slug(c[0] if c else q['answer'])
                if whole and c:
                    if organ and organ[0] != c[0]:
                        review('medium', 'micro', sid, q['k'], 'Station name and identification answer disagree', '%s | %s' % (s.get('name'), q['answer']))
                    o = options(c[0])
                    if o and slug(q['answer']) == slug(c[0]):
                        nq['opts'] = o
                    elif o:
                        nq['opts'] = [q['answer']] + [x for x in o[1:] if slug(x) != slug(q['answer'])][:4]
                if whole and not c:
                    review('low', 'micro', sid, q['k'], 'Identification answer not in the organ list (no choices offered)', q['answer'])
            else:
                nq['role'] = 'fu'
            qs.append(nq)
        if not any(q['role'] == 'id' for q in qs) and organ:
            # the station never asks for the organ outright, but its name is the organ: ask it first
            o = options(organ[0])
            qs.insert(0, {'k': 'id', 'role': 'id', 'type': 'short', 'text': 'Identify the organ or tissue shown.', 'answer': organ[0],
                          'accept': sorted(set([organ[0].lower(), re.sub(r'\s*\(.*\)', '', organ[0]).lower()] + organ[3])), 'marks': 1, 'sid': slug(organ[0]),
                          'explain': 'This is the ' + organ[0].lower() + '. The questions that follow ask for the features that identify it.', 'derived': True,
                          **({'opts': o} if o else {})})
            review('check', 'micro', sid, 'id', 'Identification derived from the station name: confirm the organ', '%s -> %s' % (s.get('name'), organ[0]))
        elif not any(q['role'] == 'id' for q in qs):
            review('low', 'micro', sid, '', 'No identification question and no single-organ name: follow-up mode only', s.get('name') or '')
        # system check: the organ should belong to the station's system
        if organ:
            exp = {'gi': 'gi', 'stomach': 'gi', 'gland': None, 'oral': 'oral', 'vessel': 'cvs', 'lymph': 'lymph', 'resp': 'resp', 'resp-upper': 'resp',
                   'airway': 'resp', 'urinary': 'urinary', 'male': 'male', 'female': 'female'}[organ[1]]
            if organ[0] in ('Liver', 'Gallbladder', 'Pancreas'):
                exp = 'liver'
            if organ[0] in ('Parotid gland', 'Submandibular gland', 'Sublingual gland'):
                exp = 'oral'
            if exp and exp != s['system']:
                review('medium', 'micro', sid, '', 'Station filed under the wrong system: moved', '%s filed under %s, moved to %s' % (organ[0], s['system'], exp))
                st['topic'] = M_SYS[exp]
        for q in qs:
            if q['role'] == 'id':
                structures[q['sid']] += 1
        st['questions'] = qs
        st['ref'] = {'coll': coll, 'station': s['id']}
        st['nfu'] = sum(1 for q in qs if q['role'] == 'fu')
        micro.append(st)

# ------------------------------------------------------------------ checks over both pools
for div, pool in (('gross', gross), ('micro', micro)):
    seen_img = defaultdict(list)
    for st in pool:
        img = (st.get('image') or {}).get('src')
        if img and not os.path.exists(os.path.join(R, img)):
            review('high', div, st['id'], '', 'Image file missing', img)
        seen_img[(img, tuple(sorted(q.get('sid', '') for q in st['questions'] if q['role'] == 'id')))].append(st['id'])
        for q in st['questions']:
            for p in q.get('pins') or []:
                if not (0 <= p['x'] <= 1 and 0 <= p['y'] <= 1):
                    review('high', div, st['id'], q['k'], 'Pin outside the photo', str(p))
            if q.get('type') == 'short' and not str(q.get('answer') or '').strip():
                review('high', div, st['id'], q['k'], 'No answer key', q['text'][:80])
            if not str(q.get('explain') or '').strip():
                review('low', div, st['id'], q['k'], 'No explanation', q['text'][:80])
            if q.get('type') == 'points' and q.get('need', 1) > len(q.get('points') or []):
                review('high', div, st['id'], q['k'], 'Asks for more points than the key lists', q['text'][:80])
    for k, ids in seen_img.items():
        if len(ids) > 1 and k[1]:
            review('low', div, ','.join(ids), '', 'Duplicate stations (same photo and same structures)', k[0] or '')

# stable order: by topic, then source order
gt = [t[0] for t in G_TOPICS]
gross.sort(key=lambda s: (gt.index(s['topic']), s['id']))
mt = [t[0] for t in M_TOPICS]
micro.sort(key=lambda s: (mt.index(s['topic']), s['id']))
for pool in (gross, micro):
    for i, s in enumerate(pool, 1):
        s['order'] = i

NOTE = ("HB2 first-semester Anatomy Steeplechase ({}), built by editor/sc-hb2.py from {}. Do not edit by hand: edit the sources and rebuild. "
        "role id = identification, fu = follow-up; sid = stable structure id; from/ref = source for verification.")
for name, pool, topics, src in (('hb2g', gross, G_TOPICS, 'gross.json, grossorig.json, mastery.json, the lab photo set (via editor/sc-mock.py) and editor/hb2_followups.py'),
                                ('hb2m', micro, M_TOPICS, 'past.json and originals.json')):
    out = {'note': NOTE.format('gross anatomy' if name == 'hb2g' else 'microanatomy', src),
           'systems': [{'id': t[0], 'title': t[1], 'emo': t[2]} for t in topics], 'sets': [], 'stations': pool}
    with open(DATA(name), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')

# ------------------------------------------------------------------ reports
os.makedirs(DOCS, exist_ok=True)
with open(os.path.join(DOCS, 'review-list.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['severity', 'division', 'station', 'part', 'issue', 'detail', 'decision', 'reviewer'])
    order_ = {'high': 0, 'medium': 1, 'check': 2, 'low': 3, 'info': 4}
    for r in sorted(REVIEW, key=lambda r: (order_[r[0]], r[1], r[2])):
        w.writerow(list(r) + ['', ''])

stats = {}
for div, pool, topics in (('gross', gross, G_TOPICS), ('micro', micro, M_TOPICS)):
    rows = []
    for t in topics:
        st = [s for s in pool if s['topic'] == t[0]]
        idn = sum(1 for s in st for q in s['questions'] if q['role'] == 'id')
        fun = sum(1 for s in st for q in s['questions'] if q['role'] == 'fu')
        rows.append((t[1], len(st), sum(1 for s in st if any(q['role'] == 'id' for q in s['questions'])), sum(1 for s in st if s['nfu']), idn, fun,
                     sum(1 for s in st if s['origin'] == 'past'), len({q['sid'] for s in st for q in s['questions'] if q['role'] == 'id'})))
    stats[div] = rows
lib_used = sum(1 for s in gross for q in s['questions'] if q.get('lib'))
with open(os.path.join(DOCS, 'pool-summary.md'), 'w', encoding='utf-8') as f:
    f.write('# HB2 Steeplechase pools (generated by editor/sc-hb2.py)\n\n')
    for div in ('gross', 'micro'):
        f.write('## ' + ('Gross anatomy' if div == 'gross' else 'Microanatomy') + '\n\n| Topic | Stations | With identification | With follow-ups | Identification parts | Follow-up parts | Past stations | Distinct structures |\n|---|---:|---:|---:|---:|---:|---:|---:|\n')
        for r in stats[div]:
            f.write('| ' + ' | '.join(str(x) for x in r) + ' |\n')
        tot = [sum(r[i] for r in stats[div]) for i in range(1, 8)]
        f.write('| **Total** | ' + ' | '.join('**%d**' % x for x in tot) + ' |\n\n')
    f.write('Library follow-ups added from editor/hb2_followups.py: %d (%d entries).\n\n' % (lib_used, len(LIB)))
    f.write('Review list: %d rows (%s). See review-list.csv.\n' % (len(REVIEW), ', '.join('%s %d' % kv for kv in Counter(r[0] for r in REVIEW).most_common())))

# ------------------------------------------------------------------ syllabus coverage (SMS 251/252 Human Anatomy II, first semester)
SYLLABUS = [
    ('gross', 'Circulatory system', 'Heart: chambers, valves, surfaces, septa', r'atri|ventric|valve|cusp|papillary|chordae|septum|septal|auricle|apex of the heart|myocard|epicard|endocard|trabecul|pectinat|crista|fossa ovalis|sulcus|coronary sinus'),
    ('gross', 'Circulatory system', 'Coronary vessels', r'coronary|interventricular artery|cardiac vein|marginal|conus artery|circumflex'),
    ('gross', 'Circulatory system', 'Pericardium and sinuses', r'pericard'),
    ('gross', 'Circulatory system', 'Principal arteries (aorta and branches)', r'aort|carotid|subclavian artery|brachiocephalic trunk|coeliac|celiac|mesenteric artery|renal artery|iliac artery|thoracic artery|pulmonary (trunk|artery)'),
    ('gross', 'Circulatory system', 'Principal veins (venae cavae, brachiocephalic, azygos, portal)', r'vena cava|brachiocephalic vein|jugular|azygos|portal vein|subclavian vein|pulmonary vein|splenic vein|thyroid vein'),
    ('gross', 'Circulatory system', 'Clinical: apex beat, heart sounds, surface marking of valves', r'apex beat|auscultat|surface marking|listen'),
    ('gross', 'Lymphatic system', 'Thoracic duct and lymph ducts', r'thoracic duct|lymph duct|cisterna chyli'),
    ('gross', 'Lymphatic system', 'Lymph nodes (gross)', r'lymph node'),
    ('gross', 'Lymphatic system', 'Lymphoid organs: spleen, thymus, tonsils', r'spleen|thymus|tonsil'),
    ('gross', 'Respiratory system', 'Nose, nasal cavity and paranasal sinuses', r'nasal|concha|meatus|sinus$|frontal sinus|sphenoidal sinus|maxillary sinus|ethmoid|choana|vestibule of the nose|sphenoethmoidal'),
    ('gross', 'Respiratory system', 'Pharynx', r'pharyn|torus|tonsil|uvula|palat'),
    ('gross', 'Respiratory system', 'Larynx: cartilages, membranes, muscles, folds', r'laryn|epiglott|vocal|vestibular fold|cricoid|thyroid cartilage|arytenoid|cuneiform|corniculate|conus elasticus|thyrohyoid membrane|glott'),
    ('gross', 'Respiratory system', 'Trachea and bronchial tree', r'trache|bronch|carina'),
    ('gross', 'Respiratory system', 'Lungs: lobes, fissures, surfaces, root', r'lung|lobe|fissure|lingula|hilum|root of the lung|cardiac notch|impression|groove for'),
    ('gross', 'Respiratory system', 'Pleura and recesses', r'pleura|costodiaphragmatic|recess|pulmonary ligament'),
    ('gross', 'Respiratory system', 'Breathing mechanics: diaphragm, intercostals, thoracic wall', r'diaphragm|intercostal|crus|central tendon|sternum|manubrium|xiphoid|costal|rib\b|serratus|pectoralis|transversus thoracis|sternal angle'),
    ('gross', 'Digestive system', 'Oral cavity, tongue and salivary glands', r'tongue|genioglossus|palate|lip|parotid|submandibular|sublingual|mylohyoid|geniohyoid|oral'),
    ('gross', 'Digestive system', 'Oesophagus and stomach', r'oesophag|stomach|gastric|pylor|cardia|fundus|rugae|lesser curvature|greater curvature'),
    ('gross', 'Digestive system', 'Small and large intestine, appendix, anal canal', r'duoden|jejun|ileum|ileal|caecum|cecum|colon|appendix|rectum|anal|sigmoid|taenia|haustra|flexure|pectinate'),
    ('gross', 'Digestive system', 'Liver, gallbladder, biliary tree, pancreas', r'liver|hepat|lobe of the liver|quadrate|caudate|gallbladder|bile|cystic|pancrea|porta|ligamentum teres|ligamentum venosum'),
    ('gross', 'Digestive system', 'Peritoneum, omenta and serous membranes', r'omentum|omental|peritone|mesentery|mesocolon|falciform|epiploic|paracolic|lesser sac'),
    ('gross', 'Digestive system', 'Abdominal walls and inguinal region', r'oblique|rectus|transversus abdominis|linea|inguinal|umbilic|arcuate|psoas|quadratus lumborum|iliacus|tendinous intersection'),
    ('gross', 'Urinary system', 'Kidneys and ureters', r'kidney|renal|ureter|hilum of the kidney|suprarenal'),
    ('gross', 'Urinary system', 'Urinary bladder and urethra', r'bladder|urethra|trigone'),
    ('gross', 'Male reproductive system', 'Testis, spermatic cord, prostate, penis', r'testis|testes|scrot|spermatic|ductus deferens|vas deferens|epididym|prostat|penis|seminal|corpus cavernosum|corpus spongiosum'),
    ('gross', 'Female reproductive system', 'Ovary, uterus, uterine tubes, vagina', r'ovar|uter|fallopian|vagin|cervix|broad ligament'),
    ('gross', 'Female reproductive system', 'Mammary gland', r'mammary|breast|nipple|areola'),
    ('micro', 'Cardiovascular system', 'Heart (cardiac muscle, conducting tissue)', r'heart|cardiac|purkinje|myocard|endocard'),
    ('micro', 'Cardiovascular system', 'Arteries (elastic, muscular, arterioles)', r'arter'),
    ('micro', 'Cardiovascular system', 'Capillaries', r'capillar'),
    ('micro', 'Cardiovascular system', 'Veins and venules', r'vein|venule|venous'),
    ('micro', 'Cardiovascular system', 'Lymphatic vessels', r'lymphatic vessel|lymph vessel|lacteal'),
    ('micro', 'Lymphoid organs', 'Tonsils, Peyer\'s patches, appendix (MALT)', r'tonsil|peyer|aggregated lymph|appendix|lymphoid nodule'),
    ('micro', 'Lymphoid organs', 'Lymph node', r'lymph node'),
    ('micro', 'Lymphoid organs', 'Spleen', r'spleen|splenic'),
    ('micro', 'Lymphoid organs', 'Thymus', r'thymus|thymic|hassall'),
    ('micro', 'Respiratory system', 'Nasal cavity and olfactory mucosa', r'nasal|olfactory'),
    ('micro', 'Respiratory system', 'Larynx and epiglottis', r'laryn|epiglott|vocal'),
    ('micro', 'Respiratory system', 'Trachea and bronchi', r'trache|bronchus|bronchi\b'),
    ('micro', 'Respiratory system', 'Bronchioles and alveoli (air-blood barrier)', r'bronchiole|alveol|pneumocyte|respiratory portion|lung'),
    ('micro', 'Digestive system', 'Lip, tongue and teeth', r'\blip|tongue|papilla|taste|tooth|teeth|enamel|dentin|pulp'),
    ('micro', 'Digestive system', 'Salivary glands', r'parotid|submandibular|sublingual|salivary'),
    ('micro', 'Digestive system', 'Oesophagus and stomach', r'oesophag|stomach|gastric|fundic|pylor'),
    ('micro', 'Digestive system', 'Small intestine', r'duoden|jejun|ileum|small intestin|villus|villi|brunner|paneth'),
    ('micro', 'Digestive system', 'Large intestine, appendix, anorectal junction', r'colon|large intestin|appendix|rect|anal'),
    ('micro', 'Digestive system', 'Liver and gallbladder', r'liver|hepat|lobule|gallbladder|bile'),
    ('micro', 'Digestive system', 'Exocrine pancreas', r'pancrea|acin|islet'),
    ('micro', 'Urinary system', 'Kidney: corpuscle, tubules, JG apparatus', r'kidney|renal|glomer|nephron|tubule|macula densa|juxtaglomerular|medullary ray'),
    ('micro', 'Urinary system', 'Ureter, bladder and urethra', r'ureter|bladder|urothel|urethra'),
    ('micro', 'Male reproductive system', 'Testis and intratesticular ducts', r'testis|seminiferous|sertoli|leydig|rete|efferent'),
    ('micro', 'Male reproductive system', 'Epididymis, ductus deferens, accessory glands', r'epididym|ductus deferens|vas deferens|seminal|prostat|bulbourethral'),
    ('micro', 'Male reproductive system', 'Penis', r'penis|penile|cavernos|spongios'),
    ('micro', 'Female reproductive system', 'Ovary, follicles, corpus luteum', r'ovar|follic|corpus luteum|oocyte'),
    ('micro', 'Female reproductive system', 'Uterine tube', r'uterine tube|fallopian|oviduct|ampulla'),
    ('micro', 'Female reproductive system', 'Uterus and cervix', r'uter(us|ine wall)|endometri|myometri|cervix'),
    ('micro', 'Female reproductive system', 'Vagina', r'vagin'),
    ('micro', 'Female reproductive system', 'Mammary gland', r'mammary|breast'),
    ('micro', 'Female reproductive system', 'Placenta', r'placenta|chorionic vill|umbilical cord'),
]
cov = []
for div, sec, item, pat in SYLLABUS:
    pool = gross if div == 'gross' else micro
    rx = re.compile(pat, re.I)
    hit = [s for s in pool if rx.search(s.get('name') or '') or any(q['role'] == 'id' and rx.search(str(q.get('answer'))) for q in s['questions'])]
    idp = sum(1 for s in hit for q in s['questions'] if q['role'] == 'id' and (rx.search(str(q.get('answer'))) or rx.search(s.get('name') or '')))
    past = sum(1 for s in hit if s['origin'] == 'past')
    n = len(hit)
    cov.append((div, sec, item, n, idp, sum(s['nfu'] for s in hit), past, 'Gap' if n == 0 else 'Thin' if n < 4 else 'Covered'))
with open(os.path.join(DOCS, 'coverage-matrix.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['division', 'syllabus section (SMS 251)', 'item', 'stations', 'identification parts', 'follow-up parts', 'past stations', 'status'])
    w.writerows(cov)

# ------------------------------------------------------------------ past-question analysis
CATS = [('Identify (organ, tissue or structure)', r'^\s*\[?identif|^name (the|this)|part labelled|what is (this|the structure)'),
        ('Features / reasons for the identification', r'reason|feature|characteristic|landmark|distinguish|support'),
        ('Function or action', r'function|action|role'),
        ('Nerve supply', r'nerve|innervat|supplies it'), ('Blood supply or drainage', r'artery|arterial|blood supply|drain|vein|venous'),
        ('Attachments, insertion or origin', r'attach|insert|arise|origin'), ('Relations, level or surface marking', r'level|relation|surface marking|lies|behind|in front'),
        ('Contents, branches, openings', r'content|branch|opening|transmit|passes'), ('Clinical correlation', r'clinical|patient|inflammation|injur|damage|disease|condition|called\?'),
        ('Morphological adaptations', r'adaptation'), ('Definitions', r'^define|definition|what is a'), ('Compare two specimens', r'compare|difference|differ')]
def cat_of(t):
    return [c for c, p in CATS if re.search(p, t, re.I)] or ['Other']
past_g = [s for s in load('gross')['stations'] if not s.get('hidden')]
past_m = [s for s in load('past')['stations'] if not s.get('hidden') and s['system'] in M_SYS]
qcat = {'gross': Counter(), 'micro': Counter()}
for div, pool in (('gross', past_g), ('micro', past_m)):
    for s in pool:
        for q in s['questions']:
            for c in cat_of(q['text']):
                qcat[div][c] += 1
organs = Counter()
for s in past_m:
    c = canon(s.get('name')) or next((canon(q['answer']) for q in s['questions'] if ID_TEXT.match(q['text'])), None)
    organs[c[0] if c else '(unclear or several organs)'] += 1
gstruct = Counter()
for s in past_g:
    for q in s['questions']:
        if is_id(q, s['id']):
            gstruct[SIDE.sub('', q['answer']).split('(')[0].strip()] += 1
gsys = Counter(next((t[1] for t in G_TOPICS if t[0] == TOPIC_OF.get(st.get('region'))), None) for st in ID_STATIONS if st['src'] == 'gross')
with open(os.path.join(DOCS, 'past-analysis-data.md'), 'w', encoding='utf-8') as f:
    f.write('# Past-question data (generated by editor/sc-hb2.py)\n\nSources: gross.json (%d past gross stations with photos, Obeng practical photos and lecturers\' outlines) and past.json (%d past microanatomy stations in HB2 first-semester systems, not hidden).\n\n' % (len(past_g), len(past_m)))
    for div in ('gross', 'micro'):
        f.write('## What the %s questions ask\n\n| Kind of question | Parts |\n|---|---:|\n' % div + ''.join('| %s | %d |\n' % kv for kv in qcat[div].most_common()) + '\n')
    f.write('## Organs set at past microanatomy stations\n\n| Organ | Stations |\n|---|---:|\n' + ''.join('| %s | %d |\n' % kv for kv in organs.most_common()) + '\n')
    f.write('## Structures identified at past gross stations (top 40)\n\n| Structure | Times |\n|---|---:|\n' + ''.join('| %s | %d |\n' % kv for kv in gstruct.most_common(40)) + '\n')
print('gross', len(gross), 'stations,', sum(len(s['questions']) for s in gross), 'parts | micro', len(micro), 'stations,', sum(len(s['questions']) for s in micro), 'parts | review', len(REVIEW), Counter(r[0] for r in REVIEW))
