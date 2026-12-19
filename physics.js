// The Salt Road v0.5.0 — pure deterministic simulation.
// No DOM, no Three.js, no Math.random. A desert caravan route puzzle:
// step the camel train cell by cell across an 11x7 erg, spend water
// on every step (dunes cost double), refill at oases, deliver salt to
// every marked town, and reach the far caravanserai before the skins
// run dry. Rocks and ruins block. There is no route preview — reading
// the water is the game.
//
// Depth systems bound at M4: cargo load (from Route 4 the train is
// laden with one salt load per town — dunes drink 3 while any load
// remains, each delivery lightens the train), the trade economy
// (fares bank on a win; spend 3 on a bigger water skin +3 capacity
// or 4 on a spare camel that cancels the load tax), and the
// sandstorm schedule (marked passes on Routes 7/9/12 close for a
// telegraphed step window). Routes 1-3 stay unladen teaching roads.

export const VERSION = '0.5.0';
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
    id: 4, name: 'The Dune Sea', district: 'The Shallow Erg', laden: true,
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[4, 6], [8, 1]],
    oases: [[2, 5], [7, 4]],
    rocks: [[5, 0], [9, 6], [1, 0], [10, 0]],
    dunes: [[4, 2], [4, 3], [4, 4], [5, 2], [5, 3], [5, 4], [6, 2], [6, 3], [6, 4],
      [3, 3], [7, 2], [8, 4], [5, 5], [5, 1], [6, 5], [6, 1], [7, 5], [7, 1]],
    par: 20, budget: 24,
    hint: 'From here the train walks laden: while salt remains aboard, dunes drink 3, not 2. Each delivery lightens the train. Fares in the journal buy a bigger skin or a spare camel.',
  },
  {
    id: 5, name: 'The One Well', district: 'The Shallow Erg', laden: true,
    start: [0, 3], goal: [10, 3], capacity: 7,
    towns: [[4, 1], [6, 5], [8, 3]],
    oases: [[5, 3]],
    rocks: [[2, 1], [2, 5], [8, 0], [8, 6], [5, 1], [5, 5]],
    dunes: [[3, 3], [7, 3], [6, 1], [4, 5], [9, 2], [9, 4]],
    par: 22, budget: 26,
    hint: 'One well serves the whole erg. Walk a spoke, come back to drink, walk the next — here, the well is the road.',
  },
  {
    id: 6, name: 'The Thirsty Crown', district: 'The Shallow Erg', laden: true,
    start: [0, 6], goal: [10, 6], capacity: 9,
    towns: [[2, 1], [5, 4], [8, 1], [9, 5]],
    oases: [[3, 4], [6, 1], [8, 4]],
    rocks: [[4, 2], [4, 3], [7, 2], [7, 3], [1, 4], [10, 2], [5, 6]],
    dunes: [[2, 3], [3, 2], [5, 2], [6, 4], [8, 3], [9, 3], [4, 5], [7, 5], [1, 1]],
    par: 28, budget: 32,
    hint: 'Four towns in a crown, and the water only runs one way around it. Choose the order before the first step.',
  },
  {
    id: 7, name: 'Through the Hamada', district: 'The Red Hamada', laden: true,
    storm: { atStep: 3, duration: 4, passes: [[3, 4], [3, 5], [4, 5]] },
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[5, 5], [8, 1]],
    oases: [[3, 2], [7, 4]],
    rocks: [[5, 0], [5, 1], [5, 2], [2, 5], [9, 5], [1, 0]],
    dunes: [[3, 3], [6, 3], [8, 3], [4, 4], [7, 2], [9, 1]],
    par: 20, budget: 24,
    hint: 'Red rock, thin water — and a sandstorm due at step 3 closes the marked south pass for 4 steps. Walk north first, or wait it out drinking steps.',
  },
  {
    id: 8, name: 'The False Well', district: 'The Red Hamada', laden: true,
    start: [0, 3], goal: [10, 3], capacity: 10,
    towns: [[3, 0], [6, 6], [9, 1]],
    oases: [[5, 3], [8, 5]],
    rocks: [[4, 2], [4, 4], [6, 2], [2, 5], [8, 3], [5, 0], [5, 6]],
    dunes: [[3, 3], [7, 3], [6, 4], [4, 5], [9, 4], [2, 1], [7, 1]],
    par: 30, budget: 34,
    hint: 'One well in the middle, one far south-east, three towns pulling three ways. The middle well is a promise you must keep returning to.',
  },
  {
    id: 9, name: 'The Red Stair', district: 'The Red Hamada', laden: true,
    storm: { atStep: 10, duration: 4, passes: [[6, 2], [6, 3]] },
    start: [0, 0], goal: [10, 6], capacity: 8,
    towns: [[3, 4], [6, 1], [8, 5]],
    oases: [[2, 2], [6, 4], [9, 2]],
    rocks: [[4, 0], [4, 1], [4, 2], [7, 3], [7, 4], [7, 5], [1, 5], [9, 0]],
    dunes: [[2, 4], [5, 3], [6, 5], [8, 2], [3, 1], [5, 6], [3, 3]],
    par: 28, budget: 32,
    hint: 'Terraces of red rock stair down to the gate, and a storm closes the middle stair pass at step 10 for 4 steps. Time the climb, or take the long way round.',
  },
  {
    id: 10, name: 'Salt-Crust Crossing', district: 'The White Pan', laden: true,
    start: [0, 3], goal: [10, 3], capacity: 11,
    towns: [[4, 1], [7, 5]],
    oases: [[3, 5], [8, 2], [1, 0]],
    rocks: [[5, 3], [2, 0], [9, 6], [6, 0]],
    dunes: [[3, 3], [4, 3], [5, 2], [5, 4], [6, 3], [7, 3], [4, 5], [6, 1], [8, 4], [2, 2], [9, 2]],
    par: 22, budget: 26,
    hint: 'The white pan is salt crust over sand — beautiful, blinding, and every crust ridge drinks like a dune. Cross where the oases let you.',
  },
  {
    id: 11, name: 'Mirage Wells', district: 'The White Pan', laden: true,
    start: [0, 6], goal: [10, 6], capacity: 10,
    towns: [[2, 1], [5, 3], [8, 1], [9, 4]],
    oases: [[4, 1], [7, 5], [7, 0]],
    rocks: [[3, 3], [3, 4], [6, 2], [6, 3], [1, 3], [10, 2], [5, 6]],
    dunes: [[2, 3], [4, 4], [5, 1], [7, 3], [8, 3], [9, 2], [4, 6], [7, 1]],
    par: 30, budget: 34,
    hint: 'Wells shimmer at the edges of the pan, never where you need them. Four towns, three true waters — plan the long legs first.',
  },
  {
    id: 12, name: 'The Last Caravanserai', district: 'The White Pan', laden: true,
    storm: { atStep: 26, duration: 4, passes: [[8, 2]] },
    start: [0, 3], goal: [10, 3], capacity: 9,
    towns: [[2, 0], [4, 5], [6, 1], [8, 5], [9, 2]],
    oases: [[3, 3], [7, 3], [5, 6]],
    rocks: [[5, 2], [5, 3], [5, 4], [2, 6], [8, 0], [1, 1], [9, 6]],
    dunes: [[3, 1], [4, 3], [6, 4], [7, 1], [8, 3], [2, 4], [6, 6], [9, 4]],
    par: 32, budget: 36,
    hint: 'Five towns, one spine of rock, a laden train, and a storm that closes the last pass at step 26 for 4 steps. Everything the road taught you, in one walk.',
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

// Water cost of stepping onto a cell. Cargo load: a laden train
// (load > 0) drinks one extra on dunes unless a spare camel carries
// the weight (spareCamel).
export function stepCost(level, x, y, opts = {}) {
  const kind = cellKind(level, x, y);
  if (kind === 'rock' || kind === 'edge') return Infinity;
  let cost = kind === 'dune' ? 2 : 1;
  if (kind === 'dune' && (opts.load || 0) > 0 && !opts.spareCamel) cost += 1;
  return cost;
}

// Sandstorm schedule: marked pass cells are closed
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
    load: level.laden ? level.towns.length : 0,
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
    next.load = Math.max(0, next.load - 1); // salt delivered, train lightens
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
// Trade economy prices (fares).
export const PRICES = { extraSkin: 3, spareCamel: 4 };

// Exact solver: BFS over (x, y, water, deliveredMask, stormPhase).
// Returns {par, path:[dirs]} or null. Certifies pars in tests.
export function solve(level, opts = {}) {
  const townIndex = new Map(level.towns.map(([x, y], i) => [key(x, y), i]));
  const fullMask = (1 << level.towns.length) - 1;
  const start = createState(level, opts);
  // Storm closure depends on the absolute step count, so the BFS
  // state carries the storm phase (capped once the storm has passed).
  const phase = (st) => level.storm
    ? Math.min(st.steps, level.storm.atStep + level.storm.duration) : 0;
  const seen = new Set([`${start.x},${start.y},${start.water},0,0`]);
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
        const id = `${s.x},${s.y},${s.water},${mask},${phase(s)}`;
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
