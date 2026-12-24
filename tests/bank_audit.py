"""Read-only structural audit. Run from the repository root with Pillow."""
from pathlib import Path
import ast
import json
import csv
from collections import Counter
from PIL import Image

def load(path):
    return json.loads(Path(path).read_text(encoding='utf8'))

def resources(obj):
    if isinstance(obj, list):
        for item in obj:
            yield from resources(item)
    if isinstance(obj, dict):
        for key,value in obj.items():
            if key in ('past','curated') and isinstance(value,list):
                yield from value
            else:
                yield from resources(value)

bank = sorted(set(resources(load('data/catalog.json'))))
counts = Counter()
for file in bank:
    data = load(file)
    questions = data.get('questions',[]) + [q for s in data.get('sets',[]) for q in s['questions']]
    assert len({q['id'] for q in questions}) == len(questions), file
    for q in questions:
        if q.get('type')=='typed':
            assert q['stem'].strip() and q['parts'], (file,q['id'])
            for p in q['parts']:
                assert p['kind'] in ('number','text','expr','strict') and p['answer'].strip(), (file,q['id'])
                assert p['kind']!='number' or (float(p['answer']) is not None and p['dp']>=0), (file,q['id'])
                assert p['kind']!='expr' or p['vars'], (file,q['id'])
            counts['typed']+=1
            continue
        labels = [o.get('label',chr(65+i)) if isinstance(o,dict) else chr(65+i) for i,o in enumerate(q['options'])]
        assert len(set(labels))==len(labels)>1 and q['stem'].strip(), (file,q['id'])
        if q.get('type')=='true-false':
            assert all(q['answerByOption'].get(k) in ('T','F') for k in labels), (file,q['id'])
            counts['true/false']+=1
        else:
            assert q.get('correctAnswer',q.get('answer')) in labels, (file,q['id'])
            counts['single best']+=1
print(len(bank),'catalog question files',counts)
records = list(csv.DictReader(open('editor/sc-source/master_identifications_v4.csv',encoding='utf8')))
pending = {r['folder']+'/'+r['file'] for r in records if r['final_verification_status'].startswith(('Unresolved','Needs adjudication'))}
print(len(pending),'reference rows awaiting adjudication or identification')
all_images, primary, tips = set(), set(), set()
spec = next(ast.literal_eval(n.value) for n in ast.parse(Path('editor/tools/model-pins.py').read_text()).body
            if isinstance(n,ast.Assign) and getattr(n.targets[0],'id','')=='SPEC')
for coll in ['past','originals','gross','grossorig','mastery','theory']:
    stations = load('data/steeplechase/'+coll+'.json')['stations']
    print(coll,len(stations),'stations',sum(len(s['questions']) for s in stations),'parts',
          sum(bool(s.get('hidden')) for s in stations),'hidden')
    for s in stations:
        im = s.get('image')
        if not im:
            continue
        primary.add(im['src'])
        if not s.get('hidden') and im.get('key','').startswith('orig/'):
            assert im['key'][5:] not in pending,s['id']
        for name in ['src','src2x']:
            if not im.get(name):
                continue
            with Image.open(im[name]) as photo:
                photo.load()
                w,h=photo.size
                assert abs(w/h/(im['w']/im['h'])-1)<.005,im[name]
                if name=='src':
                    assert (w,h)==(im['w'],im['h']), im[name]
            all_images.add(im[name])
        for row in [s]+s['questions']:
            for pin in row.get('pins',[]):
                tips.add((im['src'],pin['x'],pin['y']))
        if s['id'] in spec:
            for q in s['questions']:
                c,x,y,text=spec[s['id']][2][q['k']]
                assert text==q['text'],(s['id'],q['k'])
                if c:
                    assert q['pins']==[dict(x=x,y=y,c=c)],(s['id'],q['k'])
print(len(primary),'primary images',len(all_images),'files with variants',len(tips),'distinct photo/coordinate combinations')

# Past questions keep the examiners' wording. These four were rewritten during the 7 Dec report review and restored on 13 Dec.
sem1 = {q['id']: q for s in load('data/biochem/sem1-past.json')['sets'] for q in s['questions']}
assert sem1['bio-057']['stem'].startswith('The following anti-oxidants remove free radicals by directly reacting with them catalytically:')
assert [o['text'] for o in sem1['bio-057']['options']][0] == 'I only'
assert sem1['bio-908']['stem'].startswith('Acetyl CoAs are covalently linked to acyl carrier proteins during synthesis')
assert sem1['bio-393']['stem'].startswith('Inhibition of HMG-CoA reductase may not be the most desirable method')
assert sem1['bio-092']['stem'].startswith('The following groups of amino acids are purely glycogenic:')
app = Path('app.js').read_text(encoding='utf8')
for qid in ('bio-025', 'bio-057', 'bio-908', 'ana-ms15-39', 'ana-ms15-56', 'ana-osa-98', 'ana-gpq-169', 'ana-mic-sa-j-39', 'bio-215', 'bio-259', 'bio-029', 'bio-913', 'bio-440', 'bio-365', 'bio-428', 'bio-327', 'bio-408', 'bio-420', 'phy-renal-344', 'phy-senses-496'):
    assert f"'{qid}'" in app.split('const facultyHolds')[1].split(';')[0], qid
print('past-question wording checks passed')

# HB1 set-01-B-004 option B must keep the examiners' wording (rewritten on 7 Dec, restored 13 Dec).
_hb1 = json.loads((Path(__file__).resolve().parent.parent / 'data' / 'past-questions.json').read_text(encoding='utf-8'))
_q = next(q for s in _hb1['sets'] for q in s['questions'] if q['id'] == 'set-01-B-004')
assert _q['options'][1]['text'] == 'is the volume of blood the heart pumps to either the pulmonary circulation or the peripheral circulation', 'set-01-B-004 option B reworded'
print('HB1 wording check passed')

# Curated micro items aligned with standard texts on 13 Dec: no competing correct option.
_mc = {q['id']: q for q in load('data/anatomy/micro-curated.json')['questions']}
assert _mc['dq-m-mo4']['answerByOption']['D'] == 'F'
_m12 = _mc['dq-m-moh12']
assert next(o['text'] for o in _m12['options'] if o['label'] == _m12['correctAnswer']) == 'attached gingiva', 'moh12 must not key alveolar mucosa (contradicts mo4)'
assert "Bowman's glands" not in [o['text'] for o in _mc['dq-m-mrh11']['options']], 'mrh11 has two defensible answers if Bowman glands is offered'
print('micro curated consistency checks passed')

# Embryo curated items fixed on 13 Dec so that only one option is defensible.
_ec = {q['id']: q for q in load('data/anatomy/embryo-curated.json')['questions']}
_txt = lambda q, l: next(o['text'] for o in q['options'] if o['label'] == l)
assert _txt(_ec['dq-embryo-genital-029'], 'C') == 'the processus closes first on the right'
assert _txt(_ec['dq-embryo-g-075'], 'E') != 'attachment of the embryo to the oviduct'
assert 'not fully differentiated' in _ec['dq-embryo-genital-022']['stem']
assert 'sufficient for a premature baby' in _ec['dq-embryo-resp-010']['stem']
assert _ec['dq-embryo-gi-005']['stem'].startswith('Isolated oesophageal stenosis')
print('embryo curated consistency checks passed')

# Physiology curated items corrected on 13 Dec 2026 (keys unchanged, wording aligned with standard texts).
def _phys(f):
    return {q['id']: q for q in load(f)['questions']}
_r = _phys('data/physiology/resp-curated.json')['dq-phys-resp-045']
assert '20 times' in _r['stem'] and '20%' not in _r['stem'], 'resp-045: CO2 diffuses ~20 times faster, not 20%'
assert "Cannon 'a' waves" in _phys('data/physiology/cvs-curated.json')['dq-phys-cvs-040']['stem'], 'cvs-040: heart block gives cannon a waves'
assert 'before respiratory compensation' in _phys('data/physiology/renal-curated.json')['dq-phys-renal-068']['stem'], 'renal-068: normal PaCO2 only before compensation'
_c = _phys('data/physiology/cns-curated.json')['dq-phys-cns-071']
assert next(o['text'] for o in _c['options'] if o['label'] == _c['correctAnswer']) == 'glutamate', 'cns-071: corticostriatal input is glutamatergic'
print('physiology curated checks passed')

# Biochemistry curated items corrected on 13 Dec 2026 (keys unchanged).
_s2 = {}
def _walk(x):
    if isinstance(x, list):
        for y in x: _walk(y)
    elif isinstance(x, dict):
        if 'stem' in x and 'id' in x: _s2[x['id']] = x
        else:
            for v in x.values(): _walk(v)
_walk(load('data/biochem/sem2-curated.json'))
_n = _s2['dq-bio-nuc-077']
assert next(o['text'] for o in _n['options'] if o['label'] == _n['correctAnswer']) == 'Three proteins, two of them multifunctional', 'nuc-077: DHODH is monofunctional'
assert 'ermatoparaxis' not in Path('data/biochem/collagen-curated.json').read_text(encoding='utf8'), 'dermatosparaxis misspelt'
print('biochemistry curated checks passed')
