// The Salt Road v1.0.0 — capture menu + active-play shots into
// docs/screenshots/ for README + eye inspection.
import { launchGame } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const game = await launchGame({ width: 1280, height: 720 });
try {
  await game.goto();
  await game.page.waitForTimeout(900);
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));
  for (const n of [1, 6, 9, 12]) {
    await game.goto(`?level=${n}&unlock=1`);
    await game.page.waitForTimeout(800);
    await game.shot(path.join(SHOTS, n === 1 ? 'gameplay-1280x720.png' : `route${n}-1280x720.png`));
  }
  // motion sequence: anticipation -> step -> aftermath on Route 1
  await game.goto('?level=1&unlock=1');
  await game.page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'motion-1-approach.png'));
  await game.page.keyboard.press('ArrowRight');
  await game.page.waitForTimeout(150);
  await game.shot(path.join(SHOTS, 'motion-2-step.png'));
  await game.page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'motion-3-aftermath.png'));
  console.log('screenshots: done, errors=' + game.errors.length);
} finally { await game.close(); }
