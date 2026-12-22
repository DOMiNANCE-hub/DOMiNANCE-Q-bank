"""Build data/reading.json and data/glossary.json from the Breakdowns repository, so the app and the reader share
the same chapter titles, section ids and definitions. Nothing here is written by hand.
Usage: python3 editor/reading.py <breakdowns checkout> [git ref, default origin/main]"""
import html, json, re, subprocess, sys
from pathlib import Path

repo, ref = sys.argv[1], (sys.argv[2:] or ['origin/main'])[0]
show = lambda path: subprocess.run(['git', '-C', repo, 'show', f'{ref}:{path}'], check=True, capture_output=True, text=True).stdout
links = json.loads(Path('data/study.json').read_text(encoding='utf8'))['breakdowns']
index = json.JSONDecoder().raw_decode(show('content/index.js').split('=', 1)[1].lstrip())[0]
chapters = {t['slug']: t for t in index}
files = subprocess.run(['git', '-C', repo, 'ls-tree', '--name-only', ref, 'content/'], check=True, capture_output=True, text=True).stdout.split()
out, where = {}, {}
for ck, b in links.items():
    for slug in b['topics']:
        body = show(next(f for f in files if re.fullmatch(rf'content/{re.escape(slug)}\.\w+\.js', f)))
        text = json.loads(body[body.index(']=') + 2:].strip().rstrip(';')) if ']=' in body else sys.exit('Unexpected chapter file: ' + slug)
        parts = re.split(r'<h2 id="([^"]+)"[^>]*>', text)
        words = lambda h: len(html.unescape(re.sub(r'<[^>]+>', ' ', h)).split())
        counts = dict(zip(parts[1::2], map(words, parts[2::2])))
        secs = [[s['id'], counts.get(s['id'], 0)] for s in chapters[slug]['sections']]
        assert all(n for _, n in secs), slug
        out[slug] = {'title': chapters[slug]['title'], 'sections': secs}
        ends = [s['id'] for s in chapters[slug]['sections'] if re.search(r'chapter essentials$', s['title'], re.I)]
        if ends:
            out[slug]['summary'] = ends[-1]
        where[slug] = ck
Path('data/reading.json').write_text(json.dumps({'about': 'Chapter titles, sections [id, words] and the Chapter Essentials section of each Breakdown. Built by editor/reading.py.',
                                                 'chapters': out}, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
# the reader keeps its definitions as a JavaScript object, so Node reads it
js = show('glossary.js'); a = js.index('Object.freeze(') + len('Object.freeze('); b = js.index('\n  });', a) + 4
raw = json.loads(subprocess.run(['node', '-e', 'process.stdin.setEncoding("utf8");let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(require("vm").runInNewContext("("+s+")"))))'],
                                input=js[a:b], check=True, capture_output=True, text=True).stdout)
terms = {}
for key, (title, text, mix, href, label, *_) in ((k, v + [None] * 5) for k, v in raw.items()):
    m = re.match(r'#/physiology/cvs/([\w-]+)(?:\?section=([\w-]+))?$', href or '')
    if not m or m[1] not in where:
        continue
    terms[key] = {k: v for k, v in dict(t=title, d=text, x=mix, c=where[m[1]], s=m[1], h=m[2], l=label).items() if v}
Path('data/glossary.json').write_text(json.dumps({'about': 'The reader\'s own definitions: t title, d definition, x do not confuse with, c course, s chapter, h section, l where it is taught. Built by editor/reading.py.',
                                                  'terms': terms}, ensure_ascii=False, indent=0) + '\n', encoding='utf8')
print(len(out), 'chapters', sum('summary' in x for x in out.values()), 'with Chapter Essentials;', len(terms), 'of', len(raw), 'terms')
