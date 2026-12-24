/* When a reminder may appear and what it says. Pure rules, used by the app (while it is open) and by the sender on the server
   (backend/push), so both always decide the same. Nothing here sends anything. docs/notifications.md

   prefs { on, due, streak, near, goal, at, at2, days: [0..6], from, to, pause: 0 | time | -1, week, voice, live }
   look  { v, tz, day, at, p: prefs, due: [cards due today, tomorrow ...], mist: [questions ...], near, streak, last: last study day,
           met: day the goal was reached, goal: 'text', open: 'unfinished title', topic, exam: { day, title }, voice }   written by the phone
   plan(look, now, sent) -> null or { kind, slot, day, title, body, to, until }.   sent: today's reminders of all devices [{ slot }] */
(function (root) {
  'use strict';
  const PREFS = { on: 0, due: 1, streak: 1, near: 1, goal: 1, at: '18:00', at2: '', days: [0, 1, 2, 3, 4, 5, 6], from: '22:00', to: '06:00', pause: 0, week: 1, voice: 0, live: 0 }, CAP = 2, WINDOW = 120, BUSY = 20 * 6e4, BACK = [3, 7, 14, 28];
  const mins = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : -1; };
  // The student's own clock, wherever the sender runs.
  function local(now, tz) {
    try { const o = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(now)).forEach(x => { o[x.type] = +x.value; }); const day = Date.UTC(o.year, o.month - 1, o.day) / 864e5; return { day, min: o.hour * 60 + o.minute, wd: (day + 4) % 7 }; }
    catch (e) { return local(now, 'UTC'); }
  }
  const quiet = (p, m) => { const a = mins(p.from), b = mins(p.to); return a >= 0 && b >= 0 && a !== b && (a < b ? m >= a && m < b : m >= a || m < b); };
  const paused = (p, now) => p.pause === -1 || p.pause > now, n = (k, w) => k + ' ' + w + (k === 1 ? '' : 's'), sum = l => l.reduce((a, b) => a + b, 0);
  const upTo = (l, d) => sum((l || []).slice(0, Math.max(0, d) + 1));
  // Which of the two times is open now, or -1.
  const slotAt = (p, m) => [p.at, p.at2].findIndex(x => { const s = mins(x); return s >= 0 && m >= s && m < s + WINDOW; });
  function week(look, day) { // only what is really due
    const d = day - look.day, a = l => (l || []).slice(0, d + 7), cards = sum(a(look.due)), mist = sum(a(look.mist)), exam = look.exam && look.exam.day >= day && look.exam.day <= day + 13 ? look.exam : null, bits = [];
    if (cards) bits.push(n(cards, 'card')); if (mist) bits.push(n(mist, 'question') + ' to repeat'); if (!bits.length && !exam) return null;
    return { cards, mist, exam, text: (bits.length ? 'Coming up this week: ' + bits.join(' and ') + '.' : '') + (exam ? (bits.length ? ' ' : '') + exam.title + (exam.day === day ? ' today.' : exam.day === day + 1 ? ' tomorrow.' : ' in ' + (exam.day - day) + ' days.') : '') };
  }
  const start = (cards, mist) => cards ? '#/flashcards/due/review' : mist ? '#/five' : '#/home';
  function plan(look, now, sent) {
    if (!look || !look.p) return null; const p = Object.assign({}, PREFS, look.p), t = local(now, look.tz); sent = sent || [];
    if (!p.on || paused(p, now) || !p.days.includes(t.wd) || quiet(p, t.min) || sent.length >= CAP || (look.at && now - look.at < BUSY && look.busy)) return null;
    const slot = slotAt(p, t.min); if (slot < 0 || sent.some(x => x.slot === slot) || look.met === t.day || look.last === t.day) return null; // studied today: nothing to remind of
    const d = t.day - look.day, idle = look.last == null ? 0 : t.day - look.last, cards = p.due ? upTo(look.due, d) : 0, mist = p.due ? upTo(look.mist, d) : 0, out = (kind, body, to, by) => ({ kind, slot, day: t.day, title: (p.voice && by) || 'DOMiNANCE', body, to, until: now + 3 * 36e5 });
    if (idle >= 3) { if (slot || !BACK.includes(idle)) return null; return out('back', mist ? 'Five questions you missed before are ready whenever you are.' : look.topic ? 'Five questions on ' + look.topic + ', whenever you are ready.' : 'Five questions are ready whenever you are.', '#/five', 'Agent DMC'); }
    if (t.wd === 1 && !slot && p.week) { const w = week(look, t.day); if (w) return out('week', w.text, start(cards, mist), 'Agent DMC'); }
    const l = [], near = p.near && look.near;
    if (cards || mist) l.push([cards && n(cards, 'card'), mist && n(mist, 'question')].filter(Boolean).join(' and ') + (cards + mist === 1 ? ' is' : ' are') + ' ready to review.');
    if (near) l.push(near + (near === 1 ? ' card needs' : ' cards need') + ' one more check to be Locked In.'); if (look.open && !l.length) l.push(look.open + ' is waiting where you left it.');
    if (p.streak && look.streak > 1 && idle === 1) l.push('A few minutes keeps your ' + look.streak + '-day streak going.'); if (p.goal && look.goal) l.push(look.goal);
    return l.length ? out(cards || mist ? 'due' : 'day', l.join(' '), start(cards, mist), cards && look.nova ? 'Agent NOVA' : 'Agent DMC') : null;
  }
  // The hour someone usually starts, when the last weeks agree on one. days: [{ day, hour }]
  function habit(days) { const seen = {}; days.forEach(x => { seen[x.day + ':' + x.hour] = x.hour; }); const c = Array(24).fill(0), all = new Set(days.map(x => x.day)).size; Object.values(seen).forEach(h => c[h]++); let b = -1, m = 0; c.forEach((v, h) => { const s = v + (c[h - 1] || 0) / 2 + (c[h + 1] || 0) / 2; if (v >= 4 && s > m) { m = s; b = h; } }); return b >= 0 && c[b] >= all / 3 ? b : -1; }
  root.DQNotify = { PREFS, CAP, local, plan, quiet, paused, week, habit, mins, slotAt };
})(typeof window !== 'undefined' ? window : globalThis);
