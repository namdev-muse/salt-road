// The Salt Road v1.0.0 — headless render check: menu over the live
// erg, denial names itself, the solver line walks Route 1 to a Rank S
// win through public keyboard inputs, journal chips answer by name, trade buys,
// pause/settings/how screens, size-sweep screenshots, no console
// errors. Run: node tests/render-check.js
import { launchGame, makeChecker } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1280, height: 720 });
const { page } = game;
const waitIdle = () => page.waitForFunction(
  () => window.__saltroad && !window.__saltroad.animating(), null, { timeout: 20000 });
const jsClick = (sel) => page.evaluate((q) => document.querySelector(q).click(), sel);
const state = () => page.evaluate(() => window.__saltroad.state());
const KEY = { N: 'ArrowUp', S: 'ArrowDown', E: 'ArrowRight', W: 'ArrowLeft' };
async function walk(dirs) {
  for (const d of dirs) { await page.keyboard.press(KEY[d]); await waitIdle(); }
}
try {
  await game.goto();
  check('menu renders', await page.locator('#screen-menu.open').count() === 1);
  check('title is The Salt Road',
    (await page.locator('#screen-menu h1').innerText()).includes('Salt Road'));
  check('hook reports v1.0.0', await page.evaluate(() => window.__saltroad.version) === '1.0.0');
  check('twelve route cards', await page.locator('.level-card').count() === 12);
  check('three district headings', await page.locator('.district-label').count() === 3);
  check('menu fits 1280x720 without scrolling', await page.evaluate(() => {
    const p = document.querySelector('.menu-panel');
    const b = p.getBoundingClientRect();
    return b.top >= 0 && b.bottom <= 720 && p.scrollHeight <= p.clientHeight + 2;
  }));
  check('canvas present', await page.locator('#canvas-wrap canvas').count() === 1);
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));

  await jsClick('#btn-how');
  check('how screen opens', await page.locator('#screen-how.open').count() === 1);
  await jsClick('#btn-how-back');
  await jsClick('#btn-settings');
  check('settings screen opens', await page.locator('#screen-settings.open').count() === 1);
  check('accessibility toggles present',
    await page.locator('#set-shake').count() === 1 && await page.locator('#set-flash').count() === 1);
  await jsClick('#btn-settings-back');

  // Route 1 via deep link: denial first, sealed chip, then solver line.
  await game.goto('?level=1&unlock=1');
  check('deep link starts route 1', (await state()).level === 1 && (await state()).mode === 'play');
  check('HUD visible', await page.locator('#hud:not(.hidden)').count() === 1);
  await page.keyboard.press('ArrowLeft');
  check('edge denial names itself',
    (await page.locator('#toast-text').innerText()).includes('erg ends'));
  check('denial spent no step', (await state()).steps === 0);
  check('neighbour cost preview shows legal steps (M5)',
    (await state()).preview.length >= 2, JSON.stringify((await state()).preview));
  check('water pips match capacity (M5)',
    await page.locator('#water-pips .pip').count() === (await state()).capacity);
  // same-turn check: under swiftshader load a real 2.6s toast can
  // expire before a later evaluate round-trip returns
  check('toast visibly shown (M1 defect)', await page.evaluate(() => {
    document.querySelector('#chip-storm').click();
    return getComputedStyle(document.querySelector('#toast')).opacity === '1';
  }));
  await jsClick('#chip-storm');
  check('storm chip answers by name',
    (await page.locator('#toast-text').innerText()).includes('Sandstorm'));
  await jsClick('#chip-camel');
  check('trade refuses without fares',
    (await page.locator('#toast-text').innerText()).includes('Not enough fares'));
  await walk('ESEEESE'); // oasis (5,5)
  check('oasis refilled skins', (await state()).water === 7);
  await game.shot(path.join(SHOTS, 'gameplay-1280x720.png'));
  await walk('EENEENE'); // town (7,5), then gate (10,3) — solver par line
  check('route 1 won at par', (await state()).status === 'won' && (await state()).steps === 14);
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('complete screen rank S', (await page.locator('#complete-rank').innerText()) === 'S');
  await game.shot(path.join(SHOTS, 'complete-1280x720.png'));
  check('fares banked on win', (await state()).fares === 4, (await state()).fares);
  await jsClick('.buy-camel');
  check('trade buys spare camel for 4 fares',
    (await state()).owned.spareCamel === true && (await state()).fares === 0);

  // Route 2: restart is free, pause works.
  await jsClick('#btn-next');
  check('next route starts', (await state()).level === 2);
  await walk('EE');
  await page.keyboard.press('Backspace');
  check('restart refills and resets', (await state()).steps === 0 && (await state()).x === 0);
  await page.keyboard.press('KeyP');
  check('pause opens', await page.locator('#screen-pause.open').count() === 1);
  await jsClick('#btn-resume');
  await game.shot(path.join(SHOTS, 'route2-1280x720.png'));

  // Route 4 (M2): solver line across the Dune Sea wins at par.
  await game.goto('?level=4&unlock=1');
  check('deep link starts route 4', (await state()).level === 4);
  await walk('EESSEESEENNENNNEEESS');
  check('route 4 won at par', (await state()).status === 'won' && (await state()).steps === 20);
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('route 4 complete rank S', (await page.locator('#complete-rank').innerText()) === 'S');
  await game.shot(path.join(SHOTS, 'route4-1280x720.png'));

  // Route 6 (M4): laden train, load aboard.
  await game.goto('?level=6&unlock=1');
  check('route 6 laden load aboard', (await state()).load === 4);
  await walk('NEENEEE');
  await game.shot(path.join(SHOTS, 'route6-1280x720.png'));

  // Route 7 (M4): storm closes the south pass at step 3.
  await game.goto('?level=7&unlock=1');
  check('route 7 storm scheduled', (await state()).storm?.atStep === 3);
  await walk('NEE'); // storm rises at step 3
  check('storm toast telegraphs closure',
    (await page.locator('#toast-text').innerText()).includes('sandstorm rises'));
  await game.shot(path.join(SHOTS, 'route7-1280x720.png'));
  await walk('EESESSNEENNNESEES'); // rest of the par-20 storm line
  check('route 7 won at storm par', (await state()).status === 'won' && (await state()).steps === 20);
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });

  // Route 9 (M3, Red Hamada) renders in its district theme.
  await game.goto('?level=9&unlock=1');
  check('deep link starts route 9', (await state()).level === 9
    && (await state()).district === 'The Red Hamada');
  await walk('EESSE');
  await game.shot(path.join(SHOTS, 'route9-1280x720.png'));

  // Route 12 (M3 climax, White Pan): solver line wins at par.
  await game.goto('?level=12&unlock=1');
  check('deep link starts route 12', (await state()).level === 12
    && (await state()).district === 'The White Pan' && (await state()).towns === 5);
  await walk('NNNEESSESESSESNEEE'); // 18 of 32 par steps, 3 towns in
  await game.shot(path.join(SHOTS, 'route12-1280x720.png'));

  // Size sweep.
  for (const [w, h, name] of [[2560, 1080, 'gameplay-2560x1080.png'], [1080, 2340, 'gameplay-1080x2340.png']]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    await game.shot(path.join(SHOTS, name));
    check(`size sweep ${w}x${h} canvas`, await page.locator('#canvas-wrap canvas').count() === 1);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await walk('NNWNNWSESEENES'); // finish the route 12 storm par line
  check('route 12 won at par', (await state()).status === 'won' && (await state()).steps === 32);
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('route 12 complete rank S', (await page.locator('#complete-rank').innerText()) === 'S');
  check('no console errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() ? 1 : 0);
