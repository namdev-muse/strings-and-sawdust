// Strings & Sawdust v0.2.0 — pure simulation. No DOM, no canvas,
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

export const VERSION = '0.2.0';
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

// Pars are peg taps, BFS-certified in tests through applyPeg
// itself. Budget = par + 3 actions (the bow itself is one action,
// leaving two spare taps). Rank S at par + 1 actions.
// Twelve scenes in four acts, sawtooth pars (a rest beat opens
// each act, peaks rise 13/14/15/16). `seed` names the depth
// system the pose leans on — planted at M2, binding at M4:
// heavy-peg poses (tension), long poses no single peg can carry
// (wear), and late poses built to survive a cue flip (cue).
export const SCENES = [
  {
    id: 1, name: 'First Cue', act: 'Act I · The Village Green', seed: null,
    target: [1, 3, 1, 2, 0, 0, 3, 2, 0], par: 8, budget: 11,
    hint: 'Every peg pulls three strings. Plan the whole pose, then bow.',
  },
  {
    id: 2, name: 'The Miller\'s Dance', act: 'Act I · The Village Green', seed: null,
    target: [1, 2, 2, 3, 0, 2, 2, 3, 3], par: 10, budget: 13,
    hint: 'Counter-strings fall as others rise. Count the falls too.',
  },
  {
    id: 3, name: 'The Star Turn', act: 'Act I · The Village Green', seed: 'wear',
    target: [2, 0, 2, 2, 0, 0, 3, 3, 1], par: 13, budget: 16,
    hint: 'Thirteen pulls at par. The audience is already hushed.',
  },
  {
    id: 4, name: 'The Juggler\'s Rest', act: 'Act II · The Fairground', seed: null,
    target: [3, 1, 3, 3, 0, 0, 0, 3, 0], par: 9, budget: 12,
    hint: 'One arm high, the other at rest. A breath before the fair gets loud.',
  },
  {
    id: 5, name: 'The Tightrope Waltz', act: 'Act II · The Fairground', seed: null,
    target: [0, 0, 0, 1, 3, 3, 3, 0, 2], par: 12, budget: 15,
    hint: 'Legs split over the rope, one arm for balance. Mind the twist.',
  },
  {
    id: 6, name: 'The Strongman\'s Lift', act: 'Act II · The Fairground', seed: 'tension',
    target: [1, 0, 3, 0, 0, 3, 3, 0, 0], par: 14, budget: 17,
    hint: 'The heavy strings — torso, legs, twist — bear this lift. Feel their weight.',
  },
  {
    id: 7, name: 'The Wassail Bow', act: 'Act III · The Winter Market', seed: null,
    target: [3, 3, 0, 3, 3, 1, 3, 0, 3], par: 11, budget: 14,
    hint: 'A deep bow to the market crowd, cup raised, head turned.',
  },
  {
    id: 8, name: 'The Skater\'s Reel', act: 'Act III · The Winter Market', seed: 'wear',
    target: [0, 3, 2, 3, 3, 0, 0, 3, 3], par: 13, budget: 16,
    hint: 'No one peg can carry the whole reel — spread the work along the bar.',
  },
  {
    id: 9, name: 'The Lantern Parade', act: 'Act III · The Winter Market', seed: 'tension',
    target: [2, 2, 0, 0, 3, 1, 0, 3, 0], par: 15, budget: 18,
    hint: 'Lantern high, stride long. The heavy strings do most of the walking.',
  },
  {
    id: 10, name: 'The Courtier\'s Bow', act: 'Act IV · The Royal Command', seed: 'cue',
    target: [0, 3, 3, 0, 0, 2, 1, 3, 0], par: 12, budget: 15,
    hint: 'Court manners: bow deep, one arm swept wide. They say the card flips at court…',
  },
  {
    id: 11, name: 'The Duel at Dusk', act: 'Act IV · The Royal Command', seed: 'cue',
    target: [2, 0, 0, 3, 3, 0, 2, 0, 0], par: 14, budget: 17,
    hint: 'En garde. A pose this sharp may not be the last the card demands.',
  },
  {
    id: 12, name: 'The Final Curtain', act: 'Act IV · The Royal Command', seed: 'wear',
    target: [0, 2, 3, 3, 0, 1, 3, 1, 3], par: 16, budget: 19,
    hint: 'Sixteen pulls, every string singing. Take the bow of the season.',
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

export function createState(scene) {
  return {
    sceneId: scene.id, pose: startPose(), target: scene.target.slice(),
    moves: 0, budget: scene.budget, par: scene.par,
    status: 'playing', // playing | won | lost
    lastDenial: null,
  };
}

function deny(state, reason) {
  state.lastDenial = reason;
  return { ok: false, reason };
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
  const p = PEGS[peg];
  state.pose[p.joint] = (state.pose[p.joint] + 1) % NOTCHES;
  state.pose[p.up] = (state.pose[p.up] + 1) % NOTCHES;
  state.pose[p.down] = (state.pose[p.down] + NOTCHES - 1) % NOTCHES;
  state.moves++;
  state.lastDenial = null;
  if (state.moves >= state.budget) state.status = 'lost';
  return { ok: true, peg, matched: matchedCount(state.pose, state.target) };
}

// Take a bow: one move. Wins only on the exact cue pose; a wrong
// bow is spent, named, and the scene plays on if moves remain.
export function applyBow(state) {
  if (state.status !== 'playing') {
    return deny(state, 'The scene is over — raise the curtain again (R).');
  }
  if (state.moves >= state.budget) {
    return deny(state, 'No moves left — the candles are out.');
  }
  state.moves++;
  if (isPoseMatch(state.pose, state.target)) {
    state.status = 'won';
    state.lastDenial = null;
    return { ok: true, won: true, matched: 9 };
  }
  const off = 9 - matchedCount(state.pose, state.target);
  const reason = `Not the cue pose — ${off} joint${off === 1 ? '' : 's'} off. The bow is spent.`;
  state.lastDenial = reason;
  if (state.moves >= state.budget) state.status = 'lost';
  return { ok: false, reason, matched: 9 - off };
}

export function scoreFor(state) {
  if (state.status !== 'won') return matchedCount(state.pose, state.target) * 25;
  const spare = state.budget - state.moves;
  const parActions = state.par + 1; // peg taps at par + the bow
  const rankBonus = state.moves <= parActions ? 250 : 0;
  return 1000 + spare * 100 + rankBonus;
}

export function rankFor(state) {
  if (state.status !== 'won') return null;
  if (state.moves <= state.par + 1) return 'S';
  if (state.moves <= state.par + 2) return 'A';
  return 'B';
}

// Exact BFS over peg pulls (through the same transition applyPeg
// uses), returning a shortest peg sequence to the target pose.
export function solve(scene) {
  const start = startPose();
  const key = (s) => s.join('');
  const targetKey = key(scene.target);
  if (key(start) === targetKey) return [];
  const prev = new Map([[key(start), null]]);
  let queue = [start];
  while (queue.length) {
    const next = [];
    for (const pose of queue) {
      for (let peg = 0; peg < 9; peg++) {
        const probe = { status: 'playing', moves: 0, budget: 1e9, pose: pose.slice(), target: scene.target, lastDenial: null };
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

// ---- Depth systems: defined + unit-tested at M1, locked in the
// UI as "?" cue-card chips; they bind one at a time in M4. ----

// (a) String wear & wax: a peg frays after `limit` pulls and is
// denied by name until waxed; wax pots are limited per scene.
export function createWear(limit = 3, waxPots = 2) {
  return { pulls: Array(9).fill(0), limit, waxPots };
}
export function wearDenial(wear, peg) {
  if (wear.pulls[peg] >= wear.limit) {
    return `Peg ${peg + 1} is frayed through — wax it before it snaps.`;
  }
  return null;
}
export function recordPull(wear, peg) { wear.pulls[peg]++; }
export function applyWax(wear, peg) {
  if (wear.waxPots <= 0) return { ok: false, reason: 'The wax pot is empty.' };
  if (wear.pulls[peg] === 0) return { ok: false, reason: `Peg ${peg + 1} is sound — save the wax.` };
  wear.waxPots--;
  wear.pulls[peg] = 0;
  return { ok: true };
}

// (b) Scene cue: at a named move the cue card flips to a second
// pose; the bow must match whichever cue is showing.
export function cueTargetAt(scene, moves) {
  if (scene.cue && moves >= scene.cue.atMove) return scene.cue.target;
  return scene.target;
}

// (c) Sandbag tension: heavy pegs (torso, legs, twist) cost 2
// tension a pull, light pegs 1; the bag holds a named pool and
// spare tension scores. Running dry denies the pull by name.
export const HEAVY_PEGS = new Set([1, 6, 7, 8]);
export function tensionCost(peg) { return HEAVY_PEGS.has(peg) ? 2 : 1; }
export function createTension(pool) { return { pool, left: pool }; }
export function spendTension(tension, peg) {
  const cost = tensionCost(peg);
  if (cost > tension.left) {
    return { ok: false, reason: `The sandbag is spent — peg ${peg + 1} needs ${cost} tension, ${tension.left} left.` };
  }
  tension.left -= cost;
  return { ok: true, cost };
}

export const SYSTEM_DEFS = [
  { id: 'wear', name: 'String wear', blurb: 'pegs fray; wax is scarce' },
  { id: 'cue', name: 'Scene cue', blurb: 'the card flips mid-scene' },
  { id: 'tension', name: 'Sandbags', blurb: 'heavy pegs cost double' },
];
