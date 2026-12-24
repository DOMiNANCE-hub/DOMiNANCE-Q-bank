/* One pass of the sender. Run it every five minutes (docs/notifications.md): it asks who may hear something now, decides with the app's own
   rules (notify-core.js), takes one of the two places of the day, and sends to the phone used last. Without `live: true` it sends nothing. */
import '../../notify-core.js'; import { send } from './webpush.mjs';
export async function pass({ url, secret, apikey, vapid, now = Date.now(), live = false, fetch: f = fetch, log = () => {} }) {
  const N = globalThis.DQNotify, out = { seen: 0, planned: 0, sent: 0, calls: 0, failed: 0, dropped: 0, list: [] };
  const rpc = async (op, p) => { const r = await fetch(url + '/rest/v1/rpc/dq_sender', { method: 'POST', headers: { apikey: apikey || secret, Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_op: op, p: p || {} }) }); if (!r.ok) throw Error('dq_sender ' + op + ' ' + r.status); return r.json(); };
  // The newest phone first; the next one only when that address has ended. So nobody is told twice.
  async function deliver(subs, msg, o) { for (const s of subs || []) { let c = 0; try { c = await send(s, msg, vapid, { ...o, fetch: f }); } catch (e) { } if (c >= 200 && c < 300) return 'sent'; if (c === 404 || c === 410) { await rpc('gone', { id: s.id }); out.dropped++; continue; } await rpc('bad', { id: s.id }); return 'failed'; } return 'none'; }
  for (let after = null, page; !page || page.length === 200;) {
    page = await rpc('people', { now, ...(after ? { after } : {}) }); for (const x of page) {
      after = x.who; out.seen++; const t = N.local(now, x.look.tz), st = x.studied ? N.local(x.studied, x.look.tz).day : null; if (st === t.day) x.look.last = st; x.look.busy = 0; if (x.studied && now - x.studied < 20 * 6e4) continue;
      const m = N.plan(x.look, now, x.sent.filter(s => s.day === t.day)); if (!m) continue; out.planned++; out.list.push(m); if (!live) continue; if (!(await rpc('claim', { who: x.who, day: m.day, slot: m.slot, kind: m.kind })).ok) continue;
      const how = await deliver(x.subs, { title: m.title, body: m.body, to: m.to, tag: 'dq-daily', until: m.until }, { ttl: Math.max(60, Math.floor((m.until - now) / 1000)), topic: 'daily' }); if (how === 'failed') { out.failed++; await rpc('unclaim', { who: x.who, day: m.day, slot: m.slot }); } else { await rpc('done', { who: x.who, day: m.day, slot: m.slot, how }); if (how === 'sent') out.sent++; } } }
  if (live) for (const c of await rpc('calls', { now })) { const p = { ...N.PREFS, ...c.look.p }, t = N.local(now, c.look.tz); if (N.paused(p, now) || N.quiet(p, t.min)) continue; if (await deliver(c.subs, { title: c.host + ' challenges you', body: 'Tap to play now.', to: '#/arena/m/' + c.match, tag: 'dq-live', until: c.ends, live: 1 }, { ttl: Math.max(1, Math.floor((c.ends - now) / 1000)), urgent: true, topic: 'live' }) === 'sent') out.calls++; }
  if (live) await rpc('tidy'); log(JSON.stringify({ ...out, list: out.list.length })); return out;
}
// node backend/push/sender.mjs            shows what it would send. SEND=yes sends. Values come from the environment only.
if (typeof process !== 'undefined' && process.argv && process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) { const e = process.env, r = await pass({ url: e.SUPABASE_URL, secret: e.SUPABASE_SERVICE_ROLE_KEY, vapid: { public: e.VAPID_PUBLIC, private: e.VAPID_PRIVATE, contact: e.VAPID_CONTACT }, live: e.SEND === 'yes' }); console.log({ seen: r.seen, planned: r.planned, sent: r.sent, calls: r.calls, failed: r.failed, dropped: r.dropped }); }
