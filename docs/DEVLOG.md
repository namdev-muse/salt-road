# The Salt Road — devlog

## v1.0.0 — The road is open (release)

Twelve routes across three districts — the Shallow Erg at sunset,
the Red Hamada at dusk, the White Pan at dawn. Step the camel train
cell by cell and read the water: every step drinks, dunes drink
deep, oases refill the skins, and from Route 4 a laden train pays
more until each delivery lightens it. Fares banked under budget buy
a bigger water skin or a spare camel; sandstorms close marked
passes on a telegraphed schedule. Pars are certified by an exact
solver, and random-walk, straight-east and greedy bots fail every
route. The release build is the playtested v0.5.0 presentation —
journal menu over the live erg, neighbour step-price preview,
water pips, floating cost labels — with no gameplay changes.

## v0.5.0 — The erg at dusk (M5 PEAK presentation)

The presentation max-out. The menu journal now sits left while the
live erg owns the right of frame: layered dune ridges, strata
mesas, cloud bands and first stars over the sunset, a flock
crossing the dusk. In play the board sits on a timber-and-rug
plinth with corner lamps, framed clear of the journal; dunes are
sculpted mounds with shaded slip faces (no more tents, no more
white handles), tiles carry worn speckle and salt-crust cracks,
towns gained annexes, awnings and hearth smoke, oases layered
pools with reed rims and palms that crowd the north shore so they
never hide the train, and the camels wear bridles, bells, plumes
and tasselled blanket panels. Feedback answers in under a second:
brass rings preview each neighbouring step's water price (never
the route), floating labels name every drink, delivery and
refill, dust bursts are coloured by event, the journal shows
water as pips that redden when the skins run low, and the toast
moved under the HUD where captures — and players — actually see
it. Gameplay, pars and the sim are untouched; bots still fail
all twelve.

## v0.4.0 — The depth systems bind (M4)

The three sealed journal pages open. **Cargo load:** from Route 4
the train walks laden with one salt load per town — dunes drink 3
while any load remains, and each delivery visibly lightens the
train (sacks come off the camels). **Trade:** fares now spend in
the journal or on the delivery screen — a bigger water skin
(+3 capacity, 3 fares) or a spare camel (4 fares) that joins the
train and carries the load so laden dunes drink 2 again; both
apply the moment you buy them and persist. **Sandstorms:** Routes
7, 9 and 12 mark a pass with flagged posts and a brass ring; the
journal counts down to the closure, dust warns two steps out, and
a swirling wall closes the pass for 4 steps. Routes re-parred by
the exact solver (now storm-phase aware): R6 28, R9 28, R11 30,
R12 32. Binding is asserted, not claimed: the unladen line runs
dry on R6/R11, the no-storm line fails the schedule on R7/R9/R12,
and each purchase cuts par where it should. Bots still fail all
twelve.

## v0.3.0 — Twelve routes, three districts (M3)

The road now runs through three districts, each re-lighting the
whole erg: the **Shallow Erg** at sunset (routes 1–6), the **Red
Hamada** at deeper dusk over red gravel with rock spires (routes
7–9: Through the Hamada, The False Well, The Red Stair), and the
**White Pan** at pale dawn over salt crust (routes 10–12:
Salt-Crust Crossing, Mirage Wells, The Last Caravanserai). Sky,
fog, sun, sand and dressing all shift per district; the journal
menu groups all twelve route cards under district headings and
fits 1280×720 without scrolling. Pars are solver-certified
(20 / 30 / 24 and 22 / 26 / 30); random-walk (0/500), straight-east
and greedy bots fail all twelve routes, and the par lines run the
skins to within a mouthful of dry.

## v0.2.0 — The Shallow Erg deepens (M2)

Three new routes, solver-certified pars 20 / 22 / 26: **The Dune
Sea** (a dune field where crossing drinks deep and skirting drinks
steps), **The One Well** (a single oasis serving three delivery
spokes — the well is the road), and **The Thirsty Crown** (four
towns, delivery order chosen before the first step). Random-walk
(0/500), straight-east and greedy bots fail all six routes; the par
lines run the skins to within a mouthful of dry. Toasts now fade in
fast with a stronger brass edge so denials and deliveries read at a
glance, and the off-grid scrub is twiggy tufts instead of bare cones.

## v0.1.0 — First water (M1 core)

Three routes across the Shallow Erg. Step the camel train cell by
cell: every step drinks water, dunes drink double, oases refill the
skins, rocks bar the way. Deliver salt to every marked town, then
reach the caravanserai gate. Pars are certified by an exact BFS
solver (14 / 20 / 20 steps); random-walk, straight-east and greedy
bots all fail every route. The three depth systems — cargo load,
the trade economy, the sandstorm schedule — are defined and
unit-tested in the sim, sealed in the journal until later roads
bind them. Sunset erg, authored camel train with woven saddle
blankets, footprint trail, dust, journal UI in indigo / saffron /
terracotta.
