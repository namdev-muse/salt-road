# The Salt Road

A 3D desert caravan route puzzle. Salt from the pans, towns waiting
across the erg, and only so much water in the skins: step the camel
train wisely, refill at oases, and deliver every town before the
far caravanserai.

**Play:** https://namdev-muse.github.io/salt-road/

![Menu over the sunset erg](docs/screenshots/menu-1280x720.png)
![Walking the train to water](docs/screenshots/gameplay-1280x720.png)

## How to play

- Step the train with **arrows / WASD**, the compass, or by clicking
  a neighbouring cell. Every step drinks **1 water**; a **dune
  drinks 2**.
- **Rocks and ruins** bar the way. An **oasis** refills the skins to
  full. There is no route preview — reading the water is the game.
- Deliver salt to **every marked town**, then reach the
  **caravanserai** gate before the skins run dry. Arriving early
  just earns a head-shake from the keeper.
- Running dry costs nothing but pride: **Backspace** restarts the
  route with full skins. **P** pauses, **M** mutes.
- Fewest steps earns rank **S** at par; spare steps under budget
  bank as **fares** (once per route).

## Routes (v0.3.0)

1. **First Water** — the rock wall forces you south to the oasis (par 14).
2. **The Dry Shortcut** — two deliveries, opposite corners (par 20).
3. **Salt for Three Towns** — three towns, three oases, one diagonal (par 20).
4. **The Dune Sea** — a dune field splits the erg; crossing drinks deep, skirting drinks steps (par 20).
5. **The One Well** — one oasis serves three spokes; come back to drink between deliveries (par 22).
6. **The Thirsty Crown** — four towns in a crown, water running one way around it (par 26).

### The Red Hamada — dusk over red gravel

7. **Through the Hamada** — a stone wall splits the road; drink on one side, deliver on the other (par 20).
8. **The False Well** — one well in the middle, three towns pulling three ways (par 30).
9. **The Red Stair** — rock terraces stair down to the gate, each with its own water (par 24).

### The White Pan — dawn over salt crust

10. **Salt-Crust Crossing** — crust ridges drink like dunes (par 22).
11. **Mirage Wells** — wells at the edges of the pan, never where you need them (par 26).
12. **The Last Caravanserai** — five towns, one spine of rock, everything the road taught you (par 30).

![The Red Stair at dusk](docs/screenshots/route9-1280x720.png)
![The Last Caravanserai at dawn](docs/screenshots/route12-1280x720.png)

Pars are certified by an exact BFS solver in the test suite, never
by formula. Random-walk, straight-east and greedy bots fail every
route.

## Tech

- Three.js **0.160.0** pinned CDN import map, no build step, static
  files on GitHub Pages. Desktop-first; portrait never clips.
- `physics.js` is a pure deterministic sim (no DOM, no Three.js, no
  `Math.random`): step costs, named free denials, oasis/delivery
  rules, the exact solver, and the three depth systems (cargo load,
  trade economy, sandstorm schedule) defined and unit-tested,
  sealed in the UI until they bind.
- `game.js` is the scene: sculpted erg in three district lights (sunset, hamada dusk, white-pan dawn), authored camel train
  with woven saddle blankets and salt sacks, footprint trail, dust,
  oasis palms, town tents and flags, caravanserai arch, distant
  mesas, and a caravan-journal UI kit custom-authored for this
  game. Web Audio synth: wind, soft steps, oasis chime, delivery
  bells.
- Accessibility: reduce-shake and reduce-flashing toggles, volume,
  mute. Progress, ranks and settings persist in `localStorage`.

## Develop

```sh
npm run serve          # http://localhost:8978
node tests/smoke.js    # sim rules, denials, solver pars, sealed systems
node tests/bot.js      # random / straight / greedy bots must fail
node tests/render-check.js  # headless Chromium playthrough + size sweep
node tests/tail-check.js    # version strings, files, README
```

Playtest deep links (not in the player UI): `?level=N&unlock=1`.

## License

MIT — see [LICENSE](LICENSE).
