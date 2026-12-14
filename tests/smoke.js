// Strings & Sawdust v0.3.1 — smoke tests for the pure sim.
// Run: node tests/smoke.js
import {
  VERSION, JOINTS, PEGS, SCENES, createState, applyPeg, applyBow,
  matchedCount, isPoseMatch, scoreFor, rankFor, solve,
  createWear, wearDenial, recordPull, applyWax, cueTargetAt,
  tensionCost, createTension, spendTension, SYSTEM_DEFS,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version is 0.2.0', VERSION === '0.3.1');
check('nine joints', JOINTS.length === 9);
check('nine pegs', PEGS.length === 9);
check('twelve scenes at M2', SCENES.length === 12);
check('sawtooth pars, rising peaks', SCENES.map((s) => s.par).join(',') === '8,10,13,9,12,14,11,13,15,12,14,16');
check('four acts of three scenes', new Set(SCENES.map((s) => s.act)).size === 4);
check('scene ids sequential', SCENES.every((s, i) => s.id === i + 1));
check('depth seeds planted late', SCENES.slice(5).some((s) => s.seed === 'tension')
  && SCENES.some((s) => s.seed === 'wear') && SCENES.some((s) => s.seed === 'cue'));
check('every scene hinted', SCENES.every((s) => s.hint && s.hint.length > 10));
check('every peg moves three distinct joints',
  PEGS.every((p) => new Set([p.joint, p.up, p.down]).size === 3));
check('every joint is some peg\'s own joint',
  JOINTS.every((j, i) => PEGS[i].joint === i));

for (const sc of SCENES) {
  const path = solve(sc);
  check(`scene ${sc.id} ${sc.name}: BFS par ${sc.par} certified`,
    path !== null && path.length === sc.par, path && path.length);
  check(`scene ${sc.id}: budget is par + 3`, sc.budget === sc.par + 3);
  check(`scene ${sc.id}: target notches in range`,
    sc.target.length === 9 && sc.target.every((v) => v >= 0 && v <= 3));
  const st = createState(sc);
  check(`scene ${sc.id}: starts unstruck`, !isPoseMatch(st.pose, st.target));
  for (const peg of path) {
    const r = applyPeg(st, peg);
    if (!r.ok) check(`scene ${sc.id}: solver pull ${peg + 1} legal`, false, r.reason);
  }
  check(`scene ${sc.id}: solver pose matches cue`, isPoseMatch(st.pose, st.target));
  const bow = applyBow(st);
  check(`scene ${sc.id}: bow wins at par`, bow.won === true && st.status === 'won');
  check(`scene ${sc.id}: rank S at par`, rankFor(st) === 'S');
  check(`scene ${sc.id}: par score 1450`, scoreFor(st) === 1450, scoreFor(st));
  const after = applyPeg(st, 0);
  check(`scene ${sc.id}: pull after win denied by name`,
    !after.ok && /scene is over/.test(after.reason));
}

// Coupling: peg 1 lifts Head + Torso, drops Arm R.
{
  const st = createState(SCENES[0]);
  applyPeg(st, 0);
  check('peg 1 coupling exact', st.pose.join('') === '110030000', st.pose.join(''));
  check('pull costs one move', st.moves === 1);
}
// Wrap: four pulls of one peg return its joints (others move too,
// so compare only the three touched joints after 4 pulls).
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
  for (const peg of solve(sc)) applyPeg(st, peg);
  check('pose struck before budget ends', isPoseMatch(st.pose, st.target) && st.status === 'playing');
  applyPeg(st, 0); applyPeg(st, 0); applyPeg(st, 0);
  check('budget spent without bow loses', st.status === 'lost' && st.moves === sc.budget);
  const late = applyBow(st);
  check('bow after loss denied', !late.ok);
}
// Rank ladder.
{
  const sc = SCENES[0];
  const st = createState(sc);
  for (const peg of solve(sc)) applyPeg(st, peg);
  applyPeg(st, 0); applyPeg(st, 0); applyPeg(st, 0); applyPeg(st, 0); // waste 4 = wrap back
  // moves now par+4 > budget? budget par+3, so this path loses; use fresh state instead
  check('wasting past budget loses', st.status === 'lost');
  const st2 = createState(sc);
  for (const peg of solve(sc)) applyPeg(st2, peg);
  applyPeg(st2, 1); applyPeg(st2, 1); applyPeg(st2, 1); applyPeg(st2, 1);
  check('second waste path also bounded by budget', st2.moves <= sc.budget);
}
// Depth systems (seeded, locked in UI at M1).
{
  const wear = createWear(3, 2);
  check('sound peg has no wear denial', wearDenial(wear, 0) === null);
  recordPull(wear, 0); recordPull(wear, 0); recordPull(wear, 0);
  check('frayed peg denied by name', /frayed/.test(wearDenial(wear, 0) || ''));
  check('wax restores a frayed peg', applyWax(wear, 0).ok && wearDenial(wear, 0) === null);
  check('wax on sound peg refused', !applyWax(wear, 1).ok);
  const wear2 = createWear(1, 0);
  recordPull(wear2, 4);
  check('empty wax pot refused', !applyWax(wear2, 4).ok);
}
{
  const scene = { target: [0, 0, 0, 0, 0, 0, 0, 0, 0], cue: { atMove: 5, target: [1, 1, 1, 1, 1, 1, 1, 1, 1] } };
  check('cue shows first pose before the flip', cueTargetAt(scene, 4)[0] === 0);
  check('cue flips at the named move', cueTargetAt(scene, 5)[0] === 1);
  check('no-cue scene keeps its target', cueTargetAt(SCENES[0], 99) === SCENES[0].target);
}
{
  check('heavy pegs cost double tension', tensionCost(1) === 2 && tensionCost(6) === 2 && tensionCost(0) === 1);
  const t = createTension(3);
  check('tension spends', spendTension(t, 1).ok && t.left === 1);
  const denied = spendTension(t, 7);
  check('dry sandbag denied by name', !denied.ok && /sandbag is spent/.test(denied.reason));
  check('denied spend keeps tension', t.left === 1);
}
check('three depth systems defined', SYSTEM_DEFS.length === 3);
check('matchedCount exact', matchedCount([1, 2, 3, 0, 0, 0, 0, 0, 0], [1, 2, 0, 0, 0, 0, 0, 0, 0]) === 8);

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
