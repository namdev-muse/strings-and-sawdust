// Strings & Sawdust v0.5.0 — pure simulation. No DOM, no canvas,
// no Math.random: the same taps always strike the same pose.
//
// One readable verb: pull a string peg. Each of the nine pegs on
// the control bar advances its own joint one notch (four notches
// per joint, wrapping), lifts a coupled joint one notch, and lets
// a counter-string joint fall one notch — every peg moves three
// joints, so the whole pose must be planned, never one limb at a
// time. Match the cue card exactly, then spend a move to take a
// bow. A bow to the wrong pose is spent and named; the cue card
// shows the target pose and stamps joints as they match, never
// which pegs to pull (no oracle).
//
// M4: the three depth systems bind, one at a time, then combine.
// String wear (from scene 3): a peg frays after `limit` pulls and
// is denied by name until waxed; waxing costs a move and a pot.
// Sandbag tension (from scene 5): heavy pegs strain the bag +1,
// light pegs let it settle −1; a heavy pull past the cap is denied
// by name, so ORDER is the decision. Scene cue (from scene 10):
// at a named move the card flips to a second, hidden pose; the
// bow must match the showing cue, and no bow lands before the
// flip. Systems interact: wear forbids leaning on one peg,
// tension prices heavy-peg order, and the flip makes the first
// pose a waypoint, not the destination.

export const VERSION = '0.5.0';
export const NOTCHES = 4;

export const JOINTS = [
  { id: 'head', name: 'Head' },
  { id: 'torso', name: 'Torso' },
  { id: 'armL', name: 'Arm L' },
  { id: 'foreL', name: 'Fore L' },
  { id: 'armR', name: 'Arm R' },
  { id: 'foreR', name: 'Fore R' },
  { id: 'legL', name: 'Leg L' },
  { id: 'legR', name: 'Leg R' },
  { id: 'twist', name: 'Twist' },
];

// Peg i pulls joint i up, joint `up` up, joint `down` down.
export const PEGS = [
  { joint: 0, up: 1, down: 4 },
  { joint: 1, up: 8, down: 0 },
  { joint: 2, up: 3, down: 6 },
  { joint: 3, up: 0, down: 5 },
  { joint: 4, up: 5, down: 2 },
  { joint: 5, up: 8, down: 7 },
  { joint: 6, up: 7, down: 8 },
  { joint: 7, up: 1, down: 3 },
  { joint: 8, up: 2, down: 6 },
];

// Heavy pegs (torso, legs, twist — 0-based) strain the sandbag.
export const HEAVY_PEGS = new Set([1, 6, 7, 8]);

// Pars are ACTIONS (peg pulls + waxes) before the bow, certified
// in tests by an exact A* solver running through applyPeg /
// applyWax themselves under the bound systems. Budget = par + 3
// actions (the bow itself is one action, leaving two spare).
// Rank S at par + 1 actions. Twelve scenes in four acts, sawtooth
// pars (a rest beat opens each act, peaks rise 13/14/15/16; wear
// costs scenes 7 and 8 one extra action over their M2 pars).
//
// `systems` binds the depth systems per scene: null, or any of
// wear {limit, waxPots}, tension {cap}, cue {atMove, target}.
// For cue scenes `target` is the FIRST pose A and cue.target the
// hidden second pose B; A sits on an unconstrained shortest route
// to B (dist(start,A) = atMove, dist(A,B) = par − atMove), so the
// first card is a true waypoint, never a decoy.
export const SCENES = [
  {
    id: 1, name: 'First Cue', act: 'Act I · The Village Green', systems: null,
    target: [1, 3, 1, 2, 0, 0, 3, 2, 0], par: 8, budget: 11,
    hint: 'Every peg pulls three strings. Plan the whole pose, then bow.',
  },
  {
    id: 2, name: 'The Miller\'s Dance', act: 'Act I · The Village Green', systems: null,
    target: [1, 2, 2, 3, 0, 2, 2, 3, 3], par: 10, budget: 13,
    hint: 'Counter-strings fall as others rise. Count the falls too.',
  },
  {
    id: 3, name: 'The Star Turn', act: 'Act I · The Village Green',
    systems: { wear: { limit: 2, waxPots: 2 } },
    target: [2, 0, 2, 2, 0, 0, 3, 3, 1], par: 13, budget: 16,
    hint: 'New binding — string wear: a peg frays after 2 pulls. Wax it (W, then the peg) for a move; the pot holds 2.',
  },
  {
    id: 4, name: 'The Juggler\'s Rest', act: 'Act II · The Fairground', systems: null,
    target: [3, 1, 3, 3, 0, 0, 0, 3, 0], par: 9, budget: 12,
    hint: 'One arm high, the other at rest. No strings bind — a breath before the fair gets loud.',
  },
  {
    id: 5, name: 'The Tightrope Waltz', act: 'Act II · The Fairground',
    systems: { tension: { cap: 2 } },
    target: [0, 0, 0, 1, 3, 3, 3, 0, 2], par: 12, budget: 15,
    hint: 'New binding — sandbags: heavy pegs (2, 7, 8, 9) strain the bag, light pegs let it settle. Strain it twice and it refuses a third heavy pull.',
  },
  {
    id: 6, name: 'The Strongman\'s Lift', act: 'Act II · The Fairground',
    systems: { tension: { cap: 2 } },
    target: [1, 0, 3, 0, 0, 3, 3, 0, 0], par: 14, budget: 17,
    hint: 'Sandbags bind again (cap 2). The heavy strings bear this lift — order them around light pulls.',
  },
  {
    id: 7, name: 'The Wassail Bow', act: 'Act III · The Winter Market',
    systems: { wear: { limit: 2, waxPots: 1 } },
    target: [3, 3, 0, 3, 3, 1, 3, 0, 3], par: 12, budget: 15,
    hint: 'String wear binds: pegs fray after 2 pulls, and tonight the wax pot holds just 1. Spend it where it counts.',
  },
  {
    id: 8, name: 'The Skater\'s Reel', act: 'Act III · The Winter Market',
    systems: { wear: { limit: 2, waxPots: 1 }, tension: { cap: 3 } },
    target: [0, 3, 2, 3, 3, 0, 0, 3, 3], par: 14, budget: 17,
    hint: 'Wear and sandbags together: pegs fray after 2 pulls (1 wax), heavy pegs strain the bag (cap 3). Spread the work along the bar.',
  },
  {
    id: 9, name: 'The Lantern Parade', act: 'Act III · The Winter Market',
    systems: { tension: { cap: 2 }, wear: { limit: 3, waxPots: 1 } },
    target: [2, 2, 0, 0, 3, 1, 0, 3, 0], par: 15, budget: 18,
    hint: 'Sandbags (cap 2) and wear (fray after 3 pulls, 1 wax). Lantern high, stride long — mind the order.',
  },
  {
    id: 10, name: 'The Courtier\'s Bow', act: 'Act IV · The Royal Command',
    systems: { cue: { atMove: 9, target: [0, 3, 3, 0, 0, 2, 1, 3, 0] } },
    target: [0, 3, 2, 0, 0, 1, 1, 3, 3], par: 12, budget: 15,
    hint: 'New binding — the scene cue: at move 9 the card flips to a second pose. The house waits for the second cue before any bow.',
  },
  {
    id: 11, name: 'The Duel at Dusk', act: 'Act IV · The Royal Command',
    systems: { cue: { atMove: 10, target: [2, 0, 0, 3, 3, 0, 2, 0, 0] }, tension: { cap: 2 } },
    target: [2, 3, 2, 0, 3, 0, 3, 2, 3], par: 14, budget: 17,
    hint: 'The card flips at move 10, and sandbags strain (cap 2). En garde — twice.',
  },
  {
    id: 12, name: 'The Final Curtain', act: 'Act IV · The Royal Command',
    systems: {
      wear: { limit: 3, waxPots: 1 }, tension: { cap: 2 },
      cue: { atMove: 12, target: [0, 2, 3, 3, 0, 1, 3, 1, 3] },
    },
    target: [0, 1, 2, 0, 0, 0, 3, 0, 2], par: 16, budget: 19,
    hint: 'Everything binds: wear (fray after 3 pulls, 1 wax), sandbags (cap 2), and the card flips at move 12. Every string singing.',
  },
];

export function startPose() { return Array(9).fill(0); }

export function matchedCount(pose, target) {
  let n = 0;
  for (let i = 0; i < 9; i++) if (pose[i] === target[i]) n++;
  return n;
}
export function isPoseMatch(pose, target) {
  return matchedCount(pose, target) === 9;
}

// The pose the bow must finally match: cue.target when the scene
// cue binds, else the scene target.
export function finalTarget(scene) {
  return (scene.systems && scene.systems.cue) ? scene.systems.cue.target : scene.target;
}

// Which pose the card shows at `moves` (first pose before the flip).
export function cueTargetAt(scene, moves) {
  if (scene.systems && scene.systems.cue && moves >= scene.systems.cue.atMove) {
    return scene.systems.cue.target;
  }
  return scene.target;
}

export function createState(scene) {
  const sys = scene.systems || {};
  return {
    sceneId: scene.id, pose: startPose(), target: scene.target.slice(),
    moves: 0, budget: scene.budget, par: scene.par,
    status: 'playing', // playing | won | lost
    lastDenial: null,
    wear: sys.wear
      ? { pulls: Array(9).fill(0), limit: sys.wear.limit, waxPots: sys.wear.waxPots }
      : null,
    tension: sys.tension ? { strain: 0, cap: sys.tension.cap } : null,
    cue: sys.cue
      ? { atMove: sys.cue.atMove, target: sys.cue.target.slice(), flipped: false }
      : null,
  };
}

export function cloneState(state) {
  return {
    ...state,
    pose: state.pose.slice(),
    target: state.target.slice(),
    wear: state.wear ? { ...state.wear, pulls: state.wear.pulls.slice() } : null,
    tension: state.tension ? { ...state.tension } : null,
    cue: state.cue ? { ...state.cue, target: state.cue.target.slice() } : null,
  };
}

function deny(state, reason) {
  state.lastDenial = reason;
  return { ok: false, reason };
}

// The card flips when the move count reaches atMove after any
// move-spending action. Returns true on the action that flips it.
function maybeFlip(state) {
  if (state.cue && !state.cue.flipped && state.moves >= state.cue.atMove) {
    state.cue.flipped = true;
    state.target = state.cue.target.slice();
    return true;
  }
  return false;
}

// Pull peg `peg` (0-based). One move. Named denials cost nothing.
export function applyPeg(state, peg) {
  if (state.status !== 'playing') {
    return deny(state, 'The scene is over — raise the curtain again (R).');
  }
  if (!Number.isInteger(peg) || peg < 0 || peg > 8) {
    return deny(state, `There is no peg ${peg + 1} on the bar.`);
  }
  if (state.moves >= state.budget) {
    return deny(state, 'No moves left — the candles are out.');
  }
  if (state.wear) {
    const reason = wearDenial(state.wear, peg);
    if (reason) return deny(state, reason);
  }
  if (state.tension) {
    const reason = tensionDenial(state.tension, peg);
    if (reason) return deny(state, reason);
  }
  const p = PEGS[peg];
  state.pose[p.joint] = (state.pose[p.joint] + 1) % NOTCHES;
  state.pose[p.up] = (state.pose[p.up] + 1) % NOTCHES;
  state.pose[p.down] = (state.pose[p.down] + NOTCHES - 1) % NOTCHES;
  state.moves++;
  if (state.wear) recordPull(state.wear, peg);
  if (state.tension) recordStrain(state.tension, peg);
  state.lastDenial = null;
  const cueFlipped = maybeFlip(state);
  if (state.moves >= state.budget) state.status = 'lost';
  return { ok: true, peg, matched: matchedCount(state.pose, state.target), cueFlipped };
}

// Wax a frayed peg: one move and one wax pot, pull count resets.
// Named denials cost nothing.
export function applyWax(state, peg) {
  if (state.status !== 'playing') {
    return deny(state, 'The scene is over — raise the curtain again (R).');
  }
  if (!Number.isInteger(peg) || peg < 0 || peg > 8) {
    return deny(state, `There is no peg ${peg + 1} on the bar.`);
  }
  if (!state.wear) {
    return deny(state, 'No string wear binds this scene — the wax stays in its pot.');
  }
  if (state.wear.pulls[peg] < state.wear.limit) {
    return deny(state, `Peg ${peg + 1} is not frayed yet — save the wax for a frayed string.`);
  }
  if (state.wear.waxPots <= 0) {
    return deny(state, 'The wax pot is empty — that string must fray as it lies.');
  }
  if (state.moves >= state.budget) {
    return deny(state, 'No moves left — the candles are out.');
  }
  state.wear.waxPots--;
  state.wear.pulls[peg] = 0;
  state.moves++;
  state.lastDenial = null;
  const cueFlipped = maybeFlip(state);
  if (state.moves >= state.budget) state.status = 'lost';
  return { ok: true, peg, wax: true, matched: matchedCount(state.pose, state.target), cueFlipped };
}

// Take a bow: one move. Wins only on the exact showing cue pose;
// a wrong bow is spent, named, and the scene plays on if moves
// remain. Before the flip no bow lands at all — the bow is judged
// against the cue showing when taken, then the card flips if the
// move count has reached atMove and the scene continues.
export function applyBow(state) {
  if (state.status !== 'playing') {
    return deny(state, 'The scene is over — raise the curtain again (R).');
  }
  if (state.moves >= state.budget) {
    return deny(state, 'No moves left — the candles are out.');
  }
  state.moves++;
  if (state.cue && !state.cue.flipped) {
    const reason = 'The card has not flipped yet — the house waits for the second cue. The bow is spent.';
    state.lastDenial = reason;
    const cueFlipped = maybeFlip(state);
    if (state.moves >= state.budget) state.status = 'lost';
    return { ok: false, reason, matched: matchedCount(state.pose, state.target), cueFlipped };
  }
  if (isPoseMatch(state.pose, state.target)) {
    state.status = 'won';
    state.lastDenial = null;
    return { ok: true, won: true, matched: 9, cueFlipped: false };
  }
  const off = 9 - matchedCount(state.pose, state.target);
  const reason = `Not the cue pose — ${off} joint${off === 1 ? '' : 's'} off. The bow is spent.`;
  state.lastDenial = reason;
  if (state.moves >= state.budget) state.status = 'lost';
  return { ok: false, reason, matched: 9 - off, cueFlipped: false };
}

export function scoreFor(state) {
  if (state.status !== 'won') return matchedCount(state.pose, state.target) * 25;
  const spare = state.budget - state.moves;
  const parActions = state.par + 1; // actions at par + the bow
  const rankBonus = state.moves <= parActions ? 250 : 0;
  const waxBonus = state.wear ? state.wear.waxPots * 40 : 0;
  const settleBonus = state.tension ? (state.tension.cap - state.tension.strain) * 25 : 0;
  return 1000 + spare * 100 + rankBonus + waxBonus + settleBonus;
}

export function rankFor(state) {
  if (state.status !== 'won') return null;
  if (state.moves <= state.par + 1) return 'S';
  if (state.moves <= state.par + 2) return 'A';
  return 'B';
}

// ---- Depth-system helpers (shared by the sim, UI and tests) ----

// (a) String wear & wax.
export function createWear(limit = 3, waxPots = 2) {
  return { pulls: Array(9).fill(0), limit, waxPots };
}
export function wearDenial(wear, peg) {
  if (wear.pulls[peg] >= wear.limit) {
    return `Peg ${peg + 1} is frayed through — wax it (W, then peg ${peg + 1}) before it snaps.`;
  }
  return null;
}
export function recordPull(wear, peg) { wear.pulls[peg]++; }

// (b) Sandbag tension: strain, not a pool — heavy pegs strain the
// bag +1, light pegs settle it −1 (floor 0), and a heavy pull
// that would pass the cap is denied by name. (The M1 pool-cost
// model was rejected at M4: route tension cost is near-invariant,
// so a tight pool is silent doom; strain makes ORDER the decision.)
export function createTension(cap) { return { strain: 0, cap }; }
export function strainDelta(peg) { return HEAVY_PEGS.has(peg) ? 1 : -1; }
export function tensionDenial(tension, peg) {
  if (HEAVY_PEGS.has(peg) && tension.strain + 1 > tension.cap) {
    return `The sandbag is straining at ${tension.strain}/${tension.cap} — pull a light peg to let it settle.`;
  }
  return null;
}
export function recordStrain(tension, peg) {
  tension.strain = HEAVY_PEGS.has(peg)
    ? tension.strain + 1
    : Math.max(0, tension.strain - 1);
}

export const SYSTEM_DEFS = [
  { id: 'wear', name: 'String wear', bindsAt: 3, blurb: 'from scene 3 — pegs fray; wax is scarce' },
  { id: 'tension', name: 'Sandbags', bindsAt: 5, blurb: 'from scene 5 — heavy pegs strain the bag' },
  { id: 'cue', name: 'Scene cue', bindsAt: 10, blurb: 'from scene 10 — the card flips mid-scene' },
];

// ---- Solvers ----
//
// solveUnconstrained: exact BFS over peg pulls ignoring every
// bound system (the M1–M3 solver). Accepts a scene (aims at its
// final target) or a bare target pose. Returns a shortest peg list.
export function solveUnconstrained(sceneOrTarget) {
  const target = Array.isArray(sceneOrTarget) ? sceneOrTarget : finalTarget(sceneOrTarget);
  const start = startPose();
  const key = (s) => s.join('');
  const targetKey = key(target);
  if (key(start) === targetKey) return [];
  const prev = new Map([[key(start), null]]);
  let queue = [start];
  while (queue.length) {
    const next = [];
    for (const pose of queue) {
      for (let peg = 0; peg < 9; peg++) {
        const probe = {
          status: 'playing', moves: 0, budget: Infinity,
          pose: pose.slice(), target, lastDenial: null,
          wear: null, tension: null, cue: null,
        };
        applyPeg(probe, peg);
        const k = key(probe.pose);
        if (prev.has(k)) continue;
        prev.set(k, { from: key(pose), peg });
        if (k === targetKey) {
          const path = [];
          let cur = k;
          while (prev.get(cur)) { path.unshift(prev.get(cur).peg); cur = prev.get(cur).from; }
          return path;
        }
        next.push(probe.pose);
      }
    }
    queue = next;
  }
  return null;
}

// Exact unconstrained pose distance to a target, by BFS over
// inverse pulls (4^9 poses), cached per target. This is the A*
// heuristic: admissible because wax never moves the pose and no
// system can shorten the pull count to the final pose.
const POW4 = Array.from({ length: 9 }, (_, i) => 4 ** i);
const poseCode = (pose) => pose.reduce((a, v, i) => a + v * POW4[i], 0);
const distCache = new Map();
function distTable(target) {
  const startCode = poseCode(target);
  const cached = distCache.get(startCode);
  if (cached) return cached;
  const dist = new Int16Array(4 ** 9).fill(-1);
  dist[startCode] = 0;
  let frontier = [startCode];
  const digits = new Array(9);
  while (frontier.length) {
    const next = [];
    for (const c of frontier) {
      let x = c;
      for (let i = 0; i < 9; i++) { digits[i] = x % 4; x = (x / 4) | 0; }
      for (let peg = 0; peg < 9; peg++) {
        const p = PEGS[peg];
        // Predecessor pose: joint −1, up −1, down +1 (inverse pull).
        let nc = c;
        nc += (((digits[p.joint] + 3) % 4) - digits[p.joint]) * POW4[p.joint];
        nc += (((digits[p.up] + 3) % 4) - digits[p.up]) * POW4[p.up];
        nc += (((digits[p.down] + 1) % 4) - digits[p.down]) * POW4[p.down];
        if (dist[nc] === -1) { dist[nc] = dist[c] + 1; next.push(nc); }
      }
    }
    frontier = next;
  }
  distCache.set(startCode, dist);
  return dist;
}

// Exact A* over the full bound state (pose, pulls, wax pots,
// strain, flipped, moves) through applyPeg / applyWax clones.
// Returns a shortest action list [{type:'peg',peg}|{type:'wax',peg}]
// reaching the final pose with the card flipped — the bow itself
// is not counted (par is actions before the bow). Dominance
// pruning: same pose + flipped, moves ≤, pulls componentwise ≤,
// wax ≥, strain ≤; pre-flip, equal moves are required (an earlier
// arrival is not strictly dominant when the flip is still owed).
export function solve(scene) {
  const target = finalTarget(scene);
  const targetCode = poseCode(target);
  const dist = distTable(target);
  const start = createState(scene);
  start.budget = Infinity; // par is certified, not assumed
  const heuristic = (st) => {
    let h = dist[poseCode(st.pose)];
    if (st.cue && !st.cue.flipped) h = Math.max(h, st.cue.atMove - st.moves);
    return h;
  };
  const isGoal = (st) => poseCode(st.pose) === targetCode && (!st.cue || st.cue.flipped);

  // Binary heap ordered by f, then h (deepest-first tie-break).
  const heap = [];
  const before = (a, b) => a.f < b.f || (a.f === b.f && a.h < b.h);
  const heapPush = (node) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(heap[i], heap[parent])) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && before(heap[l], heap[m])) m = l;
        if (r < heap.length && before(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  const frontier = new Map(); // pose|flipped[|moves] -> Pareto entries
  const dominated = (st) => {
    const flipped = !st.cue || st.cue.flipped;
    const preFlip = st.cue && !st.cue.flipped;
    const key = poseCode(st.pose) + '|' + (flipped ? 1 : 0) + (preFlip ? '|' + st.moves : '');
    const pulls = st.wear ? st.wear.pulls : null;
    const wax = st.wear ? st.wear.waxPots : 0;
    const strain = st.tension ? st.tension.strain : 0;
    const list = frontier.get(key) || [];
    for (const e of list) {
      if (e.moves <= st.moves && e.wax >= wax && e.strain <= strain
        && (!pulls || pulls.every((v, i) => e.pulls[i] <= v))) return true;
    }
    const kept = list.filter((e) => !(st.moves <= e.moves && wax >= e.wax
      && strain <= e.strain && (!pulls || e.pulls.every((v, i) => pulls[i] <= v))));
    kept.push({ moves: st.moves, pulls: pulls ? pulls.slice() : null, wax, strain });
    frontier.set(key, kept);
    return false;
  };

  heapPush({ st: start, f: heuristic(start), h: heuristic(start), path: [] });
  while (heap.length) {
    const { st, path } = heapPop();
    if (isGoal(st)) return path;
    if (dominated(st)) continue;
    for (let peg = 0; peg < 9; peg++) {
      const ns = cloneState(st);
      if (!applyPeg(ns, peg).ok) continue;
      const h = heuristic(ns);
      heapPush({ st: ns, f: ns.moves + h, h, path: [...path, { type: 'peg', peg }] });
    }
    if (st.wear) {
      for (let peg = 0; peg < 9; peg++) {
        if (st.wear.pulls[peg] < st.wear.limit) continue;
        const ns = cloneState(st);
        if (!applyWax(ns, peg).ok) continue;
        const h = heuristic(ns);
        heapPush({ st: ns, f: ns.moves + h, h, path: [...path, { type: 'wax', peg }] });
      }
    }
  }
  return null;
}
