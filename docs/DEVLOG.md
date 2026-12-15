# Strings & Sawdust — devlog

## v1.0.0 — release (2026-12-15)

- M6 release gate: M1–M5 done and live-playtested FUN GO, visual scorecard 2.7 average with no category below 2 (hero/world/lighting/UI 3). Release-only version bump from the playtested v0.5.1 build — no gameplay, feel or UI changes. Final live playthrough on v1.0.0 before tagging.

## v0.5.1 — live-playtest fixes (2026-12-15)

- Live FUN GO (Scene 1 rank S 1450, Scene 12 responsive), with
  defects: head floated above the collar (no neck), house-flat
  windows peeked from behind curtains as floating rectangles,
  footlights half-clipped, audience below frame, result panel
  covered the bow flourish. Fixed: skin neck + gilt joint ball,
  houses moved inside the curtain line with cream window frames,
  footlights/audience raised, complete panel delayed to 1.75s
  so the flourish plays uncovered, petals enlarged.

## v0.5.0 — M5 PEAK graphics + menu max-out (2026-12-15)

- Menu is a showpiece now: the playbill splits into two gilt
  plates (title/blurb/systems left, scene cards right) and the
  dancing marionette holds centre stage in the gap, strings and
  control bar visible; the camera eases back to centre in play.
  Tonight's takings (total best score + ranks) fill the left
  plate — progression on the menu, not just in the save.
- Authored forms first: apron with pocket and gilt trim,
  scalloped cream underskirt, striped stocking rings, shoe
  buckles, puff sleeves, bodice buttons, necklace, sash bow,
  feathered hat, painted mouth and hair bow.
- Materials: procedural canvas textures — walnut grain with
  knots (floor, proscenium, control bar), crimson velvet with
  gilt damask diamonds (curtains, valance), brocade dots on the
  dress. No flat-fill hero/world surfaces left.
- Stage dressing: gilt rosettes + crimson beads on the arch,
  column fluting, valance scallops with tassels, painted house
  flats with lit windows, lamp posts, sandbag stacks on ropes
  with pulleys and a wax pot on a stool at the wings — the depth
  systems' props live in the world. Backdrop repainted with a
  church spire, chimneys with smoke, moon halo, brush streaks
  and cross-barred windows.
- Lighting: warm spotlight from the flies with a visible beam,
  footlight glow sprites; footlights and audience (shoulders,
  top hats, bowlers) raised into the landscape frame so the
  bow flourish reads. Portrait crest shrunk with a gilt ring.
- UI kit: paper-ruled cue card with gilt inner rule, wood-grain
  peg buttons, sheen sweep on primary buttons, larger FRAYED
  labels and wear pips (M4 defects).

## v0.4.0 — M4 depth systems bind (2026-12-15)

- The three seeded systems now bind, one at a time, then
  combine: string wear from scene 3 (fray after 2 pulls, wax
  pots 2, tightening to 1; limit 3 late), sandbags from scene 5
  (cap 2, cap 3 in scene 8), the scene cue from scene 10
  (flips at moves 9/10/12), all three together in scene 12.
  Scene 4 is a deliberate rest beat with nothing bound.
- Sandbag model changed from the M1 pool-cost sketch to strain:
  heavy pegs (2, 7, 8, 9) strain the bag +1, light pegs settle
  it −1, a heavy pull past the cap is denied by name. Route
  tension cost under a pool is near-invariant, so a tight pool
  is silent doom; strain makes pull ORDER the decision.
- Cue first poses sit on an unconstrained shortest route to the
  hidden second pose (dist(start,A) = flip move), so the first
  card is a true waypoint. No bow lands before the flip; a bow
  on the flip move is judged against the first cue, then the
  card flips.
- Pars recertified under the bound systems by an exact A*
  solver over the full state (pose, pulls, wax, strain, flip,
  moves) with an exact pose-distance heuristic and Pareto
  dominance: 8,10,13 | 9,12,14 | 12,14,15 | 12,14,16 — wear
  costs scenes 7 and 8 one action each over their M2 pars;
  budgets stay par + 3. All 12 solve in well under a second.
  Ablations in bot tests prove each system bites: unconstrained
  routes fray on wear scenes, heavy-first orderings strain out
  on every tension scene, and bowing to the first cue after the
  flip fails.
- UI: cue-card chips become live gauges (wax pots + frayed
  count, strain pips, flip countdown → "second cue!"); sealed
  chips name their binding scene. Peg buttons show wear pips,
  a FRAYED label and heavy-peg badges; wax mode (W or the Wax
  button) outlines frayed pegs. Card-flip animation with toast,
  pop and chime; fray/strain pops; denial wiggles on the
  relevant gauge. Scene cards name bound systems; how-to and
  menu explain the three bindings. Score adds unspent wax
  (+40/pot) and settled strain (+25/step).

## v0.3.1 — playtest legibility fixes (2026-12-15)

Live FUN playtest GO (Scene 1 rank S at par, Scene 6 heavy pegs
responsive), with defects: denial toast unreadable behind the
HUD/control bar, pose/applause pops low-contrast, petals square.
Fixed: toast rehomed above the peg bar with a gilt plate, pops
centred cream-on-crimson outline, round petal sprites. Noted for
M5: menu panel hides the dancing marionette; footlights/audience
sit below the peg-bar frame so flare/bounce barely read.

## v0.3.0 — M3 feel & juice (2026-12-15)

- Every pull now reads as three events: the pulled joint leads,
  the lifted joint follows, the counter-string falls last, each
  on its own easeOutBack spring overshooting its notch. The
  three strings vibrate as standing waves and glow gilt while
  they sing; the peg dips, the control bar tilts toward the
  pull, joint balls pop, heavy pegs shake loose a puff of dust.
- Sound: per-peg plucked-string voices (pitch sag, pick
  transient, low body thump on the heavy torso/leg/twist pegs),
  a chime ladder that climbs as joints strike the cue, a soft
  slip tone when a joint falls off, and the waltz gains a
  harmony line at 5/9 joints and a music-box sparkle at 8/9.
- The bow is a flourish: curtain sway, bouncing audience
  silhouettes, footlight flare, gilt-petal bursts, applause
  pops and claps, and a slow camera push-in as the pose
  assembles. A wrong bow wiggles the cue card and bow button
  and shakes the marionette's head — denial you can see.
- Candle HUD: a wax candle burns down with the move budget
  (flame shrinks and reddens under 4 moves), and the stage
  footlights dim in step. HUD par now reads "par N with bow".
- Idle states: the marionette dances gently on the menu,
  breathes and sways when left waiting mid-scene, and slumps
  on her strings when the candles die.
- Peg sub-labels no longer wrap ("↑ForeR ↓ArmL", one line).

## v0.2.0 — M2 level craft (2026-12-15)

- 12 scenes in four acts (Village Green, Fairground, Winter
  Market, Royal Command), sawtooth pars 8,10,13 | 9,12,14 |
  11,13,15 | 12,14,16 — a rest beat opens each act, peaks rise.
  Every par BFS-certified through applyPeg; budgets par + 3.
- Depth-system seeds planted: heavy-peg poses (Strongman's
  Lift, Lantern Parade — sandbag tension), long poses no peg
  carries alone (Skater's Reel, Final Curtain — string wear),
  court poses built for a cue flip (Courtier's Bow, Duel).
- Playbill: act headings, compact two-column scene cards,
  locked scenes as dark silhouettes ("not yet billed").
- M1 defect fixes: larger cue pips with gilt target dot + legend,
  peg bar lifted off the viewport bottom, larger peg sub-labels,
  control-bar number discs lowered clear of the HUD.
- Bot gates extended to all 12: solver wins at par; random
  0/500, greedy first-wrong, greedy lookahead, same-peg and
  no-input all fail every scene.

## v0.1.0 — M1 core (2026-12-14, built locally by the chain)

Game #45, third 3D game of the loop. A marionette pose puzzle:
nine string pegs, each advancing its own joint one of four
notches, lifting a coupled joint and dropping a counter-string
joint. Match the cue card exactly, then spend a move to bow.

- 3 scenes, BFS-certified pars 8/10/13 (budget par + 3).
- Depth systems defined + unit-tested in physics.js, locked in
  the UI as "?" cue-card chips: string wear & wax, scene cue
  flip, sandbag tension.
- Bot gates: solver wins at par; random 0/500, greedy
  first-wrong, greedy lookahead, same-peg and no-input all fail
  every scene.
- Not yet live: the first milestone run creates the repo,
  uploads, verifies live, and runs the first live FUN playtest.
