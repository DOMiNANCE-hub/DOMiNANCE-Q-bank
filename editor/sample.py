"""Make a private test build: the app, sample mode, the draft decks and draft chapters, in one folder that is never committed.
Usage: python3 editor/sample.py <output folder> <decks folder> <built reader folder> [draft chapters folder]
  decks folder    preview-index.json (or index.json) and data/decks/*.json
  reader folder   a built Breakdowns site, with index.html at its root
  chapters folder chapters.json, summaries/*.md and checks*.txt, for new or rewritten chapters (editor/drafts.py)
The app's own files are copied unchanged. Drafts go only under sample/, which nothing but sample.html reads. See docs/sample.md."""
import json, re, shutil, subprocess, sys
from pathlib import Path
from drafts import connect

root, (out, decks, reader) = Path(__file__).resolve().parent.parent, map(Path, sys.argv[1:4])
drafts = Path(sys.argv[4]) if len(sys.argv) > 4 else None
load = lambda p: json.loads(Path(p).read_text(encoding='utf8'))
assert root not in out.resolve().parents or out.resolve().parent.name == 'sample', 'The build must not sit in the repository'
if out.exists():
    assert (out / 'sample.html').exists(), f'{out} is not an earlier test build'
    shutil.rmtree(out)
SKIP = ('editor/', 'docs/', 'tests/', 'README.md', 'HANDOFF-', '.')
for f in subprocess.run(['git', '-C', str(root), 'ls-files', '-co', '--exclude-standard'], check=True, capture_output=True, text=True).stdout.splitlines():
    if f.startswith(SKIP) or not (root / f).exists():
        continue
    (out / f).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / f, out / f)

index = load(next(p for p in (decks / 'preview-index.json', decks / 'index.json') if p.exists()))
(out / 'sample/decks').mkdir(parents=True)
ids = set()
for d in index['decks']:
    assert not d.get('approved'), f'{d["id"]}: an approved deck belongs in data/decks'
    src = decks / 'data/decks' / Path(d['file']).name
    cards = load(src)['cards']
    assert len(cards) == d['n'] and not ids & {c['id'] for c in cards}, d['id']
    ids |= {c['id'] for c in cards}
    shutil.copyfile(src, out / 'sample/decks' / f'{d["id"]}.json')
(out / 'sample/decks/index.json').write_text(json.dumps(index, ensure_ascii=False), encoding='utf8')

shutil.copytree(reader, out / 'breakdowns')
page = (out / 'breakdowns/index.html').read_text(encoding='utf8')
assert page.count('<head>') == 1
(out / 'breakdowns/sample.html').write_text(page.replace('<head>', '<head><meta name="robots" content="noindex"><script src="../sample.js"></script>'), encoding='utf8')
print(len(index['decks']), 'draft decks,', len(ids), 'cards;', len(list((out / 'breakdowns/content').glob('*.js'))) - 1, 'chapters in the reader')
if drafts:
    connect(out, drafts, reader)
