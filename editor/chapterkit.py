"""The marks used in summaries, and the reading of a chapter's own questions. Shared by editor/learn.py (published chapters) and
editor/drafts.py (draft chapters in a private test build). Set reading and terms before use:
  reading   { chapter: { title, sections: [[id, words]] } }        terms   ids that a [[term-id|words]] mark may name"""
import html, json, re
from pathlib import Path

WPM, THINK = 200, 15   # reading speed, the same as Breakdowns; seconds to decide on each question
reading, terms = {}, set()
plain = lambda h: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', h))).strip()
words = lambda h: len(html.unescape(re.sub(r'<[^>]+>', ' ', h)).split())


def section(slug, n):
    hit = [s for s, _ in reading[slug]['sections'] if s.startswith(f'{n}-')]
    assert len(hit) == 1, f'{slug}: no section {n}'
    return hit[0]


def inline(t, slug):
    def term(m):
        assert m[1] in terms, f'{slug}: unknown term {m[1]}'
        return f'<span data-term="{m[1]}">{m[2]}</span>'
    t = html.escape(t, quote=False)
    t = re.sub(r'\[\[([\w-]+)\|([^\]]+)\]\]', term, t)
    t = re.sub(r'(?<=\d) (?=(?:m?s|mm|cm|m?L|m?V|kPa|min|g|kg|m²|mmHg|beats/min|mL/\w+|L/min|cm/s|mmol/L|°C)\b)', '\u00a0', t)  # a number keeps its unit
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*([^*]+)\*(?!\w)', r'<em>\1</em>', t)
    assert '**' not in t and '[[' not in t, f'{slug}: stray mark in {t[:60]}'
    return t


BOX = {'Key point': 'key', 'Exam trap': 'trap', 'Clinical link': 'clinical', 'Source correction': 'source'}


def block(b, slug):
    """One paragraph, list, table or box. A list may follow its lead-in line directly."""
    L = b.split('\n')
    if L[0].startswith('|'):
        rows = [[c.strip() for c in r.strip().strip('|').split('|')] for r in join_pipes(L)]
        assert set(''.join(rows[1])) <= set('- :') and len({len(r) for r in rows}) == 1, f'{slug}: bad table {L[0]}'
        # each cell carries its column name, so a narrow phone can show the row as a small card
        head = [plain(inline(c, slug)) for c in rows[0]]
        cells = lambda r: ''.join((f'<th scope="row">{inline(c, slug)}</th>' if i == 0 else f'<td data-h="{html.escape(head[i])}">{inline(c, slug)}</td>') for i, c in enumerate(r))
        return ('<div class="tscroll"><table><thead><tr>' + ''.join(f'<th scope="col">{inline(c, slug)}</th>' for c in rows[0]) + '</tr></thead><tbody>' +
                ''.join(f'<tr>{cells(r)}</tr>' for r in rows[2:]) + '</tbody></table></div>')
    if L[0].startswith('>'):
        m = re.match(r'\*\*([^:]+):\*\* (.+)', ' '.join(x.lstrip('> ') for x in L))
        assert m and m[1] in BOX, f'{slug}: unknown box {L[0]}'
        return f'<aside class="box b-{BOX[m[1]]}"><b>{m[1]}</b><p>{inline(m[2], slug)}</p></aside>'
    for mark, tag in ((r'- ', 'ul'), (r'\d+\. ', 'ol')):
        at = next((i for i, x in enumerate(L) if re.match(mark, x)), None)
        if at is not None:
            assert all(re.match(mark, x) for x in L[at:]), f'{slug}: mixed list {L[at]}'
            lead = f'<p>{inline(" ".join(L[:at]), slug)}</p>' if at else ''
            return lead + f'<{tag}>' + ''.join('<li>' + inline(re.sub('^' + mark, '', x), slug) + '</li>' for x in L[at:]) + f'</{tag}>'
    return f'<p>{inline(" ".join(L), slug)}</p>'


def join_pipes(L):  # the bar inside [[id|words]] is not a column
    return [re.sub(r'\[\[([\w-]+)\|', '[[\\1\x00', x) for x in L]


_inline = inline
inline = lambda t, slug: _inline(t.replace('\x00', '|'), slug)


def summary(slug, folder='editor/summaries'):
    p = Path(folder) / f'{slug}.md'
    if not p.exists():
        return None
    title, *parts = re.split(r'^## ', p.read_text(encoding='utf8'), flags=re.M)
    assert title.strip() == '# ' + reading[slug]['title'], f'{slug}: title {title.strip()!r} is not the chapter title'
    out, used = [], set()
    for part in parts:
        head, body = part.split('\n', 1)
        m = re.fullmatch(r'(.+?) \{from=([\d,]+)\}', head.strip())
        assert m, f'{slug}: heading without a source: {head}'
        sid = 's-' + re.sub(r'[^a-z0-9]+', '-', m[1].lower().replace('–', '-')).strip('-')
        assert sid not in used, f'{slug}: repeated heading {sid}'
        used.add(sid)
        h = ''.join(block(b, slug) for b in re.split(r'\n\s*\n', body.strip()))
        out.append({'id': sid, 'title': m[1], 'from': [section(slug, n) for n in m[2].split(',')], 'words': words(h) + len(m[1].split()), 'html': h})
    return {'title': reading[slug]['title'], 'words': sum(s['words'] for s in out), 'sections': out}


def published(slug, t):
    """The questions in a chapter's text: stem, options, right letter, explanation."""
    found = re.findall(r'<p(?: data-recall)?>((?:(?!</p>).)*?)<span class="mcq-options">(.*?)</p>\s*<details class="mcq-answer"(?: data-qid="[^"]*")? data-answer="(\w)">(.*?)</details>', t, re.S)
    assert len(found) == t.count('class="mcq-answer"'), slug
    return found


def picked(path):
    """editor/checks.txt: a chapter, then "question number, section number, objective" lines."""
    picks, slug = {}, ''
    for line in Path(path).read_text(encoding='utf8').splitlines():
        m = re.match(r'(\d+) (\d+) (.+)', line)
        if m:
            picks[slug].append((int(m[1]), int(m[2]), m[3]))
        elif re.fullmatch(r'(?:# )?[a-z][\w-]*', line.strip()):
            slug = line.strip().removeprefix('# '); picks[slug] = []
        else:
            assert not line.strip() or line.startswith('#'), line
    return picks


def check(slug, bank, picks, lock, topic=None):
    """The picked questions as the app stores them, and the seconds they take."""
    questions, secs = [], 0
    for n, sec, goal in picks:
        stem, opts, ans, why = bank[n - 1]
        qid, stem = f'uc-{slug}-{n}', re.sub(r'^Q?\d+\.\s*', '', plain(stem))
        assert lock.setdefault(qid, stem[:60]) == stem[:60], f'{qid} no longer begins "{lock[qid]}"'
        options = [{'label': a, 'text': re.sub(r'^[A-E]\.\s*', '', plain(b))} for a, b in re.findall(r'data-option="(\w)">(.*?)</span>', opts, re.S)]
        why = re.sub(r'^Answer: [A-E]\.\s*', '', plain(re.sub(r'<summary>.*?</summary>', '', why, flags=re.S)))
        assert len(options) >= 3 and ans in [o['label'] for o in options] and why, qid
        q = {'id': qid, 'type': 'single-best', 'stem': stem, 'options': options, 'correctAnswer': ans, 'why': why, 'topicId': topic or slug,
             'subtopic': section(slug, sec), 'section': section(slug, sec), 'objective': goal}
        if re.search(r'\b(?:option|answer|choice)s? [A-E]\b|\b[A-E] (?:is|describes|would|confuses|and [A-E])\b', why):
            q['lockOrder'] = True  # the explanation names an option by its letter
        questions.append(q)
        secs += (words(stem + ' ' + why) + sum(words(o['text']) for o in options)) / WPM * 60 + THINK
    return questions, secs
