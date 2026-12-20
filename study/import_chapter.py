"""Run with the path to an audited DOMiNANCE-Breakdowns checkout to refresh the bundled chapter."""
import json, re, sys
from pathlib import Path
root = Path(sys.argv[1])
target = Path(__file__).resolve().parent
bundle, = (root / 'content').glob('resp-mechanics.*.js')
html = json.loads(bundle.read_text().split('["resp-mechanics"]=')[1].strip().rstrip(';'))
# The two CVS links have no destination in this app yet.
html = re.sub(r'<p>Related reading · .*?</p>', '', html)
assert html.count('<h2 ') == 11 and html.count('class="mcq-answer"') == 8
assert not re.search(r'<(?:script|iframe|object|embed)\b|\son\w+\s*=|javascript:', html, re.I)
(target/'chapter.js').write_text('// Generated from '+bundle.name+' by import_chapter.py\nwindow.DQChapter = '+json.dumps(html,ensure_ascii=False)+';\n')
(target/'resp-widgets.js').write_bytes((root/'resp-widgets.js').read_bytes())
