// Strings & Sawdust v0.5.1 — headless render check: menu renders,
// a scene starts, pegs pull, a wrong bow is named, the solver line
// wins scene 1, the bound depth systems (wear gauge + wax flow,
// strain gauge, cue countdown + flip) work through the hooks,
// settings toggles apply, no console errors.
// Run: node tests/render-check.js
import path from 'node:path';
import os from 'node:os';
import { launchGame, makeChecker } from './browser-harness.js';

const SHOTS = path.join(os.tmpdir(), 'strings-and-sawdust-render-check');
const { check, summary } = makeChecker('render-check');

async function waitIdle(page) {
  await page.waitForFunction(() => !window.__strings.info().busy, null, { timeout: 20000 });
}
async function pull(page, peg) {
  await page.evaluate((p) => window.__strings.pullPeg(p), peg);
  await waitIdle(page);
}

const game = await launchGame({ width: 1280, height: 720 });
try {
  const { page } = game;
  await game.goto('');
  let inf = await page.evaluate(() => window.__strings.info());
  check('menu renders at v0.5.1', inf.version === '0.5.1' && inf.screen === 'menu');
  check('menu screenshot', await game.shot(path.join(SHOTS, 'menu.png')));

  await page.evaluate(() => window.__strings.startLevel(1));
  await page.waitForTimeout(800);
  inf = await page.evaluate(() => window.__strings.info());
  check('scene 1 starts playing', inf.screen === 'playing' && inf.levelId === 1 && inf.moves === 0);
  check('scene 1 par 8 budget 11', inf.par === 8 && inf.budget === 11);
  check('gameplay screenshot', await game.shot(path.join(SHOTS, 'gameplay.png')));

  // Wrong bow is spent and named.
  await page.evaluate(() => window.__strings.bow());
  await page.waitForTimeout(300);
  inf = await page.evaluate(() => window.__strings.info());
  const toast = await page.evaluate(() => document.getElementById('toast-text').textContent);
  check('wrong bow costs a move', inf.moves === 1 && inf.status === 'playing');
  check('wrong bow named in toast', /Not the cue pose/.test(toast), toast);
  const candle = await page.evaluate(() => ({
    left: document.getElementById('hud-moves-left').textContent,
    wax: document.getElementById('candle-wax').style.height,
    moves: document.getElementById('hud-moves').textContent,
  }));
  check('candle HUD burns down + par-with-bow label',
    candle.left === '10' && candle.wax !== '100%' && /par 9 with bow/.test(candle.moves),
    JSON.stringify(candle));

  // Restart, then the solver line wins at par (pegs 1,2,3,3,4,5,7,8 + bow).
  await page.evaluate(() => window.__strings.startLevel(1));
  await page.waitForTimeout(500);
  for (const peg of [0, 1, 2, 2, 3, 4, 6, 7]) await pull(page, peg);
  inf = await page.evaluate(() => window.__strings.info());
  check('solver line strikes the pose', inf.matched === 9, inf.matched);
  check('music lift tracks matched joints', inf.musicLift === 9, inf.musicLift);
  check('pose-struck screenshot', await game.shot(path.join(SHOTS, 'pose-struck.png')));
  await page.evaluate(() => window.__strings.bow());
  await page.waitForFunction(() => window.__strings.info().screen === 'complete',
    null, { timeout: 20000 });
  inf = await page.evaluate(() => window.__strings.info());
  check('bow wins scene 1 at par', inf.status === 'won' && inf.moves === 9 && inf.rank === 'S');
  check('complete screen shows', inf.screen === 'complete');
  check('complete screenshot', await game.shot(path.join(SHOTS, 'complete.png')));

  // Keyboard path: scene 2, key 1 pulls peg 1.
  await page.evaluate(() => window.__strings.startLevel(2));
  await page.waitForTimeout(600);
  await page.keyboard.press('1');
  await waitIdle(page);
  inf = await page.evaluate(() => window.__strings.info());
  check('keyboard 1 pulls peg 1', inf.moves === 1 && inf.pose[0] === 1);

  // Pause / resume.
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  inf = await page.evaluate(() => window.__strings.info());
  check('pause opens', inf.screen === 'paused');
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  inf = await page.evaluate(() => window.__strings.info());
  check('pause resumes', inf.screen === 'playing');

  // Scene 3: wear chip is a live gauge; fray a peg, denial named,
  // then wax it through W + digit key.
  await page.evaluate(() => window.__strings.startLevel(3));
  await page.waitForTimeout(600);
  let chip = await page.evaluate(() => document.getElementById('chip-wear').textContent);
  check('scene 3 wear chip live', /String wear · wax ×2/.test(chip), chip);
  inf = await page.evaluate(() => window.__strings.info());
  check('scene 3 wear state exposed', inf.wear && inf.wear.limit === 2 && inf.wear.waxPots === 2
    && inf.tension === null && inf.cue === null, JSON.stringify(inf.wear));
  await pull(page, 0); await pull(page, 0);
  inf = await page.evaluate(() => window.__strings.info());
  check('peg 1 frayed after 2 pulls', inf.wear.frayed.join() === '0', JSON.stringify(inf.wear));
  await page.evaluate(() => window.__strings.pullPeg(0));
  await page.waitForTimeout(300);
  inf = await page.evaluate(() => window.__strings.info());
  const frayToast = await page.evaluate(() => document.getElementById('toast-text').textContent);
  check('frayed pull denied by name, costs nothing',
    inf.moves === 2 && /frayed/.test(frayToast), frayToast);
  check('wear screenshot', await game.shot(path.join(SHOTS, 'wear.png')));
  await page.keyboard.press('w');
  await page.waitForTimeout(250);
  inf = await page.evaluate(() => window.__strings.info());
  check('W enters wax mode', inf.waxMode === true);
  await page.keyboard.press('1');
  await waitIdle(page);
  inf = await page.evaluate(() => window.__strings.info());
  check('digit key waxes the frayed peg, mode exits',
    inf.moves === 3 && inf.wear.waxPots === 1 && inf.wear.pulls[0] === 0 && inf.waxMode === false,
    JSON.stringify(inf.wear));

  // Scene 5: strain gauge moves; heavy pull at cap denied by name.
  await page.evaluate(() => window.__strings.startLevel(5));
  await page.waitForTimeout(600);
  chip = await page.evaluate(() => document.getElementById('chip-tension').textContent);
  check('scene 5 strain gauge at rest', /Sandbags · strain ○○ 0\/2/.test(chip), chip);
  await pull(page, 1); await pull(page, 6); // heavy, heavy
  inf = await page.evaluate(() => window.__strings.info());
  chip = await page.evaluate(() => document.getElementById('chip-tension').textContent);
  check('strain gauge fills to cap', inf.tension.strain === 2 && /●● 2\/2/.test(chip), chip);
  await page.evaluate(() => window.__strings.pullPeg(7)); // heavy past cap
  await page.waitForTimeout(300);
  inf = await page.evaluate(() => window.__strings.info());
  const strainToast = await page.evaluate(() => document.getElementById('toast-text').textContent);
  check('heavy pull at cap denied by name, costs nothing',
    inf.moves === 2 && /sandbag is straining/.test(strainToast), strainToast);
  check('tension screenshot', await game.shot(path.join(SHOTS, 'tension.png')));
  await pull(page, 0); // light settles
  inf = await page.evaluate(() => window.__strings.info());
  check('light pull settles strain', inf.tension.strain === 1, JSON.stringify(inf.tension));

  // Scene 10: cue countdown chip, pre-flip bow named, flip driven
  // through the solver line, second cue struck and bowed.
  await page.evaluate(() => window.__strings.startLevel(10));
  await page.waitForTimeout(600);
  chip = await page.evaluate(() => document.getElementById('chip-cue').textContent);
  check('scene 10 cue countdown chip', /Scene cue · flips in 9/.test(chip), chip);
  await page.evaluate(() => window.__strings.bow());
  await page.waitForTimeout(300);
  const cueToast = await page.evaluate(() => document.getElementById('toast-text').textContent);
  check('pre-flip bow denied by name', /card has not flipped yet/.test(cueToast), cueToast);
  await page.evaluate(() => window.__strings.startLevel(10));
  await page.waitForTimeout(500);
  for (const peg of [0, 1, 1, 2, 2, 2, 3, 4, 5]) await pull(page, peg);
  inf = await page.evaluate(() => window.__strings.info());
  chip = await page.evaluate(() => document.getElementById('chip-cue').textContent);
  const cueTitle = await page.evaluate(() => document.getElementById('cue-title').textContent);
  check('card flips at move 9 to the second cue',
    inf.cue.flipped === true && /second cue/.test(chip) && /Second cue/.test(cueTitle),
    chip + ' | ' + cueTitle);
  check('cue-flip screenshot', await game.shot(path.join(SHOTS, 'cue-flip.png')));
  for (const peg of [5, 6, 8]) await pull(page, peg);
  inf = await page.evaluate(() => window.__strings.info());
  check('second cue pose struck', inf.matched === 9, inf.matched);
  await page.evaluate(() => window.__strings.bow());
  await page.waitForFunction(() => window.__strings.info().screen === 'complete',
    null, { timeout: 20000 });
  inf = await page.evaluate(() => window.__strings.info());
  check('bow wins scene 10 at par', inf.status === 'won' && inf.moves === 13 && inf.rank === 'S',
    JSON.stringify({ status: inf.status, moves: inf.moves, rank: inf.rank }));

  // Settings toggles apply (accessibility asserted).
  await page.evaluate(() => window.__strings.toMenu());
  await page.waitForTimeout(400);
  await page.click('#btn-settings');
  await page.waitForTimeout(350);
  await page.click('#set-text');
  await page.click('#set-contrast');
  const classes = await page.evaluate(() => document.body.className);
  check('large text + contrast toggles apply',
    classes.includes('large-text') && classes.includes('high-contrast'), classes);
  await page.click('#set-text');
  await page.click('#set-contrast');
  await page.click('#btn-settings-back');
  await page.waitForTimeout(350);

  // Sealed chip explains itself, naming the binding scene.
  await page.evaluate(() => window.__strings.startLevel(1));
  await page.waitForTimeout(600);
  await page.click('#chip-cue');
  await page.waitForTimeout(300);
  const chipToast = await page.evaluate(() => document.getElementById('toast-text').textContent);
  check('sealed chip names binding scene', /Scene cue — sealed until scene 10/.test(chipToast), chipToast);

  // Game over by wasting the budget (spread pulls: wear frays pegs).
  await page.evaluate(() => window.__strings.startLevel(3));
  await page.waitForTimeout(600);
  for (let i = 0; i < 16; i++) await pull(page, i % 9);
  await page.waitForTimeout(1300);
  inf = await page.evaluate(() => window.__strings.info());
  check('wasted budget loses scene 3', inf.status === 'lost' && inf.screen === 'gameover');
  check('gameover screenshot', await game.shot(path.join(SHOTS, 'gameover.png')));

  check('zero console/page errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() > 0 ? 1 : 0);
