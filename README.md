# Strings & Sawdust

A 3D marionette pose puzzle. The little theatre is full, the
marionette hangs slack on her strings, and the cue card demands an
exact pose. Work the control bar one peg at a time — every peg
pulls three strings — strike the pose, and take your bow before
the candles run out.

**Play:** https://namdev-muse.github.io/strings-and-sawdust/
(12 scenes in four acts; depth systems bind in later scenes)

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
- Later scenes bind **string wear** (pegs fray; wax is scarce),
  the **scene cue** (the card flips mid-scene) and **sandbags**
  (heavy pegs cost double tension).

Controls: tap / 1–9 pull · arrows choose · Enter pulls ·
Space bows · R restage · P pause · M mute.

## Tech

- Three.js 0.160.0 via CDN import map, no build step, static
  files on GitHub Pages.
- `physics.js` is the pure simulation (no DOM, no randomness):
  pose state, peg coupling, bow, scoring, an exact BFS solver
  that certifies every par, and the three depth systems.
- `game.js` renders the candlelit stage: proscenium, velvet
  curtains, painted backdrop, footlights, audience silhouettes
  and the authored marionette rig with live strings.
- Deep link for playtests: `?level=N` (and `?unlock=1`).

## Tests

```
npm run smoke         # sim: pars, denials, bow, depth systems
npm run bot           # solver wins; random/greedy/same-peg fail
npm run render-check  # headless browser: menu, play, win, settings
npm run tail-check    # size sweep overflow + deep links
npm run screenshots   # README / scorecard captures
```

## Version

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
8,10,13 | 9,12,14 | 11,13,15 | 12,14,16, locked playbill
silhouettes, depth-system seeds planted in scene design.

v0.1.0 — M1 core: 3 scenes (pars 8/10/13), cue card, bow,
depth systems seeded and locked as "?" chips.
