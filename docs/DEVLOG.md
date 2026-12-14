# Strings & Sawdust — devlog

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
