/* A small QR code maker for room links: bytes, error correction M, versions 1 to 9 (up to 180 letters). Loaded by arena.js when a room opens. */
(() => {
  'use strict';
  // for each version at level M: error correction words in a block, then the blocks as [count, data words]
  const V = [, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]]], AT = [, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
  const E = [], L = []; for (let i = 0, x = 1; i < 255; i++) { E[i] = x; L[x] = i; x <<= 1; if (x & 256) x ^= 285; } const mul = (a, b) => a && b ? E[(L[a] + L[b]) % 255] : 0;
  function ecc(data, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = g.concat(0); g.forEach((c, j) => { h[j + 1] ^= mul(c, E[i]); }); g = h; } const r = data.concat(Array(n).fill(0)); data.forEach((_, i) => { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }); return r.slice(data.length); }
  const bch = (v, g, n) => { let r = v << n; const top = x => 31 - Math.clz32(x); while (r && top(r) >= n) r ^= g << (top(r) - n); return v << n | r; };
  function make(text) {
    const b = [...new TextEncoder().encode(text)]; let v = 1, room; for (; v < 10; v++) { room = V[v].slice(1).reduce((s, x) => s + x[0] * x[1], 0); if (b.length + 2 <= room) break; } if (v > 9) throw Error('too long');
    let bits = '0100' + b.length.toString(2).padStart(8, '0') + b.map(x => x.toString(2).padStart(8, '0')).join('') + '0000'; bits = bits.slice(0, room * 8); bits += '0'.repeat((8 - bits.length % 8) % 8); const w = bits.match(/.{8}/g).map(x => parseInt(x, 2)); for (let i = 0; w.length < room; i++) w.push(i % 2 ? 17 : 236);
    const blocks = []; let at = 0; V[v].slice(1).forEach(([n, d]) => { for (let i = 0; i < n; i++) { const x = w.slice(at, at += d); blocks.push([x, ecc(x, V[v][0])]); } });
    const out = []; for (const k of [0, 1]) for (let i = 0; i < Math.max(...blocks.map(x => x[k].length)); i++) blocks.forEach(x => { if (i < x[k].length) out.push(x[k][i]); });
    const N = 17 + 4 * v, M = Array.from({ length: N }, () => Array(N).fill(null)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) M[r][c] = x ? 1 : 0; };
    [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([r, c]) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const d = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(r + i, c + j, d < 4 && d !== 2); } });
    AT[v].forEach(r => AT[v].forEach(c => { if (M[r][c] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }));
    for (let i = 8; i < N - 8; i++) { if (M[6][i] === null) set(6, i, i % 2 === 0); if (M[i][6] === null) set(i, 6, i % 2 === 0); }
    const F = Array.from({ length: N }, (_, r) => M[r].map(x => x !== null)); const mark = (r, c) => { F[r][c] = true; };
    for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); if (i < 8) { mark(8, N - 1 - i); mark(N - 1 - i, 8); } } if (v > 6) for (let i = 0; i < 18; i++) { mark(Math.floor(i / 3), N - 11 + i % 3); mark(N - 11 + i % 3, Math.floor(i / 3)); }
    let i = 0, up = true; for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let k = 0; k < N; k++) { const r = up ? N - 1 - k : k; for (const cc of [c, c - 1]) if (!F[r][cc]) { M[r][cc] = i < out.length * 8 ? out[i >> 3] >> (7 - i % 8) & 1 : 0; i++; } } up = !up; }
    const MASK = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
    const dress = m => { const Q = M.map((row, r) => row.map((x, c) => F[r][c] ? x || 0 : x ^ (MASK[m](r, c) ? 0 : 1))), f = bch(m, 1335, 10) ^ 21522, bit = i => f >> i & 1; // level M is 00
      for (let i = 0; i < 15; i++) { const [r, c] = i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i]; Q[r][c] = bit(i); if (i < 8) Q[8][N - 1 - i] = bit(i); else Q[N - 15 + i][8] = bit(i); } Q[N - 8][8] = 1;
      if (v > 6) { const f = bch(v, 7973, 12); for (let i = 0; i < 18; i++) Q[Math.floor(i / 3)][N - 11 + i % 3] = Q[N - 11 + i % 3][Math.floor(i / 3)] = f >> i & 1; } return Q; };
    const bad = Q => { let s = 0, dark = 0; const T = Q[0].map((_, c) => Q.map(r => r[c])); [Q, T].forEach(X => X.forEach(row => { let run = 1; for (let i = 1; i <= N; i++) { if (i < N && row[i] === row[i - 1]) run++; else { if (run > 4) s += run - 2; run = 1; } } const t = row.join(''); ['10111010000', '00001011101'].forEach(p => { let k = -1; while ((k = t.indexOf(p, k + 1)) >= 0) s += 40; }); })); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { dark += Q[r][c]; if (r && c && Q[r][c] === Q[r - 1][c] && Q[r][c] === Q[r][c - 1] && Q[r][c] === Q[r - 1][c - 1]) s += 3; } return s + 10 * Math.floor(Math.abs(dark / N / N - .5) * 20); };
    return MASK.map((_, m) => dress(m)).map(q => [bad(q), q]).sort((a, b) => a[0] - b[0])[0][1];
  }
  const svg = text => { const m = make(text), n = m.length + 8; return '<svg class="qr" viewBox="0 0 ' + n + ' ' + n + '" role="img" aria-label="QR code with the link to this room" shape-rendering="crispEdges"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path fill="#0b1433" d="' + m.map((row, r) => row.map((x, c) => x ? 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z' : '').join('')).join('') + '"/></svg>'; };
  window.DQQR = { make, svg };
})();
