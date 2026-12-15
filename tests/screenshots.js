// Strings & Sawdust v1.0.0 — capture the README / scorecard set:
// menu + active play at desktop, ultrawide and portrait, a peg-pull
// motion sequence, complete and game-over states.
// Run: node tests/screenshots.js
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchGame, makeChecker } from './browser-harness.js';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');
const { check, summary } = makeChecker('screenshots');

async function waitIdle(page) {
  await page.waitForFunction(() => !window.__strings.info().busy, null, { timeout: 20000 });
}
async function pull(page, peg) {
  await page.evaluate((p) => window.__strings.pullPeg(p), peg);
  await waitIdle(page);
}

{
  const game = await launchGame({ width: 1280, height: 720 });
  try {
    const { page } = game;
    await game.goto('');
    await page.waitForTimeout(700);
    check('menu-1280x720', await game.shot(path.join(OUT, 'menu-1280x720.png')));
    await page.evaluate(() => window.__strings.startLevel(1));
    await page.waitForTimeout(900);
    check('gameplay-1280x720', await game.shot(path.join(OUT, 'gameplay-1280x720.png')));
    // Motion: pull (anticipation) -> pose swings -> settle.
    await page.evaluate(() => window.__strings.pullPeg(2));
    await page.waitForTimeout(90);
    check('motion-a-pull', await game.shot(path.join(OUT, 'motion-a-pull-1280x720.png')));
    await page.waitForTimeout(220);
    check('motion-b-swing', await game.shot(path.join(OUT, 'motion-b-swing-1280x720.png')));
    await waitIdle(page);
    await page.waitForTimeout(300);
    check('motion-c-settle', await game.shot(path.join(OUT, 'motion-c-settle-1280x720.png')));
    // Restart and finish scene 1 on the solver line.
    await page.evaluate(() => window.__strings.startLevel(1));
    await page.waitForTimeout(600);
    for (const peg of [0, 1, 2, 2, 3, 4, 6, 7]) await pull(page, peg);
    await page.waitForTimeout(400);
    check('pose-struck-1280x720', await game.shot(path.join(OUT, 'pose-struck-1280x720.png')));
    await page.evaluate(() => window.__strings.bow());
    await page.waitForTimeout(650);
    check('bow-flourish-1280x720', await game.shot(path.join(OUT, 'bow-flourish-1280x720.png')));
    await page.waitForTimeout(1200);
    check('complete-1280x720', await game.shot(path.join(OUT, 'complete-1280x720.png')));
    // Scene 3 active play + game over.
    await page.evaluate(() => window.__strings.startLevel(3));
    await page.waitForTimeout(900);
    check('scene3-1280x720', await game.shot(path.join(OUT, 'scene3-1280x720.png')));
    await page.evaluate(() => window.__strings.startLevel(12));
    await page.waitForTimeout(900);
    check('scene12-1280x720', await game.shot(path.join(OUT, 'scene12-1280x720.png')));
    // Depth-system captures: wear (frayed peg + wax button),
    // tension (strain at cap), cue flip (second cue showing).
    await page.evaluate(() => window.__strings.startLevel(3));
    await page.waitForTimeout(700);
    await pull(page, 0); await pull(page, 0);
    await page.waitForTimeout(400);
    check('wear-1280x720', await game.shot(path.join(OUT, 'wear-1280x720.png')));
    await page.evaluate(() => window.__strings.startLevel(5));
    await page.waitForTimeout(700);
    await pull(page, 1); await pull(page, 6);
    await page.waitForTimeout(400);
    check('tension-1280x720', await game.shot(path.join(OUT, 'tension-1280x720.png')));
    await page.evaluate(() => window.__strings.startLevel(10));
    await page.waitForTimeout(700);
    for (const peg of [0, 1, 1, 2, 2, 2, 3, 4, 5]) await pull(page, peg);
    await page.waitForTimeout(500);
    check('cue-flip-1280x720', await game.shot(path.join(OUT, 'cue-flip-1280x720.png')));
    await page.evaluate(() => window.__strings.startLevel(3));
    await page.waitForTimeout(600);
    for (let i = 0; i < 16; i++) await pull(page, i % 9);
    await page.waitForTimeout(1400);
    check('gameover-1280x720', await game.shot(path.join(OUT, 'gameover-1280x720.png')));
    check('desktop: zero errors', game.errors.length === 0, game.errors.join(' | '));
  } finally { await game.close(); }
}
for (const [w, h, label] of [[2560, 1080, '2560x1080'], [1080, 2340, '1080x2340']]) {
  const game = await launchGame({ width: w, height: h });
  try {
    await game.goto('?level=2&unlock=1');
    await game.page.waitForTimeout(900);
    check(`gameplay-${label}`, await game.shot(path.join(OUT, `gameplay-${label}.png`)));
    await game.goto('?unlock=1');
    await game.page.waitForTimeout(700);
    check(`menu-${label}`, await game.shot(path.join(OUT, `menu-${label}.png`)));
    check(`${label}: zero errors`, game.errors.length === 0, game.errors.join(' | '));
  } finally { await game.close(); }
}
process.exit(summary() > 0 ? 1 : 0);
