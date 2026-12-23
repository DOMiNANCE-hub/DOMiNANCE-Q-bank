"""Builds data/papers.json, the By Paper view of past questions. Run: python3 editor/papers.py
A paper is listed only when the bank itself records which paper its questions came from. The student sees "Paper 01"
and so on, never the source, so the source of each paper is written here and nowhere in the app.
Paper numbers are permanent: add new papers at the end of a course, never reorder or remove a row.
Order inside a paper is the printed question number where the bank recorded it. A question that was set in two papers
is stored once under the number of one of them, so in the other paper it goes after the numbered ones."""
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
FEWEST = 10  # a handful of recovered questions is not a paper

def bank(path):
    return [dict(q, _set=s['id']) for s in json.loads((ROOT / 'data' / path).read_text())['sets'] for q in s['questions']]
origin = lambda text: lambda q: text in q.get('origin', '')
prefix = lambda own: lambda q: (0 if q['id'].startswith(own) else 1, q['id'])
kept = lambda q: 0
# course key, file, source (internal), which questions, order
PAPERS = [
    ('hb2/physiology', 'past-questions.json', 'Cardiovascular Set 01, original two-section examination', lambda q: q['_set'] == 'set-01', kept),
    ('hb2/biochemistry.sem1', 'biochem/sem1-past.json', 'KNUST SMS 265 Biochemistry, April 2021', lambda q: 'pascoSource' in q, lambda q: q['pascoSource']['questionNumbers'][0]),
    ('hb1.sem1/bmc', 'bmc/bmc-past.json', 'SMS 151 lecturer post-test', lambda q: True, prefix('bmc-pt-')),
    ('hb1.sem1/cell-structure', 'cell-structure/cell-past.json', 'BIOL 151 2021 mid-semester paper', origin('mid-semester'), prefix('cell-m')),
    ('hb1.sem1/cell-structure', 'cell-structure/cell-past.json', 'BIOL 151 end of semester paper, year not printed', origin('end of semester'), prefix('cell-e')),
    ('hb1.sem1/biological-chemistry', 'biological-chemistry/bch-past.json', '2021 mid-semester paper', origin('2021 mid-semester'), prefix('bch-m')),
    ('hb1.sem1/biological-chemistry', 'biological-chemistry/bch-past.json', 'BCHEM 151 first year Biochemistry exam', origin('BCHEM 151'), prefix('bch-x')),
    ('hb1.sem1/biological-chemistry', 'biological-chemistry/bch-past.json', 'BIOL 157 end of Lecture 1 quiz', origin('Lecture 1 quiz'), prefix('bch-a')),
    ('hb1.sem1/biological-chemistry', 'biological-chemistry/bch-past.json', 'BIOL 157 Lecture 2 quiz', origin('Lecture 2 quiz'), prefix('bch-b')),
    ('hb1.sem1/statistical-methods', 'statistics/stat-past.json', 'MATH 153 mid-semester', origin('mid-semester'), prefix('stat-a-')),
    ('hb1.sem1/algebra', 'algebra/algebra-past.json', 'MATH 157 course quiz before the mid-semester exam', origin('before the mid-semester'), prefix('alg-q-')),
    ('hb1.sem1/communication-skills', 'eng157/eng-past.json', 'ENGL 157 mid-semester examination, 2017/2018', lambda q: True, prefix('eng-1718-')),
    ('hb1.sem1/computer-appreciation', 'computer-appreciation/csm-past.json', 'CSM 184 past paper', lambda q: True, prefix('csm-c')),
]
out = {}
for course, path, source, mine, order in PAPERS:
    ids = [q['id'] for q in sorted((q for q in bank(path) if mine(q)), key=order)]
    assert len(ids) >= FEWEST and len(ids) == len(set(ids)), (source, len(ids))
    papers = out.setdefault(course, [])
    papers.append({'id': 'p%02d' % (len(papers) + 1), 'q': ids})
    print('%-32s Paper %02d %4d  %s' % (course, len(papers), len(ids), source))
(ROOT / 'data/papers.json').write_text(json.dumps({'about': 'By Paper view of past questions. Built by editor/papers.py.', 'papers': out}, separators=(',', ':')) + '\n')
