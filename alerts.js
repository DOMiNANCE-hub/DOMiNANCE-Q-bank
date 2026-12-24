/* Reminders on this phone: the choices, the one question we ask about them, and the address the sender uses for a closed app.
   The rules of time and wording are in notify-core.js. docs/notifications.md */
(() => {
  'use strict';
  if (!window.DQ) return; // app.js did not arrive
  const D = window.DQ, N = window.DQNotify, P = window.DQP, CC = window.DQCore, X = window.DQPilot, C = window.DQCONF || {}, { store, esc, I, toast, dayOf, plural } = D, DAY = 864e5;
  const prefs = () => Object.assign({}, N.PREFS, store.get('dq.remind', {}), { goal: P.goals().rem }), put = x => { const o = store.get('dq.remind', {}); store.set('dq.remind', Object.assign(o, x)); later(); };
  const can = () => 'Notification' in window && 'serviceWorker' in navigator, allowed = () => can() && Notification.permission === 'granted', signed = () => !!(window.DQAccount && window.DQAccount.signed()), far = () => !!(C.vapid && C.push && signed() && can() && 'PushManager' in window), rpc = (op, p) => window.DQAcct.rpc('dq_push', { p_op: op, p: p || {} });
  const year = () => (D.state().route || {}).year || store.get('dq.year', ''), today = () => dayOf(Date.now());

  /* ---------- what is coming up, written by the phone because only it knows ---------- */
  function look() {
    const t = today(), y = year(), st = P.state(), s = P.streakNow(), g = P.goals(), gn = P.goalNow(g, st.days[t], t), mist = Array(14).fill(0), days = Object.keys(st.days).map(Number).filter(d => d <= t);
    if (y) D.classCourses(y).forEach(ck => { const rec = D.recOf(ck); D.mistakeIds(ck).forEach(id => { const i = Math.max(0, rec[id].due - t); if (i < 14) mist[i]++; }); });
    const sem = window.DQProg && window.DQProg.semDates ? window.DQProg.semDates(y) : null, ev = P.events().slice().reverse().find(e => e.k === 'a' && e.ck), d = ev && D.state().cache[ev.ck], tp = d && d.topics.find(z => z.id === P.topicOf(ev)), open = y ? D.unfinished(y)[0] : null;
    return { v: 1, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', day: t, at: Date.now(), p: prefs(), due: CC.dueByDay(14), mist, near: CC.nearLock(), streak: s.now, last: days.length ? Math.max(...days) : null, met: gn.any ? t : 0, goal: gn.on && !gn.any ? 'Today’s goal: ' + gn.list.map(z => z.need + ' ' + z.unit).join(' or ') + '.' : '', open: open ? open.title : '', topic: tp ? tp.title : '', exam: sem && sem[1] >= t ? { day: sem[1], title: 'The semester ends' } : null, nova: P.agents().nova.on && !store.get('dq.novaoff', 0) ? 1 : 0, busy: D.state().attempt && !document.hidden ? 1 : 0 };
  }

  const reg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(Error('No worker')), 5000))]); // without the offline worker there is nothing to wait for

  /* ---------- this phone's address ---------- */
  const key = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function join() { if (!far() || !allowed()) return false; try { const r = await reg(); let s = await r.pushManager.getSubscription(); if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(C.vapid) }); const a = await rpc('on', { sub: s.toJSON(), look: look() }); if (a.err) return false; X.raw.set('dqp.push.' + X.who, String(Date.now())); return true; } catch (e) { return false; } }
  async function leave() { X.raw.del('dqp.push.' + X.who); try { const r = await reg(), s = await r.pushManager.getSubscription(); if (!s) return; if (signed()) await rpc('off', { endpoint: s.endpoint }).catch(() => 0); await s.unsubscribe(); } catch (e) { } }
  const joined = () => far() && !!X.raw.get('dqp.push.' + X.who);
  let lt = 0; const later = () => { clearTimeout(lt); lt = setTimeout(tell, 1500); }; // the sender works from the last outlook of any device
  function tell() { if (joined() || (far() && prefs().on)) return rpc('look', { look: look() }).catch(() => 0); }

  /* ---------- while the app is open in the background ---------- */
  async function tick() {
    if (!document.hidden || !allowed() || !prefs().on || joined()) return; const t = today(), mine = store.get('dq.remindday', 0), log = mine && mine.day === t ? mine : { day: t, sent: [] }, l = look(); l.busy = 0; const m = N.plan(l, Date.now(), log.sent); if (!m) return;
    if (signed() && C.push) { try { if (!(await rpc('slot', { day: m.day, slot: m.slot, kind: m.kind })).ok) { log.sent.push({ slot: m.slot }); store.set('dq.remindday', log); return; } } catch (e) { return; } } // another device had this one
    log.sent.push({ slot: m.slot }); store.set('dq.remindday', log);
    try { await (await reg()).showNotification(m.title, { body: m.body, tag: 'dq-daily', icon: './icons/icon-192.png', data: { to: m.to } }); } catch (e) { log.sent.pop(); store.set('dq.remindday', log); }
  }

  /* ---------- the one question, after real study and never beside another one ---------- */
  function ready() { const st = P.state(), days = Object.keys(st.days).length; return can() && Notification.permission === 'default' && !prefs().on && !store.get('dq.askedpush', 0) && days >= 2 && !document.getElementById('dqinstall'); }
  const card = () => ready() && D.mayAsk('push') ? '<section class="goalask"><b>A reminder when cards are due?</b><p>One a day at most, at the time you choose, and never at night. You can stop it at any time.</p><div class="acts"><button class="btn primary" data-a="al-yes">Remind me</button><button class="btn" data-a="al-no">Not now</button></div></section>' : '';
  async function turnOn() { let ok = can() ? Notification.permission : 'denied'; if (ok === 'default') try { ok = await Notification.requestPermission(); } catch (e) { } store.set('dq.askedpush', Date.now()); if (ok !== 'granted') { toast('Your device did not allow it. Everything still shows in the bell.'); return false; } put({ on: 1 }); if (far()) await join(); return true; }

  /* ---------- settings ---------- */
  const box = (k, l, s, on, off) => '<label' + (off ? ' class="off"' : '') + '><span><b>' + l + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span><input type="checkbox" role="switch" data-al="' + k + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + '></label>', time = (k, l) => '<label class="tm"><span><b>' + l + '</b></span><input type="time" data-al="' + k + '" value="' + esc(prefs()[k]) + '"></label>';
  const usual = () => { const t = today(); return N.habit(P.events().filter(e => e.t && t - dayOf(e.t) < 28).map(e => ({ day: dayOf(e.t), hour: new Date(e.t).getHours() }))); }, hh = h => String(h).padStart(2, '0') + ':00';
  const until = p => p.pause === -1 ? 'Paused until you turn it on again' : p.pause > Date.now() ? 'Paused until ' + new Date(p.pause).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  function settings() {
    const p = prefs(), off = !p.on, stop = until(p), h = usual(), deny = can() && Notification.permission === 'denied', line = !can() ? 'This browser cannot show notifications.' : deny ? 'Notifications are blocked for this site. Allow them in your browser’s settings first. The bell keeps working.' : allowed() ? 'Allowed on this device' : 'Your phone asks for permission when you turn this on.';
    return '<h2>Messages on this device</h2><div class="swrow list">' + box('on', 'Remind me', line, p.on && allowed(), !can() || deny) + '</div>' + (off ? '' :
      (h >= 0 && hh(h) !== p.at && hh(h) !== p.at2 && !N.quiet(p, h * 60) ? '<section class="goalask"><b>You usually study around ' + hh(h) + '</b><p>Use it as your reminder time?</p><div class="acts"><button class="btn primary" data-a="al-time" data-v="' + hh(h) + '">Use ' + hh(h) + '</button></div></section>' : '') +
      (stop ? '<p class="banner soft" role="status">' + stop + '. <button class="linkbtn" data-a="al-pause" data-v="0">Start again</button></p>' : '') + '<div class="swrow list">' + time('at', 'First reminder') + (p.at2 ? time('at2', 'Second reminder') : '') + '</div><p>' + (p.at2 ? '<button class="linkbtn" data-a="al-one">Only one a day</button>' : '<button class="linkbtn" data-a="al-two">Add a second time</button>') + '</p>' +
      '<div class="field"><span class="lbl">Days</span><div class="chips days" role="group" aria-label="Days">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button class="chip" data-a="al-day" data-v="' + d + '" aria-pressed="' + p.days.includes(d) + '" aria-label="' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d] + '">' + 'SMTWTFS'[d] + '</button>').join('') + '</div></div>' +
      '<h2>What it may say</h2><div class="swrow list">' + box('due', 'Cards and questions due', '', p.due) + box('streak', 'My streak', '', p.streak) + box('near', 'Nearly Locked In', '', p.near) + box('goal', 'Daily goal', P.goals().on ? '' : 'You have no daily goal yet', P.goals().rem, !P.goals().on) + box('week', 'What is coming up, on Mondays', '', p.week) + box('voice', 'From Agent DMC and Agent NOVA', P.agents().nova.on ? '' : 'Agent NOVA joins when she is unlocked', p.voice) + (signed() && C.arena && far() ? box('live', 'Live challenges from friends', 'At once, and not counted as reminders', p.live) : '') + '</div>' +
      '<h2>Pause</h2><div class="seg three"><button data-a="al-pause" data-v="1">One day</button><button data-a="al-pause" data-v="7">One week</button><button data-a="al-pause" data-v="-1" aria-pressed="' + (p.pause === -1) + '">Until I say</button></div>' +
      '<p class="empty">Two reminders a day at most, on all your devices together, and none once you have studied that day.</p>') + (joined() ? '' : '<p class="banner soft">' + (far() ? 'Messages can also arrive while DOMiNANCE is closed. Turn the switch off and on again to set that up.' : signed() || !C.vapid ? 'For now a message can only appear while DOMiNANCE is open on this phone, even in the background.' : 'Without an account a message can only appear while DOMiNANCE is open on this phone, even in the background.') + '</p>');
  }
  async function click(act, el) {
    const v = el.dataset.v, p = prefs();
    if (act === 'al-yes') { if (await turnOn()) toast('We will remind you from ' + prefs().at); } else if (act === 'al-no') store.set('dq.askedpush', Date.now()); else if (act === 'al-time') put({ at: v }); else if (act === 'al-two') put({ at2: p.at === '07:00' ? '18:00' : '07:00' }); else if (act === 'al-one') put({ at2: '' });
    else if (act === 'al-day') { const d = p.days.includes(+v) ? p.days.filter(x => x !== +v) : p.days.concat(+v); if (!d.length) { toast('Keep one day, or pause instead'); return; } put({ days: d }); } else if (act === 'al-pause') put({ pause: +v > 0 ? Date.now() + +v * DAY : +v });
    D.render();
  }
  async function change(t) {
    const k = t.dataset.al; if (k === 'on') { if (t.checked) await turnOn(); else { put({ on: 0 }); await leave(); } } else if (k === 'goal') { const g = P.goals(); delete g.set; store.set('dq.goals', Object.assign(g, { rem: t.checked ? 1 : 0 })); later(); }
    else if (t.type === 'time') { const v = t.value || N.PREFS[k] || '18:00', x = Object.assign(prefs(), { [k]: v }); if (/^at/.test(k) && N.quiet(x, N.mins(v))) toast('That time is inside your quiet hours, so nothing would appear'); put({ [k]: v }); } else put({ [k]: t.checked ? 1 : 0 });
    D.render();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { tick(); if (joined()) tell(); } }); setInterval(tick, 6e4);
  // A new address, an account that has changed or a week gone by: say again where this phone is.
  setTimeout(() => { if (prefs().on && far() && allowed() && (!joined() || Date.now() - +X.raw.get('dqp.push.' + X.who) > 7 * DAY)) join(); }, 6000);
  window.DQAlerts = { set: put, settings, click, change, card, look, tick, join, leave, joined, prefs };
})();
