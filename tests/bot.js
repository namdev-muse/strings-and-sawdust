// Strings & Sawdust v0.4.0 — bot gates. The solver action list
// must win every scene at par under the bound systems; random,
// greedy, same-peg and no-input bots must fail every scene.
// Ablations prove each system changes optimal play. Denials cost
// nothing, so every bot has a denial fallback (wax the frayed peg,
// pick another legal peg, or bow) and an iteration cap — no bot
// may infinite-loop on a denial. Run: node tests/bot.js
import {
  SCENES, HEAVY_PEGS, createState, cloneState, applyPeg, applyWax,
  applyBow, matchedCount, isPoseMatch, solve, solveUnconstrained,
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
const bowable = (st) => isPoseMatch(st.pose, st.target) && (!st.cue || st.cue.flipped);
// Denial fallback: wax a frayed peg if possible, else pull the
// first legal peg, else bow (which always spends a move).
function fallback(st, deniedPeg) {
  if (st.wear && st.wear.waxPots > 0) {
    const frayed = st.wear.pulls.findIndex((n) => n >= st.wear.limit);
    if (frayed >= 0 && applyWax(st, frayed).ok) return;
  }
  for (let peg = 0; peg < 9; peg++) {
    if (peg === deniedPeg) continue;
    const probe = cloneState(st);
    if (applyPeg(probe, peg).ok) { applyPeg(st, peg); return; }
  }
  applyBow(st);
}
function pullOrFallback(st, peg) {
  const r = applyPeg(st, peg);
  if (!r.ok && st.status === 'playing') fallback(st, peg);
  return r;
}

for (const sc of SCENES) {
  // Solver wins at par.
  {
    const st = createState(sc);
    for (const a of solve(sc)) {
      const r = a.type === 'wax' ? applyWax(st, a.peg) : applyPeg(st, a.peg);
      if (!r.ok) check(`scene ${sc.id}: solver action legal`, false, r.reason);
    }
    applyBow(st);
    check(`scene ${sc.id}: solver wins at par`, st.status === 'won' && st.moves === sc.par + 1);
  }
  // Random bot: uniform over 9 pegs + bow + wax-a-random-peg,
  // 500 seeded trials. Denials are free, so cap iterations.
  {
    let wins = 0;
    const rand = rng(20261214 + sc.id);
    for (let t = 0; t < 500; t++) {
      const st = createState(sc);
      let guard = 0;
      while (st.status === 'playing' && guard++ < 5000) {
        const a = Math.floor(rand() * 11);
        if (a === 9) applyBow(st);
        else if (a === 10) applyWax(st, Math.floor(rand() * 9));
        else applyPeg(st, a);
      }
      if (st.status === 'won') wins++;
    }
    check(`scene ${sc.id}: random bot 0/500`, wins === 0, wins);
  }
  // Greedy first-wrong-joint bot.
  {
    const st = createState(sc);
    let guard = 0;
    while (st.status === 'playing' && guard++ < 500) {
      if (bowable(st)) { applyBow(st); break; }
      let peg = st.pose.findIndex((v, i) => v !== st.target[i]);
      if (peg < 0) peg = 0; // first cue struck, card not yet flipped
      pullOrFallback(st, peg);
    }
    check(`scene ${sc.id}: greedy first-wrong fails`, st.status !== 'won', st.status);
  }
  // Greedy one-lookahead bot (maximise matched joints, bow on match).
  {
    const st = createState(sc);
    let guard = 0;
    while (st.status === 'playing' && guard++ < 500) {
      if (bowable(st)) { applyBow(st); break; }
      let best = -1, bestScore = -1;
      for (let peg = 0; peg < 9; peg++) {
        const probe = cloneState(st);
        if (!applyPeg(probe, peg).ok) continue; // denied pull scores nothing
        const score = matchedCount(probe.pose, st.target);
        if (score > bestScore) { bestScore = score; best = peg; }
      }
      if (best < 0) fallback(st, -1);
      else pullOrFallback(st, best);
    }
    check(`scene ${sc.id}: greedy lookahead fails`, st.status !== 'won', st.status);
  }
  // Always-same-peg bots (all nine), waxing when frayed.
  {
    let wins = 0;
    for (let peg = 0; peg < 9; peg++) {
      const st = createState(sc);
      let guard = 0;
      while (st.status === 'playing' && guard++ < 500) {
        if (bowable(st)) { applyBow(st); break; }
        const r = applyPeg(st, peg);
        if (!r.ok && st.status === 'playing') {
          if (!(st.wear && st.wear.pulls[peg] >= st.wear.limit
            && st.wear.waxPots > 0 && applyWax(st, peg).ok)) applyBow(st);
        }
      }
      if (st.status === 'won') wins++;
    }
    check(`scene ${sc.id}: same-peg bots all fail`, wins === 0, wins);
  }
  // No-input bot never wins.
  {
    const st = createState(sc);
    check(`scene ${sc.id}: no-input never wins`,
      st.status === 'playing' && !isPoseMatch(st.pose, st.target));
  }
}

// ---- Ablations: each system changes optimal play ----
// Wear: the unconstrained-optimal route, replayed under wear,
// hits a fray denial on the pure wear scenes.
for (const id of [3, 7, 8]) {
  const sc = SCENES[id - 1];
  const route = solveUnconstrained(sc);
  const st = createState(sc);
  let denial = null;
  for (const peg of route) {
    const r = applyPeg(st, peg);
    if (!r.ok) { denial = r; break; }
  }
  check(`ablation wear scene ${id}: unconstrained route frays`,
    denial !== null && /frayed/.test(denial.reason), denial && denial.reason);
  check(`ablation wear scene ${id}: bound solver route still wins at par`,
    solve(sc).length === sc.par);
}
// Tension: a heavy-first permutation (round-robin among heavy
// pegs, so wear cannot be the blocker) of the unconstrained
// optimal count vector hits the strain denial on every tension
// scene, while the solver's ordering succeeds.
for (const id of [5, 6, 8, 9, 11, 12]) {
  const sc = SCENES[id - 1];
  const route = solveUnconstrained(sc);
  const counts = Array(9).fill(0);
  route.forEach((p) => counts[p]++);
  const heavies = [...HEAVY_PEGS].filter((p) => counts[p] > 0);
  const lights = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((p) => !HEAVY_PEGS.has(p) && counts[p] > 0);
  const perm = [];
  const rem = counts.slice();
  let progress = true;
  while (progress) {
    progress = false;
    for (const p of heavies) if (rem[p] > 0) { perm.push(p); rem[p]--; progress = true; }
  }
  for (const p of lights) while (rem[p]-- > 0) perm.push(p);
  const st = createState(sc);
  let denial = null;
  for (const peg of perm) {
    const r = applyPeg(st, peg);
    if (!r.ok) { denial = r; break; }
  }
  check(`ablation tension scene ${id}: heavy-first ordering strains out`,
    denial !== null && /sandbag is straining/.test(denial.reason),
    denial && denial.reason);
  const st2 = createState(sc);
  let legal = true;
  for (const a of solve(sc)) {
    const r = a.type === 'wax' ? applyWax(st2, a.peg) : applyPeg(st2, a.peg);
    if (!r.ok) legal = false;
  }
  check(`ablation tension scene ${id}: solver ordering is strain-legal`, legal);
}
// Cue: aiming at the first pose and bowing after the flip fails;
// bowing before the flip is denied by name.
for (const id of [10, 11, 12]) {
  const sc = SCENES[id - 1];
  const early = createState(sc);
  const bow = applyBow(early);
  check(`ablation cue scene ${id}: pre-flip bow denied by name`,
    !bow.ok && /card has not flipped yet/.test(bow.reason));
  const route = solveUnconstrained(sc);
  const st = createState(sc);
  let legal = true;
  for (let i = 0; i < sc.systems.cue.atMove; i++) {
    if (!applyPeg(st, route[i]).ok) legal = false;
  }
  check(`ablation cue scene ${id}: first cue A is legally reachable`, legal
    && st.pose.join('') === sc.target.join('') && st.cue.flipped);
  const lateBow = applyBow(st);
  check(`ablation cue scene ${id}: bowing to A after the flip fails`,
    !lateBow.ok && /Not the cue pose/.test(lateBow.reason) && st.status !== 'won');
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
