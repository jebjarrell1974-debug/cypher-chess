// Cypher Chess rules and bot. Standard chess on 8x8, plus terrain squares nothing can enter or slide through.
// Works in a page, a Web Worker and Node. Squares: 0 = a1, 7 = h1, 63 = h8. Pieces: +white, -black.
(function (root) {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLOCK = 99;
  const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const jump = ds => Array.from({ length: 64 }, (_, s) => ds.map(([x, y]) => [(s & 7) + x, (s >> 3) + y]).filter(([f, r]) => f >= 0 && f < 8 && r >= 0 && r < 8).map(([f, r]) => r * 8 + f));
  const rays = ds => Array.from({ length: 64 }, (_, s) => ds.map(([x, y]) => { const o = []; let f = (s & 7) + x, r = (s >> 3) + y; while (f >= 0 && f < 8 && r >= 0 && r < 8) { o.push(r * 8 + f); f += x; r += y; } return o; }));
  const NJ = jump(KNIGHT), KJ = jump(DIAG.concat(ORTH)), DR = rays(DIAG), OR = rays(ORTH), AR = DR.map((d, i) => d.concat(OR[i]));
  const RIGHTS = new Uint8Array(64).fill(15); RIGHTS[4] = 12; RIGHTS[7] = 14; RIGHTS[0] = 13; RIGHTS[60] = 3; RIGHTS[63] = 11; RIGHTS[56] = 7;

  const from = m => m & 63, to = m => (m >> 6) & 63, promo = m => (m >> 12) & 7, flag = m => m >> 15; // flag: 1 en passant, 2 castle, 4 double step
  const mk = (f, t, p, g) => f | (t << 6) | (p << 12) | (g << 15);

  function start(blocks) {
    const back = [R, N, B, Q, K, B, N, R], b = new Int8Array(64);
    for (let f = 0; f < 8; f++) { b[f] = back[f]; b[8 + f] = P; b[48 + f] = -P; b[56 + f] = -back[f]; }
    for (const s of blocks || []) b[s] = BLOCK;
    return { b, c: 1, cr: 15, ep: -1, hm: 0 };
  }
  function fromFen(fen) {
    const [rows, c, cr, ep, hm] = fen.split(' '), b = new Int8Array(64);
    rows.split('/').forEach((row, i) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { const k = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1; b[(7 - i) * 8 + f++] = ch === '#' ? BLOCK : ch < 'a' ? k : -k; } } });
    return { b, c: c === 'b' ? -1 : 1, cr: ['K', 'Q', 'k', 'q'].reduce((a, x, i) => a | (cr.includes(x) ? 1 << i : 0), 0), ep: ep && ep !== '-' ? (ep.charCodeAt(1) - 49) * 8 + ep.charCodeAt(0) - 97 : -1, hm: +hm || 0 };
  }
  // Is square s attacked by colour c?
  function attacked(b, s, c) {
    const f = s & 7, below = s - 8 * c;
    if (below >= 0 && below < 64) { if (f > 0 && b[below - 1] === c) return true; if (f < 7 && b[below + 1] === c) return true; }
    for (const t of NJ[s]) if (b[t] === N * c) return true;
    for (const t of KJ[s]) if (b[t] === K * c) return true;
    for (const ray of DR[s]) for (const t of ray) { const q = b[t]; if (q) { if (q !== BLOCK && (q === B * c || q === Q * c)) return true; break; } }
    for (const ray of OR[s]) for (const t of ray) { const q = b[t]; if (q) { if (q !== BLOCK && (q === R * c || q === Q * c)) return true; break; } }
    return false;
  }
  const king = (b, c) => b.indexOf(K * c);
  const inCheck = (p, c = p.c) => attacked(p.b, king(p.b, c), -c);

  function pseudo(p, capsOnly) {
    const { b, c } = p, m = [];
    const pawn = (f, t, g) => { const r = t >> 3; if (r === 0 || r === 7) { m.push(mk(f, t, Q, g)); if (!capsOnly) m.push(mk(f, t, N, g), mk(f, t, R, g), mk(f, t, B, g)); } else m.push(mk(f, t, 0, g)); };
    for (let s = 0; s < 64; s++) {
      const q = b[s]; if (!q || q === BLOCK || q * c < 0) continue;
      const k = q * c;
      if (k === P) {
        const o = s + 8 * c, f = s & 7;
        if (b[o] === 0) {
          const last = (o >> 3) % 7 === 0;
          if (!capsOnly || last) pawn(s, o, 0);
          if (!capsOnly && (s >> 3) === (c > 0 ? 1 : 6) && b[o + 8 * c] === 0) m.push(mk(s, o + 8 * c, 0, 4));
        }
        for (const e of [-1, 1]) if (f + e >= 0 && f + e < 8) { const t = o + e, v = b[t]; if (v && v !== BLOCK && v * c < 0) pawn(s, t, 0); else if (t === p.ep && !v) m.push(mk(s, t, 0, 1)); }
      } else if (k === N || k === K) {
        for (const t of (k === N ? NJ : KJ)[s]) { const v = b[t]; if (v === 0 ? !capsOnly : v !== BLOCK && v * c < 0) m.push(mk(s, t, 0, 0)); }
      } else for (const ray of (k === B ? DR : k === R ? OR : AR)[s]) for (const t of ray) { const v = b[t]; if (v === 0) { if (!capsOnly) m.push(mk(s, t, 0, 0)); continue; } if (v !== BLOCK && v * c < 0) m.push(mk(s, t, 0, 0)); break; }
    }
    if (!capsOnly) {
      const h = c > 0 ? 0 : 56, cr = c > 0 ? p.cr & 3 : p.cr >> 2;
      if (cr && b[h + 4] === K * c && !attacked(b, h + 4, -c)) {
        if (cr & 1 && b[h + 7] === R * c && !b[h + 5] && !b[h + 6] && !attacked(b, h + 5, -c)) m.push(mk(h + 4, h + 6, 0, 2));
        if (cr & 2 && b[h] === R * c && !b[h + 1] && !b[h + 2] && !b[h + 3] && !attacked(b, h + 3, -c)) m.push(mk(h + 4, h + 2, 0, 2));
      }
    }
    return m;
  }
  function make(p, m) {
    const f = from(m), t = to(m), g = flag(m), b = p.b, c = p.c, q = b[f], u = { v: b[t], q, cr: p.cr, ep: p.ep, hm: p.hm };
    b[t] = promo(m) ? promo(m) * c : q; b[f] = 0;
    if (g === 1) b[t - 8 * c] = 0;
    if (g === 2) { const k = t & 4 ? [t + 1, t - 1] : [t - 2, t + 1]; b[k[1]] = b[k[0]]; b[k[0]] = 0; }
    p.cr &= RIGHTS[f] & RIGHTS[t]; p.ep = g === 4 ? f + 8 * c : -1;
    p.hm = u.v || q === c ? 0 : p.hm + 1; p.c = -c; return u;
  }
  function unmake(p, m, u) {
    const f = from(m), t = to(m), g = flag(m), b = p.b; p.c = -p.c;
    b[f] = u.q; b[t] = u.v;
    if (g === 1) b[t - 8 * p.c] = -p.c;
    if (g === 2) { const k = t & 4 ? [t + 1, t - 1] : [t - 2, t + 1]; b[k[0]] = b[k[1]]; b[k[1]] = 0; }
    p.cr = u.cr; p.ep = u.ep; p.hm = u.hm;
  }
  function legal(p) { const c = p.c; return pseudo(p).filter(m => { const u = make(p, m), ok = !attacked(p.b, king(p.b, c), -c); unmake(p, m, u); return ok; }); }
  function perft(p, d) { if (!d) return 1; let n = 0; for (const m of legal(p)) { if (d === 1) { n++; continue; } const u = make(p, m); n += perft(p, d - 1); unmake(p, m, u); } return n; }
  // En passant only counts towards a repeated position when it can actually be played.
  const key = p => p.b.join('') + p.c + '|' + p.cr + '|' + (p.ep >= 0 && legal(p).some(m => flag(m) === 1) ? p.ep : '-');
  // Only bare kings, or a king and one minor piece, can never checkmate.
  function bare(b) { let minor = 0; for (const q of b) { const a = Math.abs(q); if (!q || q === BLOCK || a === K) continue; if (a === N || a === B) minor++; else return false; } return minor < 2; }
  function result(p, seen) {
    if (!legal(p).length) return inCheck(p) ? { over: 'checkmate', winner: -p.c } : { over: 'stalemate', winner: 0 };
    if (bare(p.b)) return { over: 'not enough pieces left to checkmate', winner: 0 };
    if (p.hm >= 100) return { over: 'fifty moves without a capture or pawn move', winner: 0 };
    if (seen && seen[key(p)] >= 3) return { over: 'the same position three times', winner: 0 };
    return null;
  }

  // ---- Bot ----
  const VAL = [0, 100, 320, 330, 500, 900, 0], MATE = 30000;
  function evaluate(p) {
    const b = p.b; let mat = 0, e = 0;
    for (const q of b) if (q && q !== BLOCK) { const a = Math.abs(q); if (a !== K && a !== P) mat += VAL[a]; }
    const end = mat < 2600, wk = king(b, 1), bk = king(b, -1);
    for (let s = 0; s < 64; s++) {
      const q = b[s]; if (!q || q === BLOCK) continue;
      const a = Math.abs(q), c = q > 0 ? 1 : -1, f = s & 7, r = c > 0 ? s >> 3 : 7 - (s >> 3), cen = 7 - Math.abs(2 * f - 7) / 2 - Math.abs(2 * r - 7) / 2;
      let v = VAL[a];
      if (a === P) { v += r * (end ? 14 : 4) + (f > 1 && f < 6 ? r * 4 : 0); const o = s + 8 * c; if (b[o] === BLOCK) v -= 25; }
      else if (a === N) v += cen * 7 - 20; else if (a === B) v += cen * 4 + (r ? 8 : 0); else if (a === R) v += r === 6 ? 20 : cen; else if (a === Q) v += cen * 2;
      else v += end ? cen * 6 : (r ? -35 * r : 0) + (f < 3 || f > 5 ? 25 : 0);
      e += c * v;
    }
    if (end && Math.abs(e) > 300) { const lose = e > 0 ? bk : wk, d = Math.max(Math.abs((wk & 7) - (bk & 7)), Math.abs((wk >> 3) - (bk >> 3))); const edge = Math.abs(2 * (lose & 7) - 7) + Math.abs(2 * (lose >> 3) - 7); e += Math.sign(e) * (edge * 6 + (7 - d) * 8); }
    return e * p.c;
  }
  let nodes = 0, stopAt = 0; const hist = new Int32Array(4096);
  function order(p, ms) { const b = p.b; const s = new Map(); for (const m of ms) { const v = b[to(m)]; s.set(m, v ? 1e6 + VAL[Math.abs(v)] * 10 - Math.abs(b[from(m)]) : promo(m) ? 9e5 + promo(m) : hist[m & 4095]); } return ms.sort((x, y) => s.get(y) - s.get(x)); }
  function search(p, d, A, Z, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > stopAt) throw 'time';
    const c = p.c, chk = inCheck(p); if (chk && ply < 24) d = Math.max(d, 0) + 1;
    let best = -MATE + ply;
    if (d <= 0) { best = evaluate(p); if (best >= Z || ply > 40) return best; if (best > A) A = best; }
    else if (p.hm >= 100) return 0;
    let any = false;
    for (const m of order(p, pseudo(p, d <= 0))) {
      const u = make(p, m); if (attacked(p.b, king(p.b, c), -c)) { unmake(p, m, u); continue; }
      any = true; let v; try { v = -search(p, d - 1, -Z, -A, ply + 1); } finally { unmake(p, m, u); }
      if (v > best) best = v; if (v > A) A = v;
      if (A >= Z) { if (d > 0 && !u.v) hist[m & 4095] += d * d; break; }
    }
    return d > 0 && !any ? (chk ? -MATE + ply : 0) : best;
  }
  const LEVELS = { easy: { depth: 1, ms: 300, noise: 170, slip: .3 }, medium: { depth: 2, ms: 700, noise: 35 }, hard: { depth: 12, ms: 1500, noise: 6 } };
  function think(p, level, seen, rnd = Math.random) {
    const L = LEVELS[level] || LEVELS.medium; let ms = legal(p); if (ms.length < 2) return ms[0];
    if (L.slip && rnd() < L.slip) return ms[rnd() * ms.length | 0]; // the easy bot sometimes plays without looking
    const noise = new Map(ms.map(m => [m, rnd() * L.noise])); const rep = new Set();
    for (const m of ms) { const u = make(p, m); if (seen && seen[key(p)]) rep.add(m); unmake(p, m, u); }
    nodes = 0; stopAt = Date.now() + L.ms; hist.fill(0); let pick = ms[0];
    try {
      for (let d = 1; d <= L.depth; d++) {
        let top = -1e9, cur = ms[0]; const sc = new Map();
        for (const m of ms) {
          const u = make(p, m); let v; try { v = rep.has(m) ? 0 : -search(p, d - 1, -MATE * 2, -(top - L.noise - 1), 1) + noise.get(m); } finally { unmake(p, m, u); }
          sc.set(m, v); if (v > top) { top = v; cur = m; }
        }
        pick = cur; ms.sort((x, y) => sc.get(y) - sc.get(x)); if (top > MATE - 100) break;
      }
    } catch (e) { if (e !== 'time') throw e; }
    return pick;
  }
  root.Cypher = { BLOCK, start, fromFen, legal, make, unmake, inCheck, king, key, result, perft, think, from, to, promo, flag };
  if (typeof module !== 'undefined') module.exports = root.Cypher;
  // Worker use: post {pos, level, seen}, get a move back.
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) root.onmessage = e => { const p = e.data.pos; p.b = Int8Array.from(p.b); root.postMessage({ id: e.data.id, move: think(p, e.data.level, e.data.seen) }); };
})(typeof self !== 'undefined' ? self : globalThis);
