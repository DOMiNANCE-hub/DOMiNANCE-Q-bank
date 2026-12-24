// One address for the local test stack, like a Supabase project: /auth/v1 and /rest/v1. Also a mail box that keeps what the sign-in
// service sends (GET /mail?to=...), and a switch that simulates an outage (POST /down?ms=...). Test use only.
import http from 'node:http'; import net from 'node:net';
const mail = []; let down = 0, bytes = 0, calls = 0;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,PATCH', 'access-control-max-age': '600' };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'); if (q.method === 'OPTIONS') { s.writeHead(204, cors); return s.end(); }
  if (u.pathname === '/mail') { s.writeHead(200, cors); return s.end(JSON.stringify(mail.filter(m => m.to === u.searchParams.get('to')))); }
  if (u.pathname === '/down') { down = Date.now() + +u.searchParams.get('ms'); s.writeHead(200, cors); return s.end('ok'); }
  if (u.pathname === '/count') { s.writeHead(200, cors); return s.end(JSON.stringify({ bytes, calls })); }
  if (Date.now() < down) { q.socket.destroy(); return; }
  const m = /^\/(auth|rest)\/v1(\/.*)$/.exec(q.url); if (!m) { s.writeHead(404, cors); return s.end(); }
  if (q.headers.apikey !== 'local-publishable-key' && !/\/(verify|authorize|callback|health)/.test(m[2])) { s.writeHead(401, cors); return s.end('{"message":"No API key"}'); }
  const h = { ...q.headers, host: '127.0.0.1' }; if (h.authorization === 'Bearer local-publishable-key') delete h.authorization; calls++;
  const p = http.request({ host: '127.0.0.1', port: m[1] === 'auth' ? 54332 : 54333, path: m[2], method: q.method, headers: h }, r => { const o = { ...r.headers }; Object.keys(o).forEach(k => k.startsWith('access-control') && delete o[k]); s.writeHead(r.statusCode, { ...o, ...cors }); r.on('data', d => { bytes += d.length; }); r.pipe(s); });
  p.on('error', () => { s.writeHead(502, cors); s.end(); }); q.pipe(p);
}).listen(54331, '127.0.0.1');
net.createServer(c => { let to = '', data = null, buf = ''; const say = t => c.write(t + '\r\n'); say('220 test');
  c.on('error', () => {}); c.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (data !== null) { if (l === '.') { mail.push({ to, text: data.replace(/=\r?\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&') }); data = null; say('250 ok'); } else data += l + '\n'; continue; }
    if (/^RCPT TO:/i.test(l)) to = /<(.*?)>/.exec(l)[1].toLowerCase(); if (/^DATA/i.test(l)) { data = ''; say('354 go'); } else if (/^QUIT/i.test(l)) { say('221 bye'); c.end(); } else say('250 ok'); } });
}).listen(54335, '127.0.0.1');
