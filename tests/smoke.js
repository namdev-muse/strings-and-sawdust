// Strings & Sawdust v1.0.0 — smoke tests for the pure sim,
// including the bound depth systems. Run: node tests/smoke.js
import {
  VERSION, JOINTS, PEGS, SCENES, HEAVY_PEGS, createState, cloneState,
  applyPeg, applyWax, applyBow, matchedCount, isPoseMatch, scoreFor,
  rankFor, solve, solveUnconstrained, finalTarget,
  createWear, wearDenial, recordPull,
  createTension, strainDelta, tensionDenial, recordStrain,
  cueTargetAt, SYSTEM_DEFS,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
function replay(st, actions) {
  let last = null;
  for (const a of actions) {
    last = a.type === 'wax' ? applyWax(st, a.peg) : applyPeg(st, a.peg);
    if (!last.ok) return last;
  }
  return last || { ok: true };
}

check('version is 1.0.0', VERSION === '1.0.0');
check('nine joints', JOINTS.length === 9);
check('nine pegs', PEGS.length === 9);
check('twelve scenes', SCENES.length === 12);
check('sawtooth pars, rising peaks',
  SCENES.map((s) => s.par).join(',') === '8,10,13,9,12,14,12,14,15,12,14,16',
  SCENES.map((s) => s.par).join(','));
check('four acts of three scenes', new Set(SCENES.map((s) => s.act)).size === 4);
check('scene ids sequential', SCENES.every((s, i) => s.id === i + 1));
check('every scene hinted', SCENES.every((s) => s.hint && s.hint.length > 10));
check('every peg moves three distinct joints',
  PEGS.every((p) => new Set([p.joint, p.up, p.down]).size === 3));
check('every joint is some peg\'s own joint',
  JOINTS.every((j, i) => PEGS[i].joint === i));
check('heavy pegs are torso/legs/twist',
  [...HEAVY_PEGS].sort().join(',') === '1,6,7,8');

// System assignment: one at a time, then combine.
const bound = (sc) => (sc.systems ? Object.keys(sc.systems).sort().join('+') : 'none');
check('systems bind one at a time, then combine',
  SCENES.map(bound).join(' ') ===
  'none none wear none tension tension wear tension+wear tension+wear cue cue+tension cue+tension+wear',
  SCENES.map(bound).join(' '));
check('wear parameters as designed',
  SCENES[2].systems.wear.limit === 2 && SCENES[2].systems.wear.waxPots === 2
  && SCENES[6].systems.wear.waxPots === 1 && SCENES[8].systems.wear.limit === 3
  && SCENES[11].systems.wear.limit === 3 && SCENES[11].systems.wear.waxPots === 1);
check('tension caps as designed',
  SCENES[4].systems.tension.cap === 2 && SCENES[7].systems.tension.cap === 3
  && SCENES[11].systems.tension.cap === 2);
check('cue flip moves as designed',
  SCENES[9].systems.cue.atMove === 9 && SCENES[10].systems.cue.atMove === 10
  && SCENES[11].systems.cue.atMove === 12);
check('teach hints at first binds',
  /string wear/i.test(SCENES[2].hint) && /sandbag/i.test(SCENES[4].hint)
  && /scene cue/i.test(SCENES[9].hint));

const solveStart = Date.now();
for (const sc of SCENES) {
  const path = solve(sc);
  check(`scene ${sc.id} ${sc.name}: A* par ${sc.par} certified under bound systems`,
    path !== null && path.length === sc.par, path && path.length);
  check(`scene ${sc.id}: budget is par + 3`, sc.budget === sc.par + 3);
  check(`scene ${sc.id}: target notches in range`,
    sc.target.length === 9 && sc.target.every((v) => v >= 0 && v <= 3)
    && finalTarget(sc).every((v) => v >= 0 && v <= 3));
  const st = createState(sc);
  check(`scene ${sc.id}: starts unstruck`,
    !isPoseMatch(st.pose, st.target) && !isPoseMatch(st.pose, finalTarget(sc)));
  check(`scene ${sc.id}: system state mirrors binding`,
    !!st.wear === !!(sc.systems && sc.systems.wear)
    && !!st.tension === !!(sc.systems && sc.systems.tension)
    && !!st.cue === !!(sc.systems && sc.systems.cue));
  const r = replay(st, path);
  check(`scene ${sc.id}: solver actions all legal`, r.ok, r.reason);
  check(`scene ${sc.id}: solver pose matches final cue`,
    isPoseMatch(st.pose, finalTarget(sc)) && (!st.cue || st.cue.flipped));
  const bow = applyBow(st);
  check(`scene ${sc.id}: bow wins at par`, bow.won === true && st.status === 'won'
    && st.moves === sc.par + 1);
  check(`scene ${sc.id}: rank S at par`, rankFor(st) === 'S');
  const expected = 1450
    + (st.wear ? st.wear.waxPots * 40 : 0)
    + (st.tension ? (st.tension.cap - st.tension.strain) * 25 : 0);
  check(`scene ${sc.id}: par score 1450 + system bonuses`, scoreFor(st) === expected,
    `${scoreFor(st)} vs ${expected}`);
  const after = applyPeg(st, 0);
  check(`scene ${sc.id}: pull after win denied by name`,
    !after.ok && /scene is over/.test(after.reason));
}
const solveMs = Date.now() - solveStart;
console.log(`  solver: all 12 scenes in ${solveMs}ms`);
check('solver total under 10s', solveMs < 10000, solveMs);

// Cue first pose A is a waypoint on a shortest route to B.
for (const id of [10, 11, 12]) {
  const sc = SCENES[id - 1];
  const route = solveUnconstrained(sc);
  check(`scene ${id}: unconstrained route length is par`, route.length === sc.par);
  const st = createState(sc);
  st.budget = Infinity;
  for (let i = 0; i < sc.systems.cue.atMove; i++) applyPeg(st, route[i]);
  check(`scene ${id}: pose after atMove pulls is first cue A`,
    st.pose.join('') === sc.target.join(''), st.pose.join(''));
  check(`scene ${id}: dist(A,B) is par - atMove`,
    route.length - sc.systems.cue.atMove === sc.par - sc.systems.cue.atMove);
}

// Coupling: peg 1 lifts Head + Torso, drops Arm R.
{
  const st = createState(SCENES[0]);
  applyPeg(st, 0);
  check('peg 1 coupling exact', st.pose.join('') === '110030000', st.pose.join(''));
  check('pull costs one move', st.moves === 1);
}
// Wrap: four pulls of one peg return its joints.
{
  const st = createState(SCENES[0]);
  for (let i = 0; i < 4; i++) applyPeg(st, 2);
  check('four pulls wrap notches', st.pose[2] === 0 && st.pose[3] === 0 && st.pose[6] === 0,
    st.pose.join(''));
}
// Named denials cost nothing.
{
  const st = createState(SCENES[0]);
  const bad = applyPeg(st, 9);
  check('unknown peg denied by name', !bad.ok && /no peg 10/.test(bad.reason));
  check('denial costs no move', st.moves === 0);
  const bow = applyBow(st);
  check('wrong bow spent and named', !bow.ok && /Not the cue pose/.test(bow.reason) && st.moves === 1);
  check('wrong bow names joints off', /joints off/.test(bow.reason), bow.reason);
}
// Running out of moves loses, even on the pose without a bow.
{
  const sc = SCENES[0];
  const st = createState(sc);
  replay(st, solve(sc));
  check('pose struck before budget ends', isPoseMatch(st.pose, st.target) && st.status === 'playing');
  applyPeg(st, 0); applyPeg(st, 0); applyPeg(st, 0);
  check('budget spent without bow loses', st.status === 'lost' && st.moves === sc.budget);
  check('bow after loss denied', !applyBow(st).ok);
}

// ---- String wear & wax ----
{
  const st = createState(SCENES[2]); // scene 3: limit 2, 2 pots
  check('wax on sound peg denied by name',
    !applyWax(st, 0).ok && /not frayed yet/.test(st.lastDenial));
  check('wax denial costs no move or pot', st.moves === 0 && st.wear.waxPots === 2);
  applyPeg(st, 0); applyPeg(st, 0);
  const frayed = applyPeg(st, 0);
  check('frayed peg denied by name, mentions waxing with W',
    !frayed.ok && /frayed/.test(frayed.reason) && /\(W/.test(frayed.reason), frayed.reason);
  check('fray denial costs no move', st.moves === 2);
  const wax = applyWax(st, 0);
  check('wax costs a move and a pot, resets pulls',
    wax.ok && st.moves === 3 && st.wear.waxPots === 1 && st.wear.pulls[0] === 0);
  check('waxed peg pulls again', applyPeg(st, 0).ok);
}
{
  const st = createState(SCENES[6]); // scene 7: limit 2, 1 pot
  applyPeg(st, 0); applyPeg(st, 0); applyWax(st, 0);
  applyPeg(st, 0); applyPeg(st, 0);
  const empty = applyWax(st, 0);
  check('empty wax pot denied by name', !empty.ok && /wax pot is empty/.test(empty.reason));
}
{
  const st = createState(SCENES[0]); // no wear binds
  const r = applyWax(st, 0);
  check('wax with no wear bound denied by name',
    !r.ok && /No string wear binds/.test(r.reason) && st.moves === 0);
  check('wax unknown peg denied', !applyWax(createState(SCENES[2]), 9).ok);
  const won = createState(SCENES[0]);
  replay(won, solve(SCENES[0])); applyBow(won);
  check('wax after scene over denied', /scene is over/.test(applyWax(won, 0).reason));
}

// ---- Sandbag tension (strain) ----
{
  const st = createState(SCENES[4]); // scene 5: cap 2
  applyPeg(st, 1); // heavy
  check('heavy pull strains +1', st.tension.strain === 1);
  applyPeg(st, 6); // heavy
  check('second heavy strains to cap', st.tension.strain === 2);
  const denied = applyPeg(st, 7); // heavy past cap
  check('heavy pull past cap denied by name',
    !denied.ok && /sandbag is straining/.test(denied.reason)
    && /light peg to let it settle/.test(denied.reason), denied.reason);
  check('strain denial costs no move, strain holds',
    st.moves === 2 && st.tension.strain === 2);
  applyPeg(st, 0); // light
  check('light pull settles -1', st.tension.strain === 1);
  applyPeg(st, 2); applyPeg(st, 3); // light, light
  check('strain floors at 0', st.tension.strain === 0);
  check('heavy pulls again after settling', applyPeg(st, 7).ok && st.tension.strain === 1);
}

// ---- Scene cue flip ----
{
  const sc = SCENES[9]; // scene 10: flips at move 9
  const st = createState(sc);
  const early = applyBow(st);
  check('pre-flip bow spent and named',
    !early.ok && /card has not flipped yet/.test(early.reason) && st.moves === 1);
  check('pre-flip bow does not flip early', !st.cue.flipped && st.target.join('') === sc.target.join(''));
}
{
  const sc = SCENES[9];
  const route = solveUnconstrained(sc);
  const st = createState(sc);
  let flipAt = -1;
  route.forEach((peg, i) => {
    const r = applyPeg(st, peg);
    if (r.cueFlipped) flipAt = i + 1;
  });
  check('card flips exactly at atMove', flipAt === sc.systems.cue.atMove, flipAt);
  check('target is second cue after flip',
    st.cue.flipped && st.target.join('') === sc.systems.cue.target.join(''));
  check('bow wins on second cue', applyBow(st).won === true);
}
{
  // A bow taken on move atMove is judged pre-flip, then flips.
  const sc = SCENES[9];
  const route = solveUnconstrained(sc);
  const st = createState(sc);
  for (let i = 0; i < sc.systems.cue.atMove - 1; i++) applyPeg(st, route[i]);
  const bow = applyBow(st);
  check('bow on the flip move judged against first cue',
    !bow.ok && /not flipped/.test(bow.reason) && bow.cueFlipped === true && st.cue.flipped);
}
{
  // Waxing can be the action that flips the card.
  const custom = {
    id: 99, name: 'Test', act: 'Test', par: 4, budget: 9,
    target: [1, 0, 0, 0, 0, 0, 0, 0, 0],
    systems: {
      wear: { limit: 1, waxPots: 1 },
      cue: { atMove: 2, target: [0, 1, 0, 0, 0, 0, 0, 0, 0] },
    },
  };
  const st = createState(custom);
  applyPeg(st, 0); // move 1, peg 1 frayed at limit 1
  const wax = applyWax(st, 0); // move 2 = atMove
  check('wax action flips the card', wax.ok && wax.cueFlipped === true && st.cue.flipped);
}

// ---- Score bonuses ----
{
  const st = createState(SCENES[7]); // scene 8: wear + tension cap 3
  st.status = 'won'; st.moves = st.par + 1;
  st.wear.waxPots = 1; st.tension.strain = 1;
  check('score adds wax + settle bonuses', scoreFor(st) === 1000 + 200 + 250 + 40 + 50,
    scoreFor(st));
  const plain = createState(SCENES[0]);
  plain.status = 'won'; plain.moves = plain.par + 1;
  check('unbound scene par score still 1450', scoreFor(plain) === 1450);
}

// ---- Helpers ----
{
  const wear = createWear(2, 1);
  check('sound peg has no wear denial', wearDenial(wear, 0) === null);
  recordPull(wear, 0); recordPull(wear, 0);
  check('wearDenial names fray + W', /frayed/.test(wearDenial(wear, 0)) && /W/.test(wearDenial(wear, 0)));
  const t = createTension(2);
  check('strainDelta heavy +1 light -1', strainDelta(1) === 1 && strainDelta(0) === -1);
  recordStrain(t, 6); recordStrain(t, 6);
  check('tensionDenial at cap', /straining/.test(tensionDenial(t, 7) || ''));
  check('no tension denial for light peg', tensionDenial(t, 0) === null);
  recordStrain(t, 0);
  check('recordStrain settles', t.strain === 1);
}
check('cueTargetAt shows A before, B after',
  cueTargetAt(SCENES[9], 8) === SCENES[9].target
  && cueTargetAt(SCENES[9], 9) === SCENES[9].systems.cue.target
  && cueTargetAt(SCENES[0], 99) === SCENES[0].target);
check('three depth systems defined with bind scenes',
  SYSTEM_DEFS.length === 3
  && SYSTEM_DEFS.map((d) => `${d.id}@${d.bindsAt}`).join(',') === 'wear@3,tension@5,cue@10');
check('cloneState is independent', (() => {
  const st = createState(SCENES[11]);
  const c = cloneState(st);
  applyPeg(c, 0);
  return st.moves === 0 && st.pose.join('') === '000000000' && c.moves === 1;
})());
check('matchedCount exact', matchedCount([1, 2, 3, 0, 0, 0, 0, 0, 0], [1, 2, 0, 0, 0, 0, 0, 0, 0]) === 8);

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
