// Saltwind Archipelago — game state and rules: the courier contract,
// wind and sailing, hull damage, upgrades and the win condition.
// No DOM in here: the browser shell feeds it input, the playtest feeds
// it scripted input, and both get the same game.

import {
  CONTRACT, PEARLS, REEFS, WHIRLPOOLS, WORLD,
  distance, islandAt, islandById, landmarkOf, portOf,
} from "./world.js";

export const UPGRADES = [
  { id: "sail",    name: "Gullwing Sail",   cost: 90,  blurb: "+35% speed under canvas" },
  { id: "hull",    name: "Oak-Banded Hull", cost: 110, blurb: "half damage from reef and storm" },
  { id: "lantern", name: "Storm Lantern",   cost: 70,  blurb: "see farther at night, pearls glint" },
];

export function newGame() {
  const start = landmarkOf("brine");
  const port = portOf("brine");
  return {
    time: 0,               // seconds played
    dayPhase: 0.32,        // 0 dawn, 0.5 noon, 1 midnight-ish cycle
    player: { x: start.x, y: start.y, vx: 0, vy: 0, facing: 1, mode: "walk", stride: 0 },
    boat: { x: port.x, y: port.y, heading: -0.6, speed: 0 },
    coins: 25,
    hull: 100,
    leg: 0,                // index into CONTRACT
    carrying: false,
    delivered: 0,
    pearls: PEARLS.map((p) => ({ ...p })),
    pearlsFound: 0,
    owned: {},
    wind: { angle: -0.9, strength: 0.7 },
    storm: 0,              // 0 calm .. 1 full squall
    message: "Take the first parcel from the Harbor Office (E).",
    messageAt: 0,
    won: false,
    rescues: 0,
    log: [],
  };
}

export function currentLeg(state) {
  return CONTRACT[Math.min(state.leg, CONTRACT.length - 1)];
}

// Where the dotted route points right now: the pickup landmark, then
// the destination port, then its landmark on foot.
export function objective(state) {
  if (state.won) return { x: landmarkOf("beacon").x, y: landmarkOf("beacon").y, label: "The Grand Beacon burns. Free sail!" };
  const leg = currentLeg(state);
  if (!state.carrying) {
    const mark = landmarkOf(leg.from);
    return { ...mark, label: `Pick up ${leg.parcel} — ${mark.name}, ${islandById(leg.from).name}` };
  }
  const dest = islandById(leg.to);
  const here = islandAt(state.player.x, state.player.y);
  if (here.onLand && here.island.id === leg.to) {
    const mark = landmarkOf(leg.to);
    return { ...mark, label: `Deliver to ${mark.name}, ${dest.name}` };
  }
  const port = portOf(leg.to);
  return { ...port, label: `Sail to ${dest.name} — steer by its ${dest.peak}` };
}

function say(state, text) {
  state.message = text;
  state.messageAt = state.time;
  state.log.push(text);
}

// Wind veers slowly and storms roll through on a long swell, so a
// route that was a reach an hour ago can become a beat to windward.
export function updateWeather(state, dt) {
  state.wind.angle += Math.sin(state.time * 0.011) * 0.05 * dt;
  state.wind.strength = 0.55 + 0.35 * Math.sin(state.time * 0.017 + 2);
  const swell = Math.sin(state.time * 0.008 + 1.3);
  state.storm = Math.max(0, Math.min(1, (swell - 0.55) * 2.4));
  state.dayPhase = (state.dayPhase + dt / 420) % 1;
}

// Sailing speed: fastest on a broad reach, slow dead into the wind,
// so choosing a tack is a real decision and not decoration.
export function sailFactor(heading, windAngle) {
  const off = Math.abs(Math.atan2(Math.sin(heading - windAngle), Math.cos(heading - windAngle)));
  if (off < 0.45) return 0.25;                    // in irons
  return 0.45 + 0.55 * Math.sin(Math.min(off, Math.PI * 0.82));
}

const WALK_SPEED = 215;
const SAIL_SPEED = 330;

export function stepGame(state, input, dt) {
  if (state.won && !input.free) { /* still sail, below */ }
  state.time += dt;
  updateWeather(state, dt);
  const p = state.player;

  if (p.mode === "walk") stepWalking(state, input, dt);
  else stepSailing(state, input, dt);

  p.x = Math.max(30, Math.min(WORLD.width - 30, p.x));
  p.y = Math.max(30, Math.min(WORLD.height - 30, p.y));

  collectPearls(state);
  if (input.interact) interact(state);
  if (input.buy) buyUpgrade(state, input.buy);
  return state;
}

function stepWalking(state, input, dt) {
  const p = state.player;
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy) || 1;
  const here = islandAt(p.x, p.y);
  const wading = !here.onLand;                    // knee-deep in the shallows
  const speed = WALK_SPEED * (wading ? 0.45 : 1) * (input.run ? 1.45 : 1);
  const nx = p.x + (dx / len) * speed * dt * (dx || dy ? 1 : 0);
  const ny = p.y + (dy / len) * speed * dt * (dx || dy ? 1 : 0);
  // Deep water stops a walker: the sea is the skiff's road, not yours.
  if (islandAt(nx, ny).distance < 1.12) { p.x = nx; p.y = ny; }
  else if (islandAt(nx, p.y).distance < 1.12) p.x = nx;
  else if (islandAt(p.x, ny).distance < 1.12) p.y = ny;
  if (dx) p.facing = Math.sign(dx);
  p.stride += (dx || dy) ? dt * (input.run ? 11 : 8) : 0;
  p.vx = dx * speed; p.vy = dy * speed;
}

function stepSailing(state, input, dt) {
  const p = state.player;
  const boat = state.boat;
  if (input.left) boat.heading -= 1.9 * dt;
  if (input.right) boat.heading += 1.9 * dt;
  const trim = input.up ? 1 : input.down ? 0.25 : 0.62;
  const rig = state.owned.sail ? 1.35 : 1;
  const target = SAIL_SPEED * rig * trim *
    sailFactor(boat.heading, state.wind.angle) *
    (0.7 + state.wind.strength * 0.6);
  boat.speed += (target - boat.speed) * Math.min(1, dt * 0.9);

  let vx = Math.cos(boat.heading) * boat.speed;
  let vy = Math.sin(boat.heading) * boat.speed;

  // Whirlpools pull and spin; reefs and beaches stop and scar the hull.
  for (const pool of WHIRLPOOLS) {
    const d = distance(p, pool);
    if (d < pool.r * 1.6) {
      const pull = (1 - d / (pool.r * 1.6)) * 150;
      const ang = Math.atan2(pool.y - p.y, pool.x - p.x);
      vx += Math.cos(ang) * pull - Math.sin(ang) * pull * 0.8 * pool.spin;
      vy += Math.sin(ang) * pull + Math.cos(ang) * pull * 0.8 * pool.spin;
      if (d < pool.r * 0.55) damageHull(state, 6 * dt, "The whirlpool worries the hull!");
    }
  }
  const nx = p.x + vx * dt;
  const ny = p.y + vy * dt;
  const shore = islandAt(nx, ny);
  const nowShore = islandAt(p.x, p.y);
  // Grounding only bites when sailing *into* land; a skiff beached in
  // the shallows can always work its way back out to deep water.
  if (shore.distance < 0.97 && shore.distance < nowShore.distance - 0.0005) {
    if (boat.speed > 130) damageHull(state, (boat.speed - 110) * 0.09, "You ground on the beach!");
    boat.speed *= 0.25;
  } else {
    p.x = nx; p.y = ny;
  }
  for (const reef of REEFS) {
    if (distance(p, reef) < reef.r && boat.speed > 90) {
      damageHull(state, 14 * dt * (boat.speed / 160), "Reef teeth rake the hull!");
      boat.speed *= 1 - 0.8 * dt;
    }
  }
  if (state.storm > 0.55 && boat.speed > 200) {
    damageHull(state, (state.storm - 0.5) * 5 * dt, "The squall strains the rigging!");
  }
  p.vx = vx; p.vy = vy;
  p.facing = Math.cos(boat.heading) >= 0 ? 1 : -1;
  boat.x = p.x; boat.y = p.y;
}

export function damageHull(state, amount, why) {
  const real = amount * (state.owned.hull ? 0.5 : 1);
  state.hull -= real;
  if (why && state.time - state.messageAt > 4) say(state, why);
  if (state.hull <= 0) rescue(state);
}

// Losing is soft but real: a fisher tows you home, the parcel (if any)
// is fished out, and the tow costs half your coins.
export function rescue(state) {
  const port = portOf(currentLeg(state).from);
  state.rescues += 1;
  state.hull = 55;
  state.coins = Math.floor(state.coins / 2);
  state.player.mode = "sail";
  state.player.x = port.x; state.player.y = port.y;
  state.boat.x = port.x; state.boat.y = port.y; state.boat.speed = 0;
  say(state, `A fisher tows your swamped skiff to ${islandById(currentLeg(state).from).name}. Tow fee: half your coins.`);
}

function collectPearls(state) {
  for (const pearl of state.pearls) {
    if (!pearl.taken && distance(state.player, pearl) < 42) {
      pearl.taken = true;
      state.pearlsFound += 1;
      state.coins += 15;
      say(state, `Tide pearl! +15 coins (${state.pearlsFound}/12 found).`);
    }
  }
}

// E does the nearest sensible thing: board or beach the skiff, take a
// parcel, hand one over, or (at a port with coins) mend the hull.
export function interact(state) {
  const p = state.player;
  const leg = currentLeg(state);
  const nearBoat = distance(p, state.boat) < 95;
  const here = islandAt(p.x, p.y);

  if (p.mode === "sail") {
    if (here.distance < 1.22) {
      p.mode = "walk";
      // Step ashore toward the island heart, out of the surf.
      const toward = Math.atan2(here.island.y - p.y, here.island.x - p.x);
      p.x += Math.cos(toward) * 46;
      p.y += Math.sin(toward) * 46;
      say(state, `You beach the skiff on ${here.island.name}. WASD to walk, E to board again.`);
    } else say(state, "Too deep to step ashore — sail into the shallows first.");
    return;
  }
  if (!state.carrying && here.island.id === leg.from &&
      distance(p, landmarkOf(leg.from)) < 85) {
    state.carrying = true;
    say(state, `Parcel taken: ${leg.parcel}. ${leg.note}`);
    return;
  }
  if (state.carrying && here.island.id === leg.to &&
      distance(p, landmarkOf(leg.to)) < 85) {
    deliver(state);
    return;
  }
  if (nearBoat) {
    p.mode = "sail";
    p.x = state.boat.x; p.y = state.boat.y;
    say(state, "Under canvas. A/D steer, W trim for speed, mind the wind arrow.");
    return;
  }
  if (here.onLand && state.hull < 100 && state.coins >= 20 &&
      distance(p, portOf(here.island.id)) < 110) {
    state.coins -= 20;
    state.hull = 100;
    say(state, "The shipwright mends your hull good as new. −20 coins.");
    return;
  }
  say(state, "Nothing to do here. Follow the dotted route.");
}

export function deliver(state) {
  const leg = currentLeg(state);
  state.carrying = false;
  state.delivered += 1;
  state.coins += leg.pay;
  if (state.leg >= CONTRACT.length - 1) {
    state.won = true;
    say(state, `The beacon oil catches — the Grand Beacon blazes over the Nine Tides! Contract complete: ${state.delivered} parcels, ${state.pearlsFound} pearls, ${state.coins} coins.`);
  } else {
    state.leg += 1;
    const next = currentLeg(state);
    say(state, `Delivered! +${leg.pay} coins. Next: ${next.parcel}, from ${islandById(next.from).name}.`);
  }
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.owned[id]) return false;
  const here = islandAt(state.player.x, state.player.y);
  if (!here.onLand || distance(state.player, portOf(here.island.id)) > 130) {
    say(state, "Upgrades are sold at any port. Dock and walk to the jetty.");
    return false;
  }
  if (state.coins < up.cost) {
    say(state, `${up.name} costs ${up.cost} coins — you have ${state.coins}.`);
    return false;
  }
  state.coins -= up.cost;
  state.owned[id] = true;
  say(state, `Fitted: ${up.name} (${up.blurb}).`);
  return true;
}

export function scoreLine(state) {
  return `${state.delivered}/6 parcels · ${state.pearlsFound}/12 pearls · ${state.coins} coins · hull ${Math.max(0, Math.round(state.hull))}%`;
}
