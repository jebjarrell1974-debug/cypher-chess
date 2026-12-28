// Leveling and territory rules, kept apart from the chess so they can be tuned without touching it.
(function (root) {
  const RULES = { maxLevel: 10, survive: 2, captured: 1, levelsPerTerritory: 20, maxExtra: 3, minMoves: 15 };
  const NAMES = ['Bram', 'Isolde', 'Corvin', 'Maren', 'You', 'Tobiah', 'Wren', 'Garrick', 'Pip', 'Nell', 'Odo', 'Tansy', 'Finn', 'Bryn', 'Hale', 'Juno'];
  const KINDS = [4, 2, 3, 5, 6, 3, 2, 4, 1, 1, 1, 1, 1, 1, 1, 1];
  const fresh = () => KINDS.map((kind, i) => ({ kind, name: NAMES[i], level: 1, matches: 0 }));
  // alive: indexes of the player's pieces still on the board. The king is always there, so it has no level.
  function settle(army, alive, outcome, moves, resigned) {
    const live = new Set(alive), early = outcome !== 'win' && moves < RULES.minMoves || resigned;
    let total = 0; const rows = [];
    army.forEach((a, i) => {
      if (a.kind === 6) return;
      const was = a.level, ok = live.has(i);
      if (ok) total += was;
      const now = ok ? (early ? was : Math.min(RULES.maxLevel, was + RULES.survive)) : Math.max(1, was - RULES.captured);
      rows.push({ i, alive: ok, was, now });
    });
    const extra = outcome === 'win' ? Math.min(RULES.maxExtra, Math.floor(total / RULES.levelsPerTerritory)) : 0;
    return { rows, total, extra, land: outcome === 'win' ? 1 + extra : 0, early };
  }
  root.Army = { RULES, fresh, settle };
  if (typeof module !== 'undefined') module.exports = root.Army;
})(typeof self !== 'undefined' ? self : globalThis);
