#!/usr/bin/env python3
"""Extra DOMiNANCE Originals written to fill thin topics. One module per target file in editor/extra/*.py:
FILE (data file), PREFIX (id prefix, e.g. 'dq-phys-cvs-x'), Q = [(topicId, subtopic, stem, right, [wrong...], why, [note per wrong]), ...].
Questions with that id prefix are replaced on every build; the right answer's letter rotates (the app shuffles anyway)."""
import json, os, importlib.util, glob, collections
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '*.py'))):
    if f.endswith('build.py'): continue
    sp = importlib.util.spec_from_file_location('x', f); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    path = os.path.join(R, m.FILE); raw = open(path).read(); d = json.loads(raw)
    keep = [q for q in d['questions'] if not q['id'].startswith(m.PREFIX)]
    ex = keep[0]; new = []; bad = []; L1 = S1 = 0
    for i, (tid, sub, stem, right, wrong, why, notes) in enumerate(m.Q):
        n = len(wrong) + 1; assert len(notes) == len(wrong), (m.PREFIX, i)
        if len(why) < 60: bad.append(('why', i + 1))
        bad += [('note', i + 1, x) for x in notes if len(x) < 50]
        L = 'ABCDE'[:n]; pos = (i * 2 + len(stem)) % n
        opts = list(wrong); opts.insert(pos, right); assert len(set(opts)) == n, (m.PREFIX, i)
        let = {o: L[k] for k, o in enumerate(opts)}
        ls = [len(x) for x in [right] + wrong]
        L1 += ls[0] == max(ls) and ls.count(max(ls)) == 1; S1 += ls[0] == min(ls) and ls.count(min(ls)) == 1
        q = {"id": "%s%03d" % (m.PREFIX, i + 1), "type": "single-best", "stem": stem, "options": [{"label": L[k], "text": o} for k, o in enumerate(opts)],
             "correctAnswer": L[pos], "why": why, "notes": {let[w]: t for w, t in zip(wrong, notes)}, "topicId": tid, "subtopic": sub, "difficulty": "medium"}
        new.append({k: q[k] for k in ex if k in q} | {k: v for k, v in q.items() if k not in ex})
    d['questions'] = keep + new
    indent = 1 if raw.startswith('{\n "') else (2 if raw.startswith('{\n  "') else None)
    json.dump(d, open(path, 'w'), ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
    print(m.FILE, '+%d' % len(new), dict(collections.Counter(q[2] if False else q[0] for q in m.Q)), 'right longest %d%% shortest %d%%' % (100 * L1 // len(new), 100 * S1 // len(new)))
    for b in bad: print('  SHORT', b)
