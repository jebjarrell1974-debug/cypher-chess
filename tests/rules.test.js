// Run with: node --test
// Counts every legal move from known positions. The totals are the standard published ones.
const test = require('node:test'), assert = require('node:assert');
const C = require('../js/engine.js'), { WORLD } = require('../js/world.js');
const count = (fen, d) => C.perft(C.fromFen(fen), d);

test('opening position', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  assert.deepStrictEqual([1, 2, 3, 4].map(d => count(fen, d)), [20, 400, 8902, 197281]);
});
test('castling, en passant and pins', () => {
  const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  assert.deepStrictEqual([1, 2, 3].map(d => count(fen, d)), [48, 2039, 97862]);
});
test('no legal move ever enters a blocked square', () => {
  for (const w of WORLD) {
    const p = C.start(w.blocks), seen = {};
    for (let n = 0; n < 300 && !C.result(p, seen); n++) {
      const moves = C.legal(p);
      assert.ok(moves.every(m => !w.blocks.includes(C.to(m))), w.name);
      C.make(p, C.think(p, 'easy', seen));
      seen[C.key(p)] = (seen[C.key(p)] || 0) + 1;
    }
  }
});
