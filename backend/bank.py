"""Writes the SQL that fills dq.bank from the question files of this repository, or from a private folder.

  python3 backend/bank.py > bank.sql                         the questions of the app, for casual matches (open = true)
  python3 backend/bank.py --private pool.json > pool.sql     questions that are NOT in the app, for ranked matches (open = false)

Run from the repository root. pool.json is a list of {id, level, course, topic, course_title, topic_title, kind, hard, stem,
options: [{label, text}], answer, why, approved_by}. Keep it, and the SQL made from it, out of this public repository.
Only single-answer questions that need no picture, typing or table are used. Questions held for a lecturer are left out here
and held in the database. The type (recall, concept, clinical, calc) decides the time allowed; it is judged by simple rules
unless a question states its own 'kind', so a teacher can correct it in the database at any time."""
import argparse, collections, json, re, sys
from pathlib import Path

HOLDS = set(re.findall(r"'([^']+)'", re.search(r"facultyHolds = new Set\(\[(.*?)\]\)", Path('app.js').read_text(encoding='utf8')).group(1)))
FIXED = re.compile(r"\b(all|none|both|any|neither|either|two|some) of (the|these|them)\b|\babove\b|\bbelow\b|\b(both|only) [a-f]\b|\b[a-f] (and|or|&) [a-f]\b|\b(i{1,3}|iv)\b[ ,&]+(and )?(i{1,3}|iv)\b|\boptions? [a-f]\b|\ball correct\b|\bnone\b", re.I)
PICTURE = re.compile(r"\b(figure|diagram|image|picture|graph|micrograph|photograph|shown|labelled|arrow)\b", re.I)
HARD = {'easy': 1, 'medium': 2, 'moderate': 2, 'hard': 3, 'difficult': 3}

def kind(q):
    if q.get('kind') in ('recall', 'concept', 'clinical', 'calc'): return q['kind']
    s = q['stem']
    if re.search(r"\b(calculate|compute|evaluate the|solve|how many (ml|moles|grams)|find the (value|mean|probability|determinant))\b", s, re.I) or len(re.findall(r"\d+(?:\.\d+)?", s)) >= 3 and re.search(r"\b(mmHg|ml|mol|mean|probability|rate|volume)\b", s, re.I): return 'calc'
    if re.search(r"\b(patient|year-old|years old|presents? with|diagnos|complain|admitted|clinic|infant|newborn|man|woman|boy|girl)\b", s, re.I): return 'clinical'
    if len(s) > 110 or re.search(r"\b(why|explain|because|effect|result|mechanism|most likely|except|not true|incorrect|false|increase|decrease)\b", s, re.I): return 'concept'
    return 'recall'

def sound(q):
    if q.get('type', 'single-best') not in ('single-best', 'mcq', None): return False
    if any(q.get(k) for k in ('figure', 'figures', 'fig', 'img', 'image', 'images', 'sign', 'stemHtml', 'whyHtml', 'checking', 'alsoCorrect', 'table', 'parts', 'answerByOption', 'video', 'optionImages', 'case', 'passage')) or PICTURE.search(q['stem']): return False
    o = q.get('options') or []; a = q.get('correctAnswer') or q.get('answer')
    t = [x.get('text', '') if isinstance(x, dict) else x for x in o]
    return 2 <= len(o) <= 6 and isinstance(a, str) and len(a) == 1 and 0 <= ord(a) - 65 < len(o) and all(isinstance(x, str) and x.strip() and len(x) <= 400 for x in t) and len({x.strip().lower() for x in t}) == len(t) and len(q['stem']) <= 1000 and not any(isinstance(x, dict) and set(x) - {'label', 'text'} for x in o)

def row(q, level, course, topic, ct, tt, is_open, ranked):
    texts = [x['text'] if isinstance(x, dict) else x for x in q['options']]
    opts = [{'k': chr(65 + i), 't': t} for i, t in enumerate(texts)]; ans = q.get('correctAnswer') or q.get('answer')
    # an explanation that names the choices by letter would be wrong once they are shuffled, so such a question keeps its order
    fixed = bool(q.get('fixed') or q.get('lockOrder')) or any(FIXED.search(t) for t in texts + [q['stem']]) or bool(re.search(r"\b(option|choice|answer)s? \(?[A-F]\b|\([A-F]\)", q.get('why') or ''))
    return (q['id'] + '@' + course, level, course, topic, ct, tt, kind(q), HARD.get(str(q.get('difficulty') or q.get('hard') or '').lower(), q.get('hard') if q.get('hard') in (1, 2, 3) else None), q['stem'], json.dumps(opts, ensure_ascii=False), ans, q.get('why') or '', fixed, is_open, ranked, q['id'] in HOLDS)

def app_rows():
    groups = {(sid, m): g for sid, gs in json.loads(Path('data/topic-groups.json').read_text(encoding='utf8')).get('systems', {}).items() for g in gs for m in g['members']}
    cat = json.loads(Path('data/catalog.json').read_text(encoding='utf8'))
    for y in cat['years']:
        for sem in y.get('semesters') or [None]:
            for c in (sem or y).get('courses', []):
                if c.get('status') != 'live': continue
                for cs in c.get('semesters') or [None]:
                    part = cs or c; key = y['id'] + ('.' + sem['id'] if sem else '') + '/' + c['id'] + ('.' + cs['id'] if cs else '')
                    title = c['title'] + (', ' + cs['title'].lower() if cs else '')
                    for sy in part.get('systems', []):
                        topics = {t['id']: t for t in json.loads(Path(sy['topics']).read_text(encoding='utf8'))} if sy.get('topics') else {}
                        only = part.get('onlyTag') or c.get('onlyTag'); seen = set()
                        for f in sy.get('past', []) + sy.get('curated', []):
                            d = json.loads(Path(f).read_text(encoding='utf8'))
                            for q in d.get('questions', []) + [q for s in d.get('sets', []) for q in s['questions']]:
                                t = topics.get(q.get('topicId')); norm = re.sub(r'\W+', ' ', q['stem']).strip().lower()
                                if not t or (t.get('tag') != only if only else t.get('tag')) or not sound(q) or norm in seen: continue
                                seen.add(norm); t = groups.get((sy['id'], t['id']), t)
                                if c['id'] in ('algebra', 'statistical-methods'): q = dict(q, kind=q.get('kind') or 'calc')
                                yield row(q, y['id'], key, t['id'], title, t['title'], True, False)

def private_rows(path):
    for i, q in enumerate(json.loads(Path(path).read_text(encoding='utf8'))):
        q = dict(q, correctAnswer=q.get('answer') or q.get('correctAnswer'))
        if not sound(q) or not q.get('approved_by'): sys.exit(f"question {i + 1} ({q.get('id')}) is not a complete, approved single-answer question")
        yield row(q, q['level'], q['course'], q['topic'], q['course_title'], q['topic_title'], False, True)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--private'); a = ap.parse_args()
    rows = {r[0]: r for r in (private_rows(a.private) if a.private else app_rows())}
    lit = lambda v: 'null' if v is None else str(v).lower() if isinstance(v, bool) else str(v) if isinstance(v, int) else "'" + v.replace("'", "''") + "'"
    cols = 'id, level, course, topic, course_title, topic_title, kind, hard, stem, opts, ans, why, fixed, open, ranked, held'
    print('begin;'); r = list(rows.values())
    for i in range(0, len(r), 200):
        print(f'insert into dq.bank ({cols}) values\n' + ',\n'.join('(' + ', '.join(map(lit, x)) + ')' for x in r[i:i + 200]) + '\non conflict (id) do update set ' + ', '.join(f'{c} = excluded.{c}' for c in cols.split(', ')[2:]) + ';')
    print('commit;'); print(len(r), dict(collections.Counter((x[1], x[6]) for x in r)), 'keep order:', sum(x[12] for x in r), 'held:', sum(x[15] for x in r), file=sys.stderr)
