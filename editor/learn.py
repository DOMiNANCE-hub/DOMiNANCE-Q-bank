"""Build the summaries and Understanding Checks that go with the Breakdowns, and data/learn.json, the index both apps read.
Usage: python3 editor/learn.py <breakdowns checkout> [git ref, default origin/main]     (run editor/reading.py first)

Summaries   editor/summaries/<chapter>.md, one per chapter, written only from that chapter.
            "## Heading {from=4,5}" names the chapter sections it condenses. [[term-id|words]] is a glossary term.
            "> **Key point:** ..." is a box. Tables, lists, **bold** and *italic* are the only other marks.
Checks      editor/checks.txt picks from the chapter's own published questions: number, section, objective.
            The question text, answer and explanation are copied from the chapter and never retyped. editor/checks.lock.json
            remembers how each picked question begins, so the build stops if a chapter changes under a stable id."""
import json, subprocess, sys
from pathlib import Path
import chapterkit as kit

repo, ref = sys.argv[1], (sys.argv[2:] or ['origin/main'])[0]
COURSE, SYSTEM, OUT = 'hb2/physiology', 'cvs', Path('data/physiology')
show = lambda path: subprocess.run(['git', '-C', repo, 'show', f'{ref}:{path}'], check=True, capture_output=True, text=True).stdout
load = lambda p: json.loads(Path(p).read_text(encoding='utf8'))
kit.reading, kit.terms = load('data/reading.json')['chapters'], load('data/glossary.json')['terms']
topics = load('data/study.json')['breakdowns'][COURSE]['topics']

lock_file = Path('editor/checks.lock.json')
lock = load(lock_file) if lock_file.exists() else {}
picks = kit.picked('editor/checks.txt')

sums, questions, index = {}, [], {}
for slug in topics:
    s, entry = kit.summary(slug), {}
    if s:
        sums[slug] = s
        entry['summary'] = {'min': max(1, round(s['words'] / kit.WPM)), 'words': s['words']}
    if picks.get(slug):
        mine, secs = kit.check(slug, kit.published(slug, show(f'{slug}.md')), picks[slug], lock)
        questions += mine
        entry['check'] = {'n': len(picks[slug]), 'min': max(1, round(secs / 60))}
    if entry:
        index[slug] = entry
assert len({q['id'] for q in questions}) == len(questions)


def write(path, x, indent=None):
    Path(path).write_text(json.dumps(x, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':')) + '\n', encoding='utf8')


write(OUT / f'{SYSTEM}-summaries.json', {'about': 'Standalone summaries. Built by editor/learn.py from editor/summaries/.', 'chapters': sums})
row = lambda q: json.dumps(q, ensure_ascii=False, separators=(',', ':'))  # one question a line: small, and a change is easy to see
(OUT / f'{SYSTEM}-checks.json').write_text('{"about":"Understanding Checks: the chapters\' own published questions, with the section each one tests. Built by editor/learn.py.","questions":[\n' + ',\n'.join(map(row, questions)) + '\n]}\n', encoding='utf8')
write('data/learn.json', {COURSE: index}, 1)
write(lock_file, lock, 1)
print(len(sums), 'summaries,', sum(s['words'] for s in sums.values()), 'words;', len(questions), 'check questions in', sum('check' in e for e in index.values()), 'chapters;',
      sum(bool(q.get('lockOrder')) for q in questions), 'keep their option order;', 'missing:', [t for t in topics if len(index.get(t, {})) < 2] or 'none')
