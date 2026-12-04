#!/usr/bin/env python3
"""Image-free histology MCQs (DOMiNANCE Originals, micro anatomy). One module per system in editor/histo/<name>.py
with TOPIC (topicId), CODE (id code) and Q = [(subtopic, stem, right, [wrong x3], why, [note per wrong x3]), ...].
The right answer's letter rotates A-D (the app shuffles options anyway). Rebuild: python3 editor/histo/build.py"""
import json, os, importlib.util, glob
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(R, 'data/anatomy/micro-histology-mcqs.json')
d = json.load(open(OUT))
mods = []
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '*.py'))):
    if f.endswith('build.py'): continue
    sp = importlib.util.spec_from_file_location('h', f); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); mods.append(m)
topics = {m.TOPIC for m in mods}
qs = [q for q in d['questions'] if q['topicId'] not in topics]
bad = []
for m in mods:
    for i, (sub, stem, right, wrong, why, notes) in enumerate(m.Q):
        assert len(wrong) == 3 and len(notes) == 3, (m.CODE, i)
        if len(why) < 60: bad.append(('why', m.CODE, i, len(why)))
        for n in notes:
            if len(n) < 50: bad.append(('note', m.CODE, i, n))
        L = 'ABCD'; pos = (i * 3 + len(stem)) % 4
        opts = list(wrong); opts.insert(pos, right)
        letters = {o: L[k] for k, o in enumerate(opts)}
        assert len(set(opts)) == 4, (m.CODE, i, opts)
        qs.append({"id": "dq-hm-%s-%03d" % (m.CODE, i + 1), "stem": stem, "topicId": m.TOPIC, "subtopic": sub, "difficulty": "medium", "type": "single-best",
                   "options": [{"label": L[k], "text": o} for k, o in enumerate(opts)], "correctAnswer": L[pos], "why": why,
                   "notes": {letters[w]: n for w, n in zip(wrong, notes)}, "source": "histology-mcq"})
d['questions'] = qs
json.dump(d, open(OUT, 'w'), ensure_ascii=False, indent=1)
import collections
print(len(qs), 'questions', dict(collections.Counter(q['topicId'] for q in qs)))
# length check: how often the right answer is the longest / shortest option
for m in mods:
    L1 = S1 = 0
    for sub, stem, right, wrong, why, notes in m.Q:
        ls = [len(x) for x in [right] + wrong]
        L1 += ls[0] == max(ls) and ls.count(max(ls)) == 1; S1 += ls[0] == min(ls) and ls.count(min(ls)) == 1
    print(m.CODE, len(m.Q), 'right longest %d%%, shortest %d%%' % (100 * L1 // len(m.Q), 100 * S1 // len(m.Q)))
for b in bad: print('SHORT', b)
