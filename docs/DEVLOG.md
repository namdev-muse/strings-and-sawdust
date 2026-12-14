# Strings & Sawdust — devlog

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
