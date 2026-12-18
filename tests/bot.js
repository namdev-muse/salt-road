// The Salt Road v0.4.0 — bot gates: random-walk (0/500 seeded per
// route), no-input, straight-east and greedy-to-goal bots must all
// fail; the solver line must win at par. One-strategy play never
// delivers the salt — under laden load and storm schedules too.
import { LEVELS, createState, move, solve } from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};
const DIRS = ['N', 'E', 'S', 'W'];
function runBot(level, choose, maxSteps = 90) {
  let s = createState(level);
  for (let i = 0; i < maxSteps && s.status !== 'won'; i++) {
    const r = move(level, s, choose(s, i));
    if (r.ok) s = r.state;
  }
  return s;
}
for (const level of LEVELS) {
  let wins = 0;
  for (let trial = 0; trial < 500; trial++) {
    let seed = trial * 7919 + level.id * 104729 + 13;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    if (runBot(level, () => DIRS[Math.floor(rnd() * 4)]).status === 'won') wins++;
  }
  check(`route ${level.id} random walk 0/500`, wins === 0, wins);
  check(`route ${level.id} no-input fails`, createState(level).status !== 'won');
  check(`route ${level.id} straight-east bot fails`,
    runBot(level, () => 'E').status !== 'won');
  // greedy: always step that most reduces Manhattan distance to the
  // nearest undelivered town, else the goal; never plans water.
  const greedy = runBot(level, (s) => {
    const targets = level.towns.filter(([x, y]) => !s.delivered.includes(x + ',' + y));
    const t = targets.length ? targets[0] : level.goal;
    let best = 'E', bestD = Infinity;
    for (const d of DIRS) {
      const r = move(level, s, d);
      if (!r.ok) continue;
      const dist = Math.abs(r.state.x - t[0]) + Math.abs(r.state.y - t[1]);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  });
  check(`route ${level.id} greedy bot fails`, greedy.status !== 'won',
    `ended ${greedy.x},${greedy.y} water ${greedy.water} delivered ${greedy.delivered.length}/${level.towns.length}`);
  const sol = solve(level);
  let s = createState(level);
  for (const d of sol.path) s = move(level, s, d).state;
  check(`route ${level.id} solver line wins at par ${level.par}`,
    s.status === 'won' && s.steps === level.par);
}
console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
