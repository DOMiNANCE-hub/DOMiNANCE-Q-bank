"""Connect draft chapters to a private test build. Used by editor/sample.py; nothing here touches the app's own files.
Reads   chapters.json  [{ id, title, topic, address, status, sections: [[id, words]] }]
        summaries/<id>.md   checks.txt, checks-hb1.txt   (the marks of editor/learn.py)   and the built reader
Writes  sample/files.json and changed copies of the lists the app reads, under sample/. sample.js serves those copies in place of the
        app's own, so a draft chapter appears on its topic, in Study, in Summaries and in Rapid Revision, always titled "Draft"."""
import json, re, subprocess
from pathlib import Path
import chapterkit as kit

load = lambda p: json.loads(Path(p).read_text(encoding='utf8'))


def courses(catalog):
    """Every place a system of topics can sit: (course key, system)."""
    for y in catalog['years']:
        for sem, holder in [(None, y)] + [(s, s) for s in y.get('semesters', [])]:
            for c in holder.get('courses', []):
                key = y['id'] + ('.' + sem['id'] if sem else '') + '/' + c['id']
                for part, h in [(None, c)] + [(s, s) for s in c.get('semesters', [])]:
                    for system in h.get('systems', []):
                        yield key + ('.' + part['id'] if part else ''), system


def node(code, text):
    return json.loads(subprocess.run(['node', '-e', 'let s="";process.stdin.setEncoding("utf8").on("data",d=>s+=d).on("end",()=>{' + code + '})'], input=text, check=True, capture_output=True, text=True).stdout)


def connect(app, drafts, reader):
    drafts, out = Path(drafts), app / 'sample'
    chapters, catalog, study = load(drafts / 'chapters.json'), load(app / 'data/catalog.json'), load(app / 'data/study.json')
    reading, learn, glossary = load(app / 'data/reading.json'), load(app / 'data/learn.json'), load(app / 'data/glossary.json')
    files, home, texts, terms = {}, {}, {}, {}
    for ck, system in courses(catalog):
        for t in load(app / system['topics']):
            home.setdefault(t['id'], []).append((ck, system))
    for c in chapters:
        text = next((reader / 'content').glob(c['id'] + '.*.js')).read_text(encoding='utf8')
        # the chapter and its new terms, read the way a browser would
        got = node('const w={};require("vm").runInNewContext(s,{window:w,Object});console.log(JSON.stringify([w.DOM_CHAPTERS,w.DOM_TERMS||{}]))', text)
        texts[c['id']] = got[0][c['id']]; terms.update(got[1])
    js = (reader / 'glossary.js').read_text(encoding='utf8'); a = js.index('{', js.index('const terms = '))
    terms = {**node('console.log(JSON.stringify(require("vm").runInNewContext("("+s+")")))', js[a:js.index('\n  }', a) + 4]), **terms}
    for c in chapters:
        reading['chapters'][c['id']] = {'title': c['title'], 'sections': c['sections']}
    kit.reading, kit.terms = reading['chapters'], set(terms)
    picks = {}
    for p in sorted(drafts.glob('checks*.txt')):
        picks.update(kit.picked(p))

    place = {s: ck for ck, b in study['breakdowns'].items() for s in b['topics']}
    counts = {}
    def book(path, about, key, empty):   # a list of the app's own, or a new one for a system that has none yet
        if path not in files:
            files[path] = load(app / path) if (app / path).exists() else {'about': about, key: empty}
        return files[path][key]
    for c in chapters:
        slug, topic = c['id'], c['topic']
        where = [x for x in home.get(topic, []) if x[0] == place.get(slug, x[0])]
        if len(where) > 1:   # HB1 Anatomy uses some of HB2's topics; the chapter's address says which class it was written for
            where = [x for x in where if x[0].startswith('hb1' if c['address'].startswith('#/hb1/') else 'hb2')]
        assert len(where) == 1, f'{slug}: topic {topic} is in {[x[0] for x in where] or "no course"}'
        ck, system = where[0]
        site = '/breakdowns/' + c['address'].removesuffix(slug); assert c['address'].endswith('/' + slug), c['address']
        b = study['breakdowns'].setdefault(ck, {'site': site, 'system': system['id'], 'topics': [], 'groups': {}})
        if slug not in b['topics']:
            b['topics'].append(slug)
        for name, value, usual in (('sites', site, b['site']), ('sys', system['id'], b['system']), ('of', topic, slug)):
            if value != usual:
                b.setdefault(name, {})[slug] = value
        entry = learn.setdefault(ck, {}).setdefault(slug, {})
        stem = 'data/drafts/' + re.sub(r'[^\w-]+', '-', ck + '-' + system['id'])
        s = kit.summary(slug, drafts / 'summaries')
        if s:
            s['title'] = 'Draft: ' + c['title']; system.setdefault('summaries', stem + '-summaries.json')
            book(system['summaries'], 'Draft summaries', 'chapters', {})[slug] = s
            entry['summary'] = {'min': max(1, round(s['words'] / kit.WPM)), 'words': s['words']}
        if picks.get(slug):
            mine, secs = kit.check(slug, kit.published(slug, texts[slug]), picks[slug], {}, topic)
            for q in mine:
                if topic != slug:
                    q['chapter'] = slug
            if not system.get('checks'):
                system['checks'] = [stem + '-checks.json']
            l = book(system['checks'][0], 'Draft checks', 'questions', []); l[:] = [q for q in l if not q['id'].startswith(f'uc-{slug}-')] + mine
            entry['check'] = {'n': len(mine), 'min': max(1, round(secs / 60))}
        n = counts.setdefault(ck, [0, 0, 0]); n[0] += 1; n[1] += 'summary' in entry; n[2] += entry.get('check', {}).get('n', 0)
        place[slug] = ck
    for c in chapters:
        reading['chapters'][c['id']]['title'] = 'Draft: ' + c['title']
    for key, (title, text, mix, href, label, *_) in ((k, v + [None] * 5) for k, v in terms.items()):
        m = re.match(r'#/.+/([\w-]+)(?:\?section=([\w-]+))?$', href or '')
        if m and m[1] in place:
            glossary['terms'][key] = {k: v for k, v in dict(t=title, d=text, x=mix, c=place[m[1]], s=m[1], h=m[2], l=label).items() if v}
    files.update({'data/study.json': study, 'data/reading.json': reading, 'data/learn.json': learn, 'data/glossary.json': glossary, 'data/catalog.json': catalog})
    for path, x in files.items():
        (out / path).parent.mkdir(parents=True, exist_ok=True); (out / path).write_text(json.dumps(x, ensure_ascii=False), encoding='utf8')
    (out / 'files.json').write_text(json.dumps(sorted(files)), encoding='utf8')
    for ck, n in counts.items():
        print(f'  {ck}: {n[0]} draft chapters, {n[1]} summaries, {n[2]} check questions')
