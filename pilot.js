/* The pilot's own storage. Loaded before everything else, in the app and in the reader.
   Whatever the app or the reader saves goes under "p1.<owner>|", where owner is guest or the account that is signed in. So:
   - everyone starts fresh. Records from before the pilot (dq.*, dom-*) stay exactly where they are and nothing reads them;
   - two accounts on one phone never see each other's study, saved sessions, unsent changes or pictures;
   - the rest of the code keeps its own names and knows nothing about this.
   Names that start with "dqp." belong to this layer and to acct-core.js: who is signed in, the session, what still has to be sent.
   docs/accounts.md */
(() => {
  'use strict';
  if (window.DQPilot || window.DQSAMPLE) return; // sample mode has a store of its own
  // The service address and the publishable key are public by design. Empty: no accounts, no Arena, guests study as usual.
  const CONF = window.DQCONF = Object.assign({ api: '', key: '', vapid: '', google: false, email: true, arena: true, ranked: true, seasons: true, custom: true, events: true, share: true, push: true }, window.DQCONF);
  if (/[?&]staff=1\b/.test(location.search)) CONF.api = '';
  const SP = Storage.prototype, real = { get: SP.getItem, set: SP.setItem, del: SP.removeItem, key: SP.key, len: Object.getOwnPropertyDescriptor(SP, 'length').get, clear: SP.clear };
  let ls, ss; try { ls = window.localStorage; ss = window.sessionStorage; } catch (e) { return; }
  const raw = { get: k => { try { return real.get.call(ls, k); } catch (e) { return null; } }, set: (k, v) => real.set.call(ls, k, v), del: k => { try { real.del.call(ls, k); } catch (e) { } }, keys: p => { const l = [], n = real.len.call(ls); for (let i = 0; i < n; i++) { const k = real.key.call(ls, i); if (k && k.indexOf(p) === 0) l.push(k); } return l; } };
  const staff = /[?&]staff=1\b/.test(location.search); // the staff portal's preview: a store of its own, no account, nothing sent
  const who = staff ? 'staff' : raw.get('dqp.who') || 'guest', guest = staff || who === 'guest', pre = 'p1.' + who + '|', ours = s => s === ls || s === ss, own = k => (k = String(k), k.indexOf('dqp.') === 0 ? k : pre + k);
  // These never leave the phone: keys to other doors, half-written things, and what is worked out again on each device.
  const STAY = /^dq\.(admin|report|sample|pg$|pgbase$|ev\.|fcjournal$|fcundo$|nav$|live$|install|packs|sound$|remindday$|fcdraft$|cardinbox|intro$|splash$|lastresult$|fcshown|goalskip$|lvl$|marks)|^dom-(lamla|offline|install)/;
  const travels = k => /^(dq|dom)[.-]/.test(k) && !STAY.test(k);
  let quiet = 0, onchange = null;
  const touched = k => { if (quiet || guest) return; const ev = k.indexOf('dq.ev.') === 0; if (!ev && !travels(k)) return; try { real.set.call(ls, 'dqp.d.' + who + '|' + k, '1'); } catch (e) { } if (onchange) onchange(k); };
  let list = null; const names = s => { if (list && list.s === s && list.n === real.len.call(s) && Date.now() - list.t < 40) return list.l; const l = [], n = real.len.call(s); for (let i = 0; i < n; i++) { const k = real.key.call(s, i); if (k && k.indexOf(pre) === 0) l.push(k.slice(pre.length)); } list = { s, n, l, t: Date.now() }; return l; };
  SP.getItem = function (k) { return real.get.call(this, ours(this) ? own(k) : k); };
  SP.setItem = function (k, v) { if (!ours(this)) return real.set.call(this, k, v); v = String(v); const id = own(k), was = this === ls && !quiet && !guest ? real.get.call(this, id) : null; list = null; real.set.call(this, id, v); if (this === ls && was !== v) touched(String(k)); };
  SP.removeItem = function (k) { if (!ours(this)) return real.del.call(this, k); const id = own(k), had = this === ls && real.get.call(this, id) != null; list = null; real.del.call(this, id); if (had) touched(String(k)); };
  SP.key = function (i) { if (!ours(this)) return real.key.call(this, i); const l = names(this); return i < l.length ? l[i] : null; };
  Object.defineProperty(SP, 'length', { configurable: true, enumerable: true, get() { return ours(this) ? names(this).length : real.len.call(this); } });
  SP.clear = function () { if (!ours(this)) return real.clear.call(this); names(this).slice().forEach(k => this.removeItem(k)); };
  // Pictures and saved decks: one database for each owner.
  const DB = o => 'p1.' + o + '.dq-cards';
  if (window.IDBFactory) { const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n) { const a = [].slice.call(arguments); if (n === 'dq-cards') a[0] = DB(who); return open.apply(this, a); }; }
  window.DQPilot = {
    who, raw, pre, travels, DB, guest, staff,
    /* Runs fn without marking anything as changed: for what has just come from the server. */
    quietly(fn) { quiet++; try { return fn(); } finally { quiet--; } },
    unsent: () => raw.keys('dqp.d.' + who + '|dq.ev.').length > 0,
    listen(fn) { onchange = fn; },
    dropped(ids) { if (!guest) ids.forEach(id => { try { raw.set('dqp.x.' + who + '|' + id, '1'); } catch (e) { } }); },
    use(o) { raw.set('dqp.who', o); try { ['dq.nav', 'dq.live', 'dq.lastresult'].forEach(k => real.del.call(ss, 'p1.' + o + '|' + k)); } catch (e) { } }, // the page must be loaded again after this
    wipe(o) { raw.keys('p1.' + o + '|').concat(raw.keys('dqp.d.' + o + '|'), raw.keys('dqp.x.' + o + '|'), raw.keys('dqp.b.' + o + '|'), raw.keys('dqp.a.' + o + '|'), ['dqp.s.' + o, 'dqp.c.' + o]).forEach(raw.del); try { for (let i = real.len.call(ss) - 1; i >= 0; i--) { const k = real.key.call(ss, i); if (k && k.indexOf('p1.' + o + '|') === 0) real.del.call(ss, k); } } catch (e) { } return new Promise(ok => { try { const q = indexedDB.deleteDatabase(DB(o)); q.onsuccess = q.onerror = q.onblocked = () => ok(); setTimeout(ok, 1500); } catch (e) { ok(); } }); }
  };
})();
