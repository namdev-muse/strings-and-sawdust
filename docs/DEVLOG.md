# Strings & Sawdust — devlog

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
