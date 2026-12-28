{
  const C = Cypher, A = Army, $ = id => document.getElementById(id), sheet = $('sheet'), SAVE = 'cypher-chess-v1';
  const KIND = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'], BOTS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  let store = { army: A.fresh(), land: 0, wins: 0, losses: 0, draws: 0, spot: 'wood', bot: 'easy', game: null };
  try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && Array.isArray(s.army) && s.army.length === 16) store = { ...store, ...s }; } catch {}
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch {} };
  const land = id => WORLD.find(w => w.id === id) || WORLD[0];
  let g = null, sel = -1, busy = false, turn = 0; // turn counts matches, so a late bot reply is ignored

  // ---- bot, off the main thread when the browser allows it ----
  let worker = null, waiting = null, ask = 0;
  try { worker = new Worker('js/engine.js'); worker.onmessage = e => { if (waiting && e.data.id === waiting.id) { const w = waiting; waiting = null; w.ok(e.data.move); } }; worker.onerror = () => { worker = null; if (waiting) { const w = waiting; waiting = null; w.ok(w.local()); } }; } catch { worker = null; }
  const botMove = () => new Promise(ok => { const local = () => C.think(g.pos, g.bot, g.seen); if (!worker) return setTimeout(() => ok(local()), 60); waiting = { id: ++ask, ok, local }; worker.postMessage({ id: ask, pos: { ...g.pos, b: Array.from(g.pos.b) }, level: g.bot, seen: g.seen }); });

  // ---- match state ----
  function setup(w, bot, moves) {
    g = { w, bot, pos: C.start(w.blocks), ids: new Int16Array(64).fill(-1), seen: {}, moves: [], obj: {}, last: null, plies: 0 };
    for (let s = 0; s < 16; s++) { g.ids[s] = s; g.ids[s + 48] = s < 8 ? 16 + s + 8 : 16 + s - 8; }
    g.seen[C.key(g.pos)] = 1;
    for (const m of moves || []) { if (!C.legal(g.pos).includes(m)) break; apply(m); }
    Scene.army.clear();
    for (let s = 0; s < 64; s++) if (g.ids[s] >= 0) place(s);
  }
  function place(s) { const id = g.ids[s], q = g.pos.b[s], side = Math.sign(q), o = Scene.piece(q, side, id < 16 ? store.army[id].level : 1); o.position.copy(Scene.at(s)); o.userData.id = id; g.obj[id] = o; Scene.army.add(o); }
  // Plays a move on the board and the piece list. Returns what the 3D view has to show.
  function apply(m) {
    const f = C.from(m), t = C.to(m), k = C.flag(m), c = g.pos.c, out = { f, t, id: g.ids[f], dead: g.ids[t], promo: C.promo(m), rook: null };
    if (k === 1) { out.dead = g.ids[t - 8 * c]; g.ids[t - 8 * c] = -1; }
    if (k === 2) { const [a, b] = t & 4 ? [t + 1, t - 1] : [t - 2, t + 1]; out.rook = [g.ids[a], b]; g.ids[b] = g.ids[a]; g.ids[a] = -1; }
    g.ids[t] = g.ids[f]; g.ids[f] = -1; C.make(g.pos, m); const key = C.key(g.pos); g.seen[key] = (g.seen[key] || 0) + 1; g.moves.push(m); g.last = [f, t]; return out;
  }
  const alive = () => [...g.ids].filter(i => i >= 0 && i < 16);
  const count = c => g.pos.b.reduce((n, q) => n + (q && q !== C.BLOCK && q * c > 0 ? 1 : 0), 0);

  function marks() {
    const l = []; if (g.last) l.push([g.last[0], 'last'], [g.last[1], 'last']);
    if (C.inCheck(g.pos)) l.push([C.king(g.pos.b, g.pos.c), 'check']);
    if (sel >= 0) { l.push([sel, 'sel']); const done = new Set(); for (const m of C.legal(g.pos)) if (C.from(m) === sel && !done.has(C.to(m))) { done.add(C.to(m)); l.push([C.to(m), g.pos.b[C.to(m)] || C.flag(m) === 1 ? 'hit' : 'dot']); } }
    Scene.mark(l);
  }
  function hud(msg) {
    const e = A.settle(store.army, alive(), 'win', 99);
    $('place').textContent = g.w.name; $('terrain').textContent = g.w.type + ', ' + BOTS[g.bot].toLowerCase() + ' bot';
    $('tally').textContent = `You ${count(1)}, bot ${count(-1)}`; $('stake').textContent = `A win now claims ${e.land}`;
    $('status').textContent = msg || (g.pos.c > 0 ? (C.inCheck(g.pos) ? 'Your king is in check.' : 'Your move.') : 'The bot is thinking…');
  }
  function about(s) { const id = g.ids[s], a = store.army[id], kind = KIND[Math.abs(g.pos.b[s])]; const n = C.legal(g.pos).some(m => C.from(m) === s); return (a.kind === 6 ? 'Your king' : `${a.name}, level ${a.level} ${kind.toLowerCase()}`) + (n ? '.' : '. No legal moves.'); }

  async function play(m) {
    const match = turn; busy = true; sel = -1; const r = apply(m); store.game.moves = g.moves; save(); Scene.mark([]);
    const o = g.obj[r.id], hop = Math.abs(g.pos.b[r.t]) === 2 && !r.promo, jobs = [Scene.slide(o, r.t, hop)];
    if (r.dead >= 0) jobs.push(Scene.fall(g.obj[r.dead])); if (r.rook) jobs.push(Scene.slide(g.obj[r.rook[0]], r.rook[1], true));
    await Promise.all(jobs); if (match !== turn) return;
    if (r.promo) { Scene.army.remove(o); place(r.t); }
    marks(); hud(); const end = C.result(g.pos, g.seen); if (end) return finish(end.winner > 0 ? 'win' : end.winner < 0 ? 'loss' : 'draw', end.over);
    busy = false; if (g.pos.c < 0) reply();
  }
  async function reply() { const match = turn; busy = true; hud(); const t = Date.now(), m = await botMove(); await new Promise(r => setTimeout(r, Math.max(0, 450 - (Date.now() - t)))); if (match === turn && g) play(m); }

  function tap(x, y) {
    if (!g || busy || g.pos.c < 0 || !sheet.hidden) return;
    const h = Scene.pick(x, y), L = sel >= 0 ? C.legal(g.pos).filter(m => C.from(m) === sel) : [], target = s => L.filter(m => C.to(m) === s);
    const over = h.obj ? g.ids.indexOf(h.obj.userData.id) : -1;
    // Tall pieces overlap the square behind them, so a tap near a marked square's middle wins, then the piece touched, then the square.
    let ms = h.off < .33 ? target(h.sq) : []; if (!ms.length && over >= 0) ms = target(over); if (!ms.length && over < 0) ms = target(h.sq);
    if (ms.length > 1) return choose(ms); if (ms.length) return play(ms[0]);
    const s = over >= 0 && g.pos.b[over] > 0 ? over : h.sq; const q = s >= 0 ? g.pos.b[s] : 0;
    if (q > 0 && q !== C.BLOCK && s !== sel) { sel = s; hud(about(s)); }
    else { sel = -1; hud(q === C.BLOCK ? `That square is ${TILE_WORD[g.w.tile]}. Nothing can enter it. Knights can jump over.` : ''); }
    marks();
  }
  let down = null; Scene.canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  Scene.canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 14) tap(e.clientX, e.clientY); down = null; });

  // ---- screens ----
  function show(html) { sheet.innerHTML = html; sheet.hidden = false; sheet.scrollTop = 0; }
  function mode(on) { $('top').hidden = $('bar').hidden = !on; }
  function frame() { const wide = innerWidth >= 900, open = !sheet.hidden && !g; Scene.pad.top = open ? 8 : 70; Scene.pad.right = open && wide ? 450 : 0; Scene.pad.bottom = open ? (wide ? 8 : Math.min(sheet.offsetHeight + 16, innerHeight * .62)) : 80; Scene.fit(); }
  addEventListener('resize', () => frame());
  function home() {
    turn++; g = null; busy = false; mode(false); const w = land(store.spot);
    show(`<h1>Cypher Chess</h1><p>${store.wins + store.losses + store.draws ? `You hold ${store.land} ${store.land === 1 ? 'territory' : 'territories'}. ${store.wins} won, ${store.losses} lost, ${store.draws} drawn.` : 'Pick a territory and win the match to claim it.'}</p>
      <div class="lands">${WORLD.map(x => `<button type="button" data-spot="${x.id}" aria-pressed="${x === w}" style="--c:${x.c}">${x.type}<small>${x.name}</small></button>`).join('')}</div>
      <div class="seg">${Object.entries(BOTS).map(([k, n]) => `<button type="button" data-bot="${k}" aria-pressed="${k === store.bot}">${n}</button>`).join('')}</div>
      <button type="button" class="go" data-do="play">Play ${w.name}</button><button type="button" data-do="army">See your army</button>`);
    preview(w); frame();
  }
  function preview(w) { Scene.land(w); setup(w, store.bot); g = null; Scene.mark([]); }
  function begin(moves) { turn++; const w = land(store.game.spot); Scene.land(w); setup(w, store.game.bot, moves); sheet.hidden = true; mode(true); busy = false; sel = -1; frame(); marks(); hud(moves ? '' : 'Your move. Tap a piece to see where it can go.'); const end = C.result(g.pos, g.seen); if (end) return finish(end.winner > 0 ? 'win' : end.winner < 0 ? 'loss' : 'draw', end.over); if (g.pos.c < 0) reply(); }
  const item = (a, right, kind) => `<li><span>${a.name}<small>${kind || KIND[a.kind]}</small></span><b>${right}</b></li>`;
  function armySheet(back) {
    const l = store.army.filter(a => a.kind !== 6).sort((a, b) => b.level - a.level || b.kind - a.kind);
    show(`<h2>Your army</h2><p>Pieces that survive a match gain ${A.RULES.survive} levels, win or lose. Captured pieces drop ${A.RULES.captured}. The top level is ${A.RULES.maxLevel}. Levels never change how a piece moves.</p><ul class="army">${l.map(a => item(a, 'Level ' + a.level)).join('')}</ul><button type="button" class="go" data-do="${back}">Back</button>`); if (!g) frame();
  }
  function choose(ms) { show(`<h2>Promote your pawn</h2><div class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))">${ms.map(m => `<button type="button" data-move="${m}">${KIND[C.promo(m)]}</button>`).join('')}</div><button type="button" data-do="close">Cancel</button>`); }
  function finish(how, why, resigned) {
    turn++; busy = true; const r = A.settle(store.army, alive(), how, Math.ceil(g.moves.length / 2), resigned), w = g.w;
    for (const x of r.rows) { store.army[x.i].level = x.now; store.army[x.i].matches++; }
    store.land += r.land; store[how === 'win' ? 'wins' : how === 'loss' ? 'losses' : 'draws']++; store.game = null; save();
    const left = r.rows.filter(x => x.alive).length, s = n => n === 1 ? '' : 's';
    const title = how === 'win' ? `You took ${w.name}` : how === 'loss' ? `${w.name} holds` : 'Drawn match';
    const line = how === 'win' ? `Checkmate. ${left} piece${s(left)} survived with ${r.total} level${s(r.total)} between them, so you claim this territory${r.extra ? ` and ${r.extra} more next to it` : ''}.${r.extra < A.RULES.maxExtra ? ` Every ${A.RULES.levelsPerTerritory} surviving levels add one.` : ' Three extra is the most one win can add.'}`
      : resigned ? 'You resigned, so nobody gained a level.' : how === 'loss' ? `Checkmate. No land this time, but ${left} piece${s(left)} made it through.` : `It ended with ${why}. No land changes hands.`;
    const rows = r.rows.slice().sort((a, b) => b.alive - a.alive || b.now - a.now).map(x => item(store.army[x.i], x.now === x.was ? `Level ${x.now}` : `<span class="${x.now > x.was ? 'up' : 'down'}">${x.was} to ${x.now}</span>`, KIND[store.army[x.i].kind] + (x.alive ? '' : ', captured')));
    setTimeout(() => show(`<h2>${title}</h2>${r.land ? `<div class="hexes" style="--c:${w.c}" role="img" aria-label="${r.land} claimed">${'<i></i>'.repeat(r.land)}</div>` : ''}<p>${line}</p>${r.early && !resigned ? `<p class="note">Matches under ${A.RULES.minMoves} moves only give levels for a win.</p>` : ''}<ul class="army">${rows.join('')}</ul><button type="button" class="go" data-do="home">Continue</button>`), resigned ? 0 : 900);
    $('status').textContent = title + '.';
  }
  sheet.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.spot) { store.spot = d.spot; save(); home(); sheet.querySelector(`[data-spot=${d.spot}]`).focus({ preventScroll: true }); }
    if (d.bot) { store.bot = d.bot; save(); home(); sheet.querySelector(`[data-bot=${d.bot}]`).focus({ preventScroll: true }); }
    if (d.move) { sheet.hidden = true; play(+d.move); }
    if (d.do === 'play') { store.game = { spot: store.spot, bot: store.bot, moves: [] }; save(); begin(); }
    if (d.do === 'army') armySheet('home'); if (d.do === 'home') home(); if (d.do === 'close') { sheet.hidden = true; }
    if (d.do === 'resign' && g && store.game) finish('loss', '', true);
  });
  $('b-army').onclick = () => { if (store.game) armySheet('close'); };
  $('b-quit').onclick = () => { if (store.game) show('<h2>Resign this match?</h2><p>You lose it. Captured pieces still drop a level, and survivors gain nothing.</p><button type="button" class="go" data-do="resign">Resign</button><button type="button" data-do="close">Keep playing</button>'); };
  window.__cypher = { state: () => ({ g, store, busy, sel }), play, finish };
  if (store.game) begin(store.game.moves); else home();
  document.fonts?.ready.then(() => { if (!g) frame(); });
}
