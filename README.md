# Strings & Sawdust

A 3D marionette pose puzzle. The little theatre is full, the
marionette hangs slack on her strings, and the cue card demands an
exact pose. Work the control bar one peg at a time — every peg
pulls three strings — strike the pose, and take your bow before
the candles run out.

**Play:** https://namdev-muse.github.io/strings-and-sawdust/
(12 scenes in four acts; string wear, sandbags and the scene cue
bind one at a time, then combine)

![Menu](docs/screenshots/menu-1280x720.png)
![Gameplay](docs/screenshots/gameplay-1280x720.png)

## How to play

- **Pull a peg** (tap, keys 1–9, or arrows + Enter). Each peg
  advances its own joint one notch (four notches per joint),
  lifts a coupled joint, and lets a counter-string joint fall.
  Peg labels name all three strings.
- The **cue card** shows the exact pose joint by joint: filled
  pips are where the marionette is, gilt rings where she must be.
  Matched joints stamp ✓. The card never tells you which pegs
  to pull.
- When the pose matches exactly, **take a bow** (Space) to end
  the scene. The bow costs a move; a bow to the wrong pose is
  spent and named.
- Win within the move budget; match par for rank S. Best score
  and rank per scene are saved.
- **String wear** binds from scene 3: a peg frays after a named
  number of pulls (pips on its button show the wear) and refuses
  further pulls until waxed. Wax with **W** then the peg, or the
  Wax button — it costs a move and one of the scene's wax pots.
  Unspent wax scores.
- **Sandbags** bind from scene 5: the heavy pegs (2, 7, 8, 9)
  strain the bag, light pegs let it settle. At full strain the
  bag refuses another heavy pull, so the order of pulls is the
  decision. A settled bag scores.
- The **scene cue** binds from scene 10: at a named move the cue
  card flips to a second pose, hidden until the flip. No bow
  lands before the flip. Late scenes bind all three at once —
  scene 12 binds wear, sandbags and the flip together.

Controls: tap / 1–9 pull · arrows choose · Enter pulls · W wax ·
Space bows · R restage · P pause · M mute.

## Tech

- Three.js 0.160.0 via CDN import map, no build step, static
  files on GitHub Pages.
- `physics.js` is the pure simulation (no DOM, no randomness):
  pose state, peg coupling, bow, scoring, the three bound depth
  systems, and an exact A* solver (full bound state, exact
  pose-distance heuristic) that certifies every par.
- `game.js` renders the candlelit stage: proscenium, velvet
  curtains, painted backdrop, footlights, audience silhouettes
  and the authored marionette rig with live strings.
- Deep link for playtests: `?level=N` (and `?unlock=1`).

## Tests

```
npm run smoke         # sim: pars, denials, bow, bound depth systems
npm run bot           # solver wins; bots fail; system ablations
npm run render-check  # headless browser: menu, play, win, settings
npm run tail-check    # size sweep overflow + deep links
npm run screenshots   # README / scorecard captures
```

## Version

v1.0.0 — release. Twelve scenes, string wear & wax, sandbag strain and the scene-cue flip all bound and combined; PEAK playbill menu and candlelit stage; solver-certified pars; visual scorecard 2.7 average, no category below 2.
v0.5.1 — live-playtest fixes: neck + gilt joint ball (head read
floating), house flats moved inside the curtain line with framed
windows, footlights/audience raised into frame, bow flourish
plays uncovered before the result panel, larger petals.
v0.5.0 — PEAK graphics + menu max-out: the playbill splits into
two gilt plates with the dancing marionette centre stage between
them; procedural walnut grain, velvet damask and dress brocade;
apron/pocket/scalloped underskirt/striped stockings/feathered hat
costume detail; carved rosettes, column fluting, valance scallops
and tassels; house flats, lamp posts, sandbag stacks and a wax
pot at the wings; spotlight beam + footlight glow brought into
frame; audience shoulders and varied hats; richer painted
backdrop (spire, chimneys, moon halo); larger frayed labels.
v0.4.1 — wax confirmation toast; finale panel button fix.
v0.4.0 — M4 depth systems bind: string wear & wax (scene 3),
sandbag strain (scene 5; heavy pegs strain, light pegs settle —
order is the decision), and the scene-cue card flip (scene 10),
combining through scene 12. Live cue-card gauges, peg wear pips
and frayed labels, heavy-peg badges, wax mode (W), card-flip
moment, system score bonuses. Pars recertified under the bound
systems by exact A*: 8,10,13 | 9,12,14 | 12,14,15 | 12,14,16.

v0.3.1 — live-playtest legibility fixes: denial toast moved clear
of the HUD, applause/pose pops outlined to read on the backdrop,
round gilt petals.

v0.3.0 — M3 feel & juice: staggered overshoot pose springs,
vibrating gilt strings, per-peg pluck voices + matched-joint
chime ladder, bow flourish (curtain sway, applause, footlight
flare, gilt petals), denial wiggle, candle burn-down HUD with
dimming footlights, music lift as the pose assembles, idle
dance / breathing / slump states.

v0.2.0 — M2 level craft: 12 scenes in four acts, sawtooth pars
8,10,13 | 9,12,14 | 11,13,15 | 12,14,16 (scenes 7/8 later +1
under bound wear), locked playbill
silhouettes, depth-system seeds planted in scene design.

v0.1.0 — M1 core: 3 scenes (pars 8/10/13), cue card, bow,
depth systems seeded and locked as "?" chips.
