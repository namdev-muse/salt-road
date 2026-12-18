// The Salt Road v0.3.0 — pure deterministic simulation.
// No DOM, no Three.js, no Math.random. A desert caravan route puzzle:
// step the camel train cell by cell across an 11x7 erg, spend water
// on every step (dunes cost double), refill at oases, deliver salt to
// every marked town, and reach the far caravanserai before the skins
// run dry. Rocks and ruins block. There is no route preview — reading
// the water is the game.
//
// Depth systems are defined and unit-tested here from M1, sealed in
// the UI as "?" journal chips until M4 binds them: cargo load (a laden
// train drinks more on dunes), the trade economy (fares bank on a win;
// spend on a bigger water skin or a spare camel), and the sandstorm
// schedule (marked passes close on a telegraphed step count).

export const VERSION = '0.3.0';
export const W = 11;
export const H = 7;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && x < W && y >= 0 && y < H;

// Routes are data. pars are solver-certified in tests (never by
// formula): the exact BFS below finds the fewest-step winning walk.
// budget = par + 4 steps before the rank slips.
export const LEVELS = [
  {
    id: 1, name: 'First Water', district: 'The Shallow Erg',
    start: [0, 3], goal: [10, 3], capacity: 7,
    towns: [[7, 5]],
    oases: [[5, 5]],
    rocks: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [2, 0], [8, 0], [3, 6]],
    dunes: [[2, 3], [3, 3], [8, 3], [6, 2], [9, 5]],
    par: 14, budget: 18,
    hint: 'Every step drinks water, dunes drink double. The rock wall forces you south — refill at the oasis, deliver the salt, then make the caravanserai.',
  },
  {
    id: 2, name: 'The Dry Shortcut', district: 'The Shallow Erg',
    start: [0, 3], goal: [10, 3], capacity: 11,
    towns: [[5, 0], [8, 5]],
    oases: [[3, 5], [7, 1]],
    rocks: [[4, 2], [4, 3], [4, 4], [6, 3], [2, 1], [9, 1], [1, 6]],
    dunes: [[5, 3], [6, 2], [6, 4], [3, 3], [8, 3], [5, 5], [7, 5]],
    par: 20, budget: 24,
    hint: 'Two deliveries, opposite corners of the erg. The straight line east is all dune and rock — plan the water before you walk it.',
  },
  {
    id: 3, name: 'Salt for Three Towns', district: 'The Shallow Erg',
    start: [0, 6], goal: [10, 0], capacity: 9,
    towns: [[3, 3], [6, 5], [8, 2]],
    oases: [[2, 5], [6, 3], [9, 4]],
    rocks: [[5, 0], [5, 1], [5, 2], [4, 5], [7, 4], [2, 1], [9, 6], [1, 3]],
    dunes: [[3, 5], [4, 3], [6, 1], [7, 2], [8, 4], [5, 4], [2, 3]],
    par: 20, budget: 24,
    hint: 'Three towns, three oases, one diagonal. Order matters: a full skin spent climbing dunes is a skin you do not have for the last town.',
  },
  {
    id: 4, name: 'The Dune Sea', district: 'The Shallow Erg',
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[4, 6], [8, 1]],
    oases: [[2, 5], [7, 4]],
    rocks: [[5, 0], [9, 6], [1, 0], [10, 0]],
    dunes: [[4, 2], [4, 3], [4, 4], [5, 2], [5, 3], [5, 4], [6, 2], [6, 3], [6, 4],
      [3, 3], [7, 2], [8, 4], [5, 5], [5, 1], [6, 5], [6, 1], [7, 5], [7, 1]],
    par: 20, budget: 24,
    hint: 'A sea of dunes splits the erg. Crossing drinks deep; skirting drinks steps. Either way, the skins only stretch from oasis to oasis.',
  },
  {
    id: 5, name: 'The One Well', district: 'The Shallow Erg',
    start: [0, 3], goal: [10, 3], capacity: 7,
    towns: [[4, 1], [6, 5], [8, 3]],
    oases: [[5, 3]],
    rocks: [[2, 1], [2, 5], [8, 0], [8, 6], [5, 1], [5, 5]],
    dunes: [[3, 3], [7, 3], [6, 1], [4, 5], [9, 2], [9, 4]],
    par: 22, budget: 26,
    hint: 'One well serves the whole erg. Walk a spoke, come back to drink, walk the next — here, the well is the road.',
  },
  {
    id: 6, name: 'The Thirsty Crown', district: 'The Shallow Erg',
    start: [0, 6], goal: [10, 6], capacity: 9,
    towns: [[2, 1], [5, 4], [8, 1], [9, 5]],
    oases: [[3, 4], [6, 1], [8, 4]],
    rocks: [[4, 2], [4, 3], [7, 2], [7, 3], [1, 4], [10, 2], [5, 6]],
    dunes: [[2, 3], [3, 2], [5, 2], [6, 4], [8, 3], [9, 3], [4, 5], [7, 5], [1, 1]],
    par: 26, budget: 30,
    hint: 'Four towns in a crown, and the water only runs one way around it. Choose the order before the first step.',
  },
  {
    id: 7, name: 'Through the Hamada', district: 'The Red Hamada',
    start: [0, 3], goal: [10, 3], capacity: 9,
    towns: [[5, 5], [8, 1]],
    oases: [[3, 2], [7, 4]],
    rocks: [[5, 0], [5, 1], [5, 2], [2, 5], [9, 5], [1, 0]],
    dunes: [[3, 3], [6, 3], [8, 3], [4, 4], [7, 2], [9, 1]],
    par: 20, budget: 24,
    hint: 'Red rock, thin water. A stone wall splits the hamada — drink on one side, deliver on the other, and mind which side you end on.',
  },
  {
    id: 8, name: 'The False Well', district: 'The Red Hamada',
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[3, 0], [6, 6], [9, 1]],
    oases: [[5, 3], [8, 5]],
    rocks: [[4, 2], [4, 4], [6, 2], [2, 5], [8, 3], [5, 0], [5, 6]],
    dunes: [[3, 3], [7, 3], [6, 4], [4, 5], [9, 4], [2, 1], [7, 1]],
    par: 30, budget: 34,
    hint: 'One well in the middle, one far south-east, three towns pulling three ways. The middle well is a promise you must keep returning to.',
  },
  {
    id: 9, name: 'The Red Stair', district: 'The Red Hamada',
    start: [0, 0], goal: [10, 6], capacity: 8,
    towns: [[3, 4], [6, 1], [8, 5]],
    oases: [[2, 2], [6, 4], [9, 2]],
    rocks: [[4, 0], [4, 1], [4, 2], [7, 3], [7, 4], [7, 5], [1, 5], [9, 0]],
    dunes: [[2, 4], [5, 3], [6, 5], [8, 2], [3, 1], [5, 6], [3, 3]],
    par: 24, budget: 28,
    hint: 'Terraces of red rock stair down to the gate. Each stair has its own water — spend it on that stair, not the next.',
  },
  {
    id: 10, name: 'Salt-Crust Crossing', district: 'The White Pan',
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[4, 1], [7, 5]],
    oases: [[3, 5], [8, 2], [1, 0]],
    rocks: [[5, 3], [2, 0], [9, 6], [6, 0]],
    dunes: [[3, 3], [4, 3], [5, 2], [5, 4], [6, 3], [7, 3], [4, 5], [6, 1], [8, 4], [2, 2], [9, 2]],
    par: 22, budget: 26,
    hint: 'The white pan is salt crust over sand — beautiful, blinding, and every crust ridge drinks like a dune. Cross where the oases let you.',
  },
  {
    id: 11, name: 'Mirage Wells', district: 'The White Pan',
    start: [0, 6], goal: [10, 6], capacity: 10,
    towns: [[2, 1], [5, 3], [8, 1], [9, 4]],
    oases: [[4, 1], [7, 5], [7, 0]],
    rocks: [[3, 3], [3, 4], [6, 2], [6, 3], [1, 3], [10, 2], [5, 6]],
    dunes: [[2, 3], [4, 4], [5, 1], [7, 3], [8, 3], [9, 2], [4, 6], [7, 1]],
    par: 26, budget: 30,
    hint: 'Wells shimmer at the edges of the pan, never where you need them. Four towns, three true waters — plan the long legs first.',
  },
  {
    id: 12, name: 'The Last Caravanserai', district: 'The White Pan',
    start: [0, 3], goal: [10, 3], capacity: 9,
    towns: [[2, 0], [4, 5], [6, 1], [8, 5], [9, 2]],
    oases: [[3, 3], [7, 3], [5, 6]],
    rocks: [[5, 2], [5, 3], [5, 4], [2, 6], [8, 0], [1, 1], [9, 6]],
    dunes: [[3, 1], [4, 3], [6, 4], [7, 1], [8, 3], [2, 4], [6, 6], [9, 4]],
    par: 30, budget: 34,
    hint: 'Five towns, one spine of rock, and the last caravanserai. Everything the road taught you, in one walk.',
  },
];

export function levelById(id) { return LEVELS.find((l) => l.id === id) || LEVELS[0]; }

const setOf = (cells) => new Set((cells || []).map(([x, y]) => key(x, y)));

export function cellKind(level, x, y) {
  if (!inGrid(x, y)) return 'edge';
  const k = key(x, y);
  if (level.start[0] === x && level.start[1] === y) return 'start';
  if (level.goal[0] === x && level.goal[1] === y) return 'goal';
  if (setOf(level.rocks).has(k)) return 'rock';
  if (setOf(level.towns).has(k)) return 'town';
  if (setOf(level.oases).has(k)) return 'oasis';
  if (setOf(level.dunes).has(k)) return 'dune';
  return 'sand';
}

// Water cost of stepping onto a cell. Cargo load (M4): a laden train
// (load > 0) drinks one extra on dunes unless a spare camel carries
// the weight (spareCamel). Sealed at M1: load stays 0 in play.
export function stepCost(level, x, y, opts = {}) {
  const kind = cellKind(level, x, y);
  if (kind === 'rock' || kind === 'edge') return Infinity;
  let cost = kind === 'dune' ? 2 : 1;
  if (kind === 'dune' && (opts.load || 0) > 0 && !opts.spareCamel) cost += 1;
  return cost;
}

// Sandstorm schedule (M4, sealed at M1): marked pass cells are closed
// once the step count reaches storm.atStep, for storm.duration steps.
export function stormClosed(level, x, y, steps) {
  const s = level.storm;
  if (!s) return false;
  if (steps < s.atStep || steps >= s.atStep + s.duration) return false;
  return setOf(s.passes).has(key(x, y));
}

export function createState(level, opts = {}) {
  return {
    levelId: level.id,
    x: level.start[0], y: level.start[1],
    capacity: level.capacity + (opts.extraSkin ? 3 : 0),
    water: level.capacity + (opts.extraSkin ? 3 : 0),
    steps: 0,
    delivered: [],
    load: 0,
    spareCamel: !!opts.spareCamel,
    status: 'playing', // playing | won
    lastEvent: null,
  };
}

// One discrete step. Denials are named and free: edge, rock, storm
// pass, not enough water, already won. Returns {ok, reason?, state}.
export function move(level, state, dir) {
  if (state.status === 'won') return { ok: false, reason: 'already-arrived', state };
  const d = DIRS[dir];
  if (!d) return { ok: false, reason: 'no-direction', state };
  const nx = state.x + d[0], ny = state.y + d[1];
  if (!inGrid(nx, ny)) return { ok: false, reason: 'edge-of-the-erg', state };
  const kind = cellKind(level, nx, ny);
  if (kind === 'rock') return { ok: false, reason: 'rock-bars-the-way', state };
  if (stormClosed(level, nx, ny, state.steps)) {
    return { ok: false, reason: 'sandstorm-closes-the-pass', state };
  }
  const cost = stepCost(level, nx, ny, state);
  if (state.water < cost) return { ok: false, reason: 'not-enough-water', state };
  const next = {
    ...state, x: nx, y: ny, steps: state.steps + 1,
    water: state.water - cost, delivered: [...state.delivered],
    lastEvent: null,
  };
  if (kind === 'oasis') { next.water = next.capacity; next.lastEvent = 'oasis'; }
  if (kind === 'town' && !next.delivered.includes(key(nx, ny))) {
    next.delivered.push(key(nx, ny));
    next.lastEvent = 'delivered';
  }
  if (kind === 'goal' && next.delivered.length >= level.towns.length) {
    next.status = 'won';
    next.lastEvent = 'arrived';
  } else if (kind === 'goal') {
    next.lastEvent = 'goal-early';
  }
  return { ok: true, state: next };
}

export function rankFor(level, steps) {
  if (steps <= level.par) return 'S';
  if (steps <= level.par + 2) return 'A';
  return 'B';
}
export function scoreFor(level, steps, waterLeft) {
  const base = Math.max(200, 1000 - Math.max(0, steps - level.par) * 60);
  return base + waterLeft * 10;
}
// Fares banked on a win: spare steps under budget, once per route.
export function faresFor(level, steps) {
  return Math.max(0, level.budget - steps);
}
// Trade economy prices (M4, sealed at M1).
export const PRICES = { extraSkin: 3, spareCamel: 4 };

// Exact solver: BFS over (x, y, water, deliveredMask) by steps.
// Returns {par, path:[dirs]} or null. Certifies pars in tests.
export function solve(level, opts = {}) {
  const townIndex = new Map(level.towns.map(([x, y], i) => [key(x, y), i]));
  const fullMask = (1 << level.towns.length) - 1;
  const start = createState(level, opts);
  const seen = new Set([`${start.x},${start.y},${start.water},0`]);
  let frontier = [{ state: start, path: [] }];
  while (frontier.length) {
    const nextFrontier = [];
    for (const { state, path } of frontier) {
      for (const dir of ['N', 'E', 'S', 'W']) {
        const r = move(level, state, dir);
        if (!r.ok) continue;
        const s = r.state;
        const mask = s.delivered.reduce(
          (m, k) => m | (1 << (townIndex.get(k) ?? 0)), 0);
        const id = `${s.x},${s.y},${s.water},${mask}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const p = [...path, dir];
        if (s.status === 'won') return { par: p.length, path: p };
        nextFrontier.push({ state: s, path: p });
      }
    }
    frontier = nextFrontier;
  }
  return null;
}
