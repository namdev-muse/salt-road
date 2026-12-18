// The Salt Road v0.3.0 — smoke tests for the pure sim: step costs,
// named free denials, oasis refill, delivery + win, sealed depth
// systems (load / trade / storm) defined and unit-tested, and
// solver-certified pars for every route.
import {
  VERSION, LEVELS, levelById, cellKind, stepCost, stormClosed,
  createState, move, rankFor, scoreFor, faresFor, PRICES, solve, key,
} from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};
const walk = (level, dirs, opts) => {
  let s = createState(level, opts);
  for (const d of dirs) { const r = move(level, s, d); if (r.ok) s = r.state; }
  return s;
};

check('version 0.3.0', VERSION === '0.3.0');
check('twelve routes at M3', LEVELS.length === 12);
check('three districts', new Set(LEVELS.map((l) => l.district)).size === 3);
check('district sizes 6/3/3', ['The Shallow Erg', 'The Red Hamada', 'The White Pan']
  .map((d) => LEVELS.filter((l) => l.district === d).length).join('/') === '6/3/3');
for (const l of LEVELS) {
  const s = solve(l);
  check(`route ${l.id} solver par certifies`, s && s.par === l.par, s && s.par);
  check(`route ${l.id} budget is par + 4`, l.budget === l.par + 4);
  const end = walk(l, s.path);
  check(`route ${l.id} solver path wins`, end.status === 'won' && end.steps === l.par);
  check(`route ${l.id} solver path delivers all`, end.delivered.length === l.towns.length);
  check(`route ${l.id} par rank S`, rankFor(l, l.par) === 'S');
}

const L1 = levelById(1);
check('start cell kind', cellKind(L1, 0, 3) === 'start');
check('goal cell kind', cellKind(L1, 10, 3) === 'goal');
check('dune costs 2', stepCost(L1, 2, 3) === 2);
check('sand costs 1', stepCost(L1, 1, 3) === 1);
check('rock impassable', stepCost(L1, 5, 3) === Infinity);
check('edge impassable', stepCost(L1, -1, 3) === Infinity);

// named free denials
let s = createState(L1);
let r = move(L1, s, 'W');
check('edge denial names itself', !r.ok && r.reason === 'edge-of-the-erg' && r.state.steps === 0);
s = walk(L1, 'EEEE'); // (4,3) before the rock wall
r = move(L1, s, 'E');
check('rock denial names itself', !r.ok && r.reason === 'rock-bars-the-way');
check('denial spends no water', r.state.water === s.water && r.state.steps === s.steps);
r = move(L1, { ...s, water: 1 }, 'S'); // (4,4) sand costs 1, ok
check('last water still steps', r.ok && r.state.water === 0);
r = move(L1, { ...s, water: 0 }, 'S');
check('dry denial names itself', !r.ok && r.reason === 'not-enough-water');
r = move(L1, s, 'X');
check('bad direction denied', !r.ok && r.reason === 'no-direction');

// oasis refills, town delivers, goal needs deliveries
s = walk(L1, 'ESEEESE'); // to oasis (5,5)? path: (4,3)->(4,4)->(4,5)->(5,5)
check('oasis refills to capacity', s.x === 5 && s.y === 5 && s.water === s.capacity, `${s.x},${s.y} w=${s.water}`);
s = walk(L1, 'ESEEESEEE'); // town (7,5) via (6,5)
check('town delivery recorded', s.delivered.includes(key(7, 5)));
const early = { ...createState(L1), x: 9, y: 3, water: 5 };
r = move(L1, early, 'E');
check('goal early does not win', r.ok && r.state.status === 'playing' && r.state.lastEvent === 'goal-early');
const done = walk(L1, solve(L1).path);
r = move(L1, done, 'W');
check('won state refuses steps', !r.ok && r.reason === 'already-arrived');

// rank / score / fares
check('rank A at par+2', rankFor(L1, L1.par + 2) === 'A');
check('rank B beyond', rankFor(L1, L1.par + 3) === 'B');
check('score rewards water spare', scoreFor(L1, L1.par, 5) > scoreFor(L1, L1.par, 0));
check('fares are spare budget steps', faresFor(L1, L1.par) === 4 && faresFor(L1, L1.budget + 2) === 0);

// sealed depth systems (M4 binds): load, trade, storm
check('laden train drinks extra on dunes', stepCost(L1, 2, 3, { load: 1 }) === 3);
check('spare camel cancels load cost', stepCost(L1, 2, 3, { load: 1, spareCamel: true }) === 2);
check('load does not tax sand', stepCost(L1, 1, 3, { load: 2 }) === 1);
check('extra skin adds capacity', createState(L1, { extraSkin: true }).capacity === L1.capacity + 3);
check('trade prices defined', PRICES.extraSkin === 3 && PRICES.spareCamel === 4);
const stormLevel = { ...L1, storm: { atStep: 5, duration: 3, passes: [[5, 5]] } };
check('storm pass open before schedule', !stormClosed(stormLevel, 5, 5, 4));
check('storm pass closed on schedule', stormClosed(stormLevel, 5, 5, 5) && stormClosed(stormLevel, 5, 5, 7));
check('storm pass reopens after', !stormClosed(stormLevel, 5, 5, 8));
const stormState = { ...createState(stormLevel), x: 4, y: 5, steps: 5, water: 9 };
r = move(stormLevel, stormState, 'E');
check('storm denial names itself', !r.ok && r.reason === 'sandstorm-closes-the-pass');

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
