// A phone for tests: the app's own files (pilot, fc-core, pg-core, acct-core) in a box with their own storage, talking to the real local stack.
import fs from 'node:fs'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process'; import { webcrypto } from 'node:crypto';
export const URL0 = process.env.DQ_API || 'http://127.0.0.1:54331', KEY = 'local-publishable-key', root = new URL('../../', import.meta.url).pathname;
const code = ['fc-core.js', 'pg-core.js', 'acct-core.js'].map(f => [f, fs.readFileSync(root + f, 'utf8')]), pilot = fs.readFileSync(root + 'pilot.js', 'utf8');
export const sql = q => execFileSync('psql', ['-h', '127.0.0.1', '-p', '54330', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atc', q], { encoding: 'utf8' }).trim();
export const mail = async to => { for (let i = 0; i < 40; i++) { const l = await (await fetch(URL0 + '/mail?to=' + encodeURIComponent(to))).json(); if (l.length) return l; await new Promise(r => setTimeout(r, 100)); } throw Error('no mail for ' + to); };
export const linkIn = m => /https?:\/\/[^\s"<>]+\/verify\?[^\s"<>]+/.exec(m.text)[0];
export const wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0; export const address = (p = 's') => `${p}${Date.now().toString(36)}${++n}@example.com`;
export class Phone {
  constructor() { this.mem = new Map(); this.ses = new Map(); this.net = true; this.lose = 0; this.offset = 0; this.open(); }
  open(url) { // like loading the page
    const me = this, map = new Map(); class Storage { get length() { return map.get(this).size; } getItem(k) { const m = map.get(this); return m.has(String(k)) ? m.get(String(k)) : null; } setItem(k, v) { map.get(this).set(String(k), String(v)); } removeItem(k) { map.get(this).delete(String(k)); } key(i) { return [...map.get(this).keys()][i] ?? null; } clear() { map.get(this).clear(); } }
    const localStorage = new Storage(), sessionStorage = new Storage(); map.set(localStorage, this.mem); map.set(sessionStorage, this.ses);
    class D extends Date { constructor(...a) { a.length ? super(...a) : super(Date.now() + me.offset); } static now() { return Date.now() + me.offset; } getTimezoneOffset() { return 0; } }
    const at = new URL(url || 'http://127.0.0.1:54340/'), location = { origin: at.origin, pathname: at.pathname, hash: at.hash, search: at.search, set href(u) { me.went = u; } };
    // lose: the server does the work, the answer never arrives
    const fetchIt = async (u, o) => { if (!me.net) throw TypeError('offline'); const r = await fetch(u, o); if (me.lose > 0 && /rpc\/dq_sync/.test(u)) { me.lose--; throw TypeError('lost'); } return r; };
    const w = { localStorage, sessionStorage, DQCONF: { api: URL0, key: KEY }, dispatchEvent() { }, addEventListener() { }, navigator: {} };
    const box = vm.createContext({ window: w, Storage, localStorage, sessionStorage, Date: D, Math, JSON, console, CustomEvent: class { }, Intl, URL, URLSearchParams, fetch: fetchIt, location, history: { replaceState() { location.hash = ''; location.search = ''; } }, navigator: {}, crypto: webcrypto, TextEncoder, btoa, setTimeout, clearTimeout, Object, Uint8Array });
    vm.runInContext(pilot, box); w.DQPilot = w.DQPilot || box.DQPilot; code.forEach(([f, c]) => vm.runInContext(c, box, { filename: f })); this.w = w; this.box = box; this.ls = localStorage; return this;
  }
  get A() { return this.w.DQAcct; } get P() { return this.w.DQP; } get X() { return this.w.DQPilot; }
  get(k) { const v = this.ls.getItem(k); return v == null ? null : JSON.parse(v); } set(k, v) { if (v === undefined) this.ls.removeItem(k); else this.ls.setItem(k, JSON.stringify(v)); return this; }
  async register(email, password = 'correct horse') { const r = await this.A.signUp(email, password); if (r.wait) { const v = await fetch(linkIn((await mail(email)).at(-1)), { redirect: 'manual' }); this.open(v.headers.get('location')); await this.A.arrived(); } return this.enter(); }
  async login(email, password = 'correct horse') { await this.A.signIn(email, password); return this.enter(); }
  async enter() { this.X.use(this.A.uid()); this.open(); return this.A.rpc('dq_me'); }
  answer(q, ok, o) { const e = Object.assign({ k: 'a', ses: 's' + Math.random().toString(36).slice(2), q, ck: 'hb2/physiology', tp: 'cvs', md: 'go', out: ok ? 1 : 0, secs: 20 }, o); const rec = this.get('dq.rec.' + e.ck) || {}, r = rec[q] = rec[q] || { n: 0, c: 0 }; r.n++; r.c += e.out; r.ok = e.out; r.at = Date.now() + this.offset; const d = this.get('dq.days') || {}, t = Math.floor((Date.now() + this.offset) / 864e5); d[t] = (d[t] || 0) + 1; this.P.record([e], { ['dq.rec.' + e.ck]: rec, 'dq.days': d }); return e; }
}
