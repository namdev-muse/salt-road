// The Salt Road v0.5.0 — smoke tests for the pure sim: step costs,
// named free denials, oasis refill, delivery + win, bound depth
// systems (load / trade / storm) with binding proofs, and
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

check('version 0.5.0', VERSION === '0.5.0');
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

// bound depth systems (M4): load, trade, storm — with binding proof.
// Load binds: laden pars beat the spare-camel pars on Routes 6/11,
// and ignoring the load (walking the unladen solver line under laden
// rules) does not win. Trade binds: the bigger skin cuts par on
// Routes 5/8/12. Storm binds: storm pars beat no-storm pars on
// 7/9/12 and the no-storm line fails under the schedule.
check('routes 1-3 unladen teaching roads', LEVELS.slice(0, 3).every((l) => !l.laden));
check('routes 4-12 laden', LEVELS.slice(3).every((l) => l.laden));
check('storms on routes 7/9/12 only',
  LEVELS.filter((l) => l.storm).map((l) => l.id).join(',') === '7,9,12');
for (const id of [6, 11]) {
  const l = levelById(id);
  check(`route ${id} load binds (spare camel cuts par)`,
    solve(l, { spareCamel: true }).par < l.par, solve(l, { spareCamel: true }).par);
  const unladen = solve({ ...l, laden: false });
  check(`route ${id} ignore-load line runs dry laden`,
    walk(l, unladen.path).status !== 'won');
}
for (const id of [5, 8, 12]) {
  const l = levelById(id);
  check(`route ${id} trade binds (skin cuts par)`,
    solve(l, { extraSkin: true }).par < l.par, solve(l, { extraSkin: true }).par);
}
for (const id of [7, 9, 12]) {
  const l = levelById(id);
  const calm = solve({ ...l, storm: undefined });
  check(`route ${id} storm binds (par rises)`, calm.par < l.par, calm.par);
  check(`route ${id} ignore-storm line fails schedule`,
    walk(l, calm.path).status !== 'won');
}
check('laden state starts with a load per town',
  createState(levelById(6)).load === 4 && createState(levelById(1)).load === 0);
{
  const l6 = levelById(6);
  const end = walk(l6, solve(l6).path);
  check('deliveries lighten the train to zero', end.load === 0 && end.status === 'won');
}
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
