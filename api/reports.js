// Admin-only report inbox. Original student reports are never deleted by this API.
// Status events are append-only, so old reports and their resolution history remain available.
const crypto = require('crypto');
const { list, put } = require('@vercel/blob');
const statuses = new Set(['pending', 'review', 'resolved', 'dismissed']);
const digest = url => crypto.createHash('sha256').update(url).digest('hex');
function authed(req) {
  const want = Buffer.from(process.env.ADMIN_KEY || ''), got = Buffer.from(String(req.headers['x-admin-key'] || ''));
  return want.length >= 8 && got.length === want.length && crypto.timingSafeEqual(got, want);
}
async function all(prefix) {
  let cursor, blobs = [];
  do {
    const p = await list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) });
    blobs.push(...p.blobs);
    cursor = p.hasMore ? p.cursor : null;
    if (p.hasMore && !cursor) throw new Error('Missing storage cursor');
  } while (cursor);
  return blobs;
}
async function read(blob) {
  const r = await fetch(blob.url, { cache: 'no-store' });
  if (!r.ok) throw new Error('Blob unavailable');
  return r.json();
}
async function inBatches(values, fn) {
  const out = [];
  for (let i = 0; i < values.length; i += 20) out.push(...await Promise.all(values.slice(i, i + 20).map(fn)));
  return out;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.BLOB_READ_WRITE_TOKEN || !process.env.ADMIN_KEY) return res.status(503).json({ ok: false, error: 'not_configured' });
  if (!authed(req)) return res.status(401).json({ ok: false, error: 'wrong password' });
  try {
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
      if (!b || !statuses.has(b.status) || !Array.isArray(b.urls) || !b.urls.length || b.urls.length > 100 || b.urls.some(u => typeof u !== 'string')) return res.status(400).json({ ok: false, error: 'bad fields' });
      const urls = [...new Set(b.urls)];
      const known = new Set((await all('reports/')).map(x => x.url));
      if (urls.some(u => !known.has(u))) return res.status(400).json({ ok: false, error: 'unknown report' });
      const at = new Date().toISOString();
      const saved = await inBatches(urls, async url => {
        const id = digest(url);
        try {
          await put('report-status/' + id + '/' + Date.now() + '.json', JSON.stringify({ id, status: b.status, at }), { access: 'public', addRandomSuffix: true, contentType: 'application/json' });
          return { url, ok: true };
        } catch (e) { console.error('status save failed', e.message); return { url, ok: false }; }
      });
      return res.status(200).json({ ok: saved.every(x => x.ok), saved });
    }
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false, error: 'Use status updates; reports are retained.' }); }
    const [reports, events] = await Promise.all([all('reports/'), all('report-status/')]);
    const history = new Map();
    const eventData = await inBatches(events, async blob => ({ ...await read(blob), order: blob.pathname }));
    eventData.sort((a,b) => a.at.localeCompare(b.at) || a.order.localeCompare(b.order));
    for (const e of eventData) {
      if (!statuses.has(e.status) || !/^[a-f0-9]{64}$/.test(e.id)) continue;
      if (!history.has(e.id)) history.set(e.id, []);
      history.get(e.id).push({ status: e.status, at: e.at });
    }
    reports.sort((a,b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const items = await inBatches(reports, async blob => {
      const h = history.get(digest(blob.url)) || [];
      const meta = { url: blob.url, status: h.length ? h[h.length - 1].status : 'pending', history: h };
      try { return { ...await read(blob), ...meta }; }
      catch { return { qid: '?', reason: 'Unreadable report', at: blob.uploadedAt, note: 'Could not read this report. Refresh to retry.', ...meta }; }
    });
    return res.status(200).json({ ok: true, total: reports.length, items });
  } catch (e) { console.error('reports failed', e.message); return res.status(500).json({ ok: false, error: 'server error' }); }
};
