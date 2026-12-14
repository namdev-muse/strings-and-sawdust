// Strings & Sawdust v0.3.1 — bot gates. The solver path must win
// every scene at par; random, greedy, same-peg and no-input bots
// must fail every scene. Run: node tests/bot.js
import {
  SCENES, createState, applyPeg, applyBow, matchedCount, isPoseMatch, solve,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

for (const sc of SCENES) {
  // Solver wins at par.
  {
    const st = createState(sc);
    for (const peg of solve(sc)) applyPeg(st, peg);
    applyBow(st);
    check(`scene ${sc.id}: solver wins at par`, st.status === 'won' && st.moves === sc.par + 1);
  }
  // Random bot: uniform over 9 pegs + bow, 500 seeded trials.
  {
    let wins = 0;
    const rand = rng(20261214 + sc.id);
    for (let t = 0; t < 500; t++) {
      const st = createState(sc);
      while (st.status === 'playing') {
        const a = Math.floor(rand() * 10);
        if (a === 9) applyBow(st); else applyPeg(st, a);
      }
      if (st.status === 'won') wins++;
    }
    check(`scene ${sc.id}: random bot 0/500`, wins === 0, wins);
  }
  // Greedy first-wrong-joint bot.
  {
    const st = createState(sc);
    while (st.status === 'playing') {
      if (isPoseMatch(st.pose, st.target)) { applyBow(st); break; }
      let peg = st.pose.findIndex((v, i) => v !== st.target[i]);
      if (peg < 0) peg = 0;
      applyPeg(st, peg);
    }
    check(`scene ${sc.id}: greedy first-wrong fails`, st.status !== 'won', st.status);
  }
  // Greedy one-lookahead bot (maximise matched joints, bow on match).
  {
    const st = createState(sc);
    while (st.status === 'playing') {
      if (isPoseMatch(st.pose, st.target)) { applyBow(st); break; }
      let best = 0, bestScore = -1;
      for (let peg = 0; peg < 9; peg++) {
        const probe = createState(sc);
        probe.pose = st.pose.slice(); probe.moves = st.moves;
        applyPeg(probe, peg);
        const score = matchedCount(probe.pose, st.target);
        if (score > bestScore) { bestScore = score; best = peg; }
      }
      applyPeg(st, best);
    }
    check(`scene ${sc.id}: greedy lookahead fails`, st.status !== 'won', st.status);
  }
  // Always-same-peg bots (all nine).
  {
    let wins = 0;
    for (let peg = 0; peg < 9; peg++) {
      const st = createState(sc);
      while (st.status === 'playing') {
        if (isPoseMatch(st.pose, st.target)) { applyBow(st); break; }
        applyPeg(st, peg);
      }
      if (st.status === 'won') wins++;
    }
    check(`scene ${sc.id}: same-peg bots all fail`, wins === 0, wins);
  }
  // No-input bot never wins.
  {
    const st = createState(sc);
    check(`scene ${sc.id}: no-input never wins`, st.status === 'playing' && !isPoseMatch(st.pose, st.target));
  }
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
