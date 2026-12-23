// POST /api/report — a student reports a problem with a question.
// Saves one small JSON file per report in Vercel Blob (store must be connected to this project).
const { put, list } = require('@vercel/blob');

const REASONS = ['Incorrect answer', 'Incorrect explanation', 'Ambiguous question', 'Typographical error', 'Missing or incorrect image', 'Duplicate question', 'Technical problem', 'Suggestion', 'Other',
  // sent by the Steeplechase and by phones that have not updated yet
  'Wrong answer key', 'Explanation is wrong', 'Typo or wording', 'Unclear or ambiguous', 'Image problem', 'Something else'];
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);

// Optional instant phone alert through ntfy.sh (free, no account): set NTFY_TOPIC to a secret topic name.
async function notify(r) {
  const topic = process.env.NTFY_TOPIC; if (!topic) return;
  const host = (process.env.SITE_URL || 'https://dominance-q-bank.vercel.app').replace(/\/$/, '');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
  try {
    await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
      method: 'POST', signal: ctl.signal,
      headers: { Title: 'Question report: ' + r.reason, Tags: 'triangular_flag_on_post', Click: host + '/reports.html' },
      body: (r.stem || r.qid).slice(0, 160) + (r.note ? '\n“' + r.note.slice(0, 200) + '”' : '') + '\n' + [r.course, r.topic].filter(Boolean).join(' · ')
    });
  } catch (e) { console.error('notify failed', e && e.message); } finally { clearTimeout(t); }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'POST only' }); }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ ok: false, error: 'not_configured' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, error: 'bad body' });
  if (b.website) return res.status(200).json({ ok: true }); // honeypot: bots fill hidden fields
  const r = {
    qid: clip(b.qid, 80), reason: clip(b.reason, 40), note: clip(b.note, 600),
    course: clip(b.course, 80), topic: clip(b.topic, 160), stem: clip(b.stem, 400),
    collection: clip(b.collection, 20), page: clip(b.page, 300), route: clip(b.route, 60), version: clip(b.version, 12), at: new Date().toISOString()
  };
  if (!/^[\w.:-]{1,80}$/.test(r.qid) || !REASONS.includes(r.reason)) return res.status(400).json({ ok: false, error: 'bad fields' });
  // The app gives every report an id and sends it again when it never heard back, so the id is the file name: a report
  // that did arrive the first time is not stored twice. `stored` tells the app the report is really kept.
  const id = /^[\w-]{8,60}$/.test(b.id || '') ? b.id : '', path = id && 'reports/' + id + '.json';
  try {
    const safe = r.qid.replace(/[^\w-]/g, '_');
    if (id && (await list({ prefix: path, limit: 1 })).blobs.length) return res.status(200).json({ ok: true, stored: true, duplicate: true });
    await put(path || 'reports/' + Date.now() + '-' + safe + '.json', JSON.stringify(r), { access: 'public', addRandomSuffix: !id, allowOverwrite: false, contentType: 'application/json' });
    await notify(r);
    return res.status(200).json({ ok: true, stored: true });
  } catch (e) {
    if (id && /already exists/i.test((e && e.message) || '')) return res.status(200).json({ ok: true, stored: true, duplicate: true }); // two sends at once
    console.error('report save failed', e && e.message);
    return res.status(500).json({ ok: false, error: 'save failed' });
  }
};
