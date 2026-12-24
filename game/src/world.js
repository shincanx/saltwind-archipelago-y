// Saltwind Archipelago — the world itself: nine islands on one open sea,
// their ports, landmarks, hazards and the courier route that links them.
// Pure data and geometry only, so the same module runs in the browser
// game and in the headless playtest harness under Node.

export const WORLD = { width: 2800, height: 1900 };

// Each island is a blobby ellipse. `seed` wobbles its coastline the same
// way every run, `hue` picks its biome palette in the renderer, and
// `peak` is the landmark a sailor steers by from far offshore.
export const ISLANDS = [
  { id: "brine",   name: "Port Brine",    x: 420,  y: 1420, rx: 300, ry: 215, seed: 11, biome: "harbor",  peak: "harbor cranes" },
  { id: "gull",    name: "Gullrest",      x: 900,  y: 1080, rx: 215, ry: 160, seed: 23, biome: "meadow",  peak: "white windmill" },
  { id: "ember",   name: "Emberfall",     x: 1450, y: 1380, rx: 330, ry: 250, seed: 37, biome: "volcano", peak: "smoking cone" },
  { id: "tangle",  name: "Tanglewood",    x: 720,  y: 520,  rx: 290, ry: 230, seed: 41, biome: "jungle",  peak: "canopy tower" },
  { id: "bell",    name: "Bellhaven",     x: 1420, y: 760,  rx: 255, ry: 195, seed: 53, biome: "town",    peak: "bell tower" },
  { id: "frost",   name: "Frostbite Cay", x: 2050, y: 430,  rx: 240, ry: 175, seed: 67, biome: "frost",   peak: "ice spire" },
  { id: "dune",    name: "Dunemarket",    x: 2180, y: 1180, rx: 310, ry: 225, seed: 71, biome: "desert",  peak: "striped bazaar" },
  { id: "orchard", name: "Orchard Isle",  x: 1980, y: 1620, rx: 225, ry: 165, seed: 83, biome: "orchard", peak: "red barn" },
  { id: "beacon",  name: "Beacon Rock",   x: 2480, y: 760,  rx: 185, ry: 150, seed: 97, biome: "rock",    peak: "Grand Beacon" },
];

// A port is where the skiff can dock; a landmark is where a parcel is
// handed over on foot. Both sit on their island, offset from its heart.
export const PORTS = ISLANDS.map((isle) => ({
  island: isle.id,
  x: isle.x - isle.rx * 0.72,
  y: isle.y + isle.ry * 0.55,
}));

export const LANDMARKS = [
  { island: "brine",   name: "Harbor Office",   dx: -40, dy: -30, kind: "office" },
  { island: "gull",    name: "Windmill Door",   dx: 10,  dy: -70, kind: "windmill" },
  { island: "ember",   name: "Forge of Ash",    dx: 90,  dy: 40,  kind: "forge" },
  { island: "tangle",  name: "Canopy Post",     dx: 0,   dy: -60, kind: "tower" },
  { island: "bell",    name: "Bell Tower Steps", dx: 0,  dy: -80, kind: "bell" },
  { island: "frost",   name: "Ice Fisher Hut",  dx: -60, dy: 30,  kind: "hut" },
  { island: "dune",    name: "Bazaar Arch",     dx: 30,  dy: -20, kind: "bazaar" },
  { island: "orchard", name: "Cider Barn",      dx: 20,  dy: -40, kind: "barn" },
  { island: "beacon",  name: "Grand Beacon",    dx: 0,   dy: -50, kind: "beacon" },
];

export function landmarkOf(islandId) {
  const mark = LANDMARKS.find((m) => m.island === islandId);
  const isle = islandById(islandId);
  return { ...mark, x: isle.x + mark.dx, y: isle.y + mark.dy };
}

export function islandById(id) {
  return ISLANDS.find((isle) => isle.id === id);
}

export function portOf(islandId) {
  return PORTS.find((port) => port.island === islandId);
}

// Coastline wobble: a few sine harmonics of the island seed, so every
// shore is irregular yet identical on every visit and on the minimap.
export function coastRadius(isle, angle) {
  const wobble =
    0.10 * Math.sin(angle * 3 + isle.seed) +
    0.06 * Math.sin(angle * 5 + isle.seed * 2.7) +
    0.035 * Math.sin(angle * 9 + isle.seed * 5.1);
  return 1 + wobble;
}

// Normalised distance to an island heart: below 1 is dry land, near 1
// is the beach, above 1.25 is open sea. The renderer shades by it and
// the movement code collides by it, so map and world always agree.
export function shoreDistance(isle, x, y) {
  const dx = (x - isle.x) / isle.rx;
  const dy = (y - isle.y) / isle.ry;
  const angle = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) / coastRadius(isle, angle);
}

export function islandAt(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const isle of ISLANDS) {
    const d = shoreDistance(isle, x, y);
    if (d < bestD) { bestD = d; best = isle; }
  }
  return { island: best, distance: bestD, onLand: bestD < 0.94, inShallows: bestD < 1.18 };
}

// Whirlpools: slow spirals that drag a skiff off its route and chew the
// hull. They sit in the straits a lazy straight line would cross.
export const WHIRLPOOLS = [
  { x: 1120, y: 1240, r: 95, spin: 1 },
  { x: 1760, y: 980,  r: 110, spin: -1 },
  { x: 1080, y: 640,  r: 85,  spin: 1 },
  { x: 2280, y: 1450, r: 90,  spin: -1 },
];

// Reef teeth near the rich islands: fast water, hard edges.
export const REEFS = [
  { x: 1830, y: 1420, r: 46 }, { x: 1910, y: 1500, r: 38 },
  { x: 1240, y: 1120, r: 42 }, { x: 2330, y: 920, r: 44 },
  { x: 560, y: 880, r: 40 }, { x: 1620, y: 500, r: 42 },
];

// Tide pearls reward detours: twelve glints scattered off the routes.
export const PEARLS = [
  [640, 1180], [1180, 900], [1660, 1180], [980, 320], [1720, 640],
  [2320, 560], [2480, 1080], [1560, 1620], [300, 980], [820, 1560],
  [2060, 880], [1280, 300],
].map(([x, y], i) => ({ id: i, x, y, taken: false }));

// The courier contract: six parcels, each leg longer and stranger than
// the last, ending with the beacon oil that lights the Grand Beacon.
export const CONTRACT = [
  { from: "brine", to: "gull",    parcel: "a sack of harbor mail",        pay: 40,  note: "Short hop north-east. Mind the shallows." },
  { from: "gull",  to: "tangle",  parcel: "windmill flour for the canopy", pay: 65,  note: "Up the green coast; whirlpool in the strait." },
  { from: "tangle", to: "bell",   parcel: "a bell-rope, coiled and tarred", pay: 80, note: "East across open water. Watch the wind shift." },
  { from: "bell",  to: "ember",   parcel: "glass panes for the forge",     pay: 110, note: "South to the smoking cone. Fragile!" },
  { from: "ember", to: "dune",    parcel: "ember-iron for the bazaar",     pay: 140, note: "The long east run, past the reef teeth." },
  { from: "dune",  to: "beacon",  parcel: "the beacon oil, sealed in brass", pay: 200, note: "North to Beacon Rock. Light the Grand Beacon." },
];

// Deterministic scatter for trees, houses and rocks on an island, so
// the world is hand-placed in spirit but identical for every player.
export function scatterOn(isle, count, salt) {
  const points = [];
  let s = isle.seed * 1000 + salt * 77 + 13;
  const next = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  let guard = 0;
  while (points.length < count && guard++ < count * 40) {
    const angle = next() * Math.PI * 2;
    const radius = Math.sqrt(next()) * 0.82;
    const x = isle.x + Math.cos(angle) * radius * isle.rx;
    const y = isle.y + Math.sin(angle) * radius * isle.ry;
    if (shoreDistance(isle, x, y) < 0.86) points.push({ x, y, size: 0.7 + next() * 0.7, flip: next() > 0.5 });
  }
  return points;
}

export function compassName(angle) {
  const names = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const idx = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return names[idx];
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
