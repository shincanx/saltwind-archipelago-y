// Saltwind Archipelago — rendering: a golden-hour sea, nine painted
// islands with landmarks you can steer by, the courier and her skiff,
// and a HUD whose map, route and quest card match the world exactly.

import {
  ISLANDS, REEFS, WHIRLPOOLS, WORLD, coastRadius,
  compassName, landmarkOf, portOf, scatterOn,
} from "./world.js";
import { UPGRADES, objective, scoreLine } from "./state.js";

const BIOMES = {
  harbor:  { sand: "#e8cf9a", grass: "#7fae56", dark: "#5d8a3e", roof: "#b4552d" },
  meadow:  { sand: "#eed9a4", grass: "#93c25e", dark: "#6da344", roof: "#c96f3b" },
  volcano: { sand: "#cbb59a", grass: "#6f7a4a", dark: "#4c4a3a", roof: "#8a3b2a" },
  jungle:  { sand: "#e6d29b", grass: "#4e9a52", dark: "#2f7038", roof: "#a05a2c" },
  town:    { sand: "#ecd6a2", grass: "#86b45c", dark: "#63913f", roof: "#a8432f" },
  frost:   { sand: "#eef3f2", grass: "#cfe4e2", dark: "#9fc4c6", roof: "#5b7f9e" },
  desert:  { sand: "#f0d48e", grass: "#dcb96a", dark: "#bd943f", roof: "#c2543a" },
  orchard: { sand: "#ecd3a0", grass: "#7fb254", dark: "#55853a", roof: "#b03a30" },
  rock:    { sand: "#d8c9a8", grass: "#8a9a63", dark: "#66744a", roof: "#7a4a34" },
};

const SCATTER = new Map();
for (const isle of ISLANDS) {
  SCATTER.set(isle.id, {
    trees: scatterOn(isle, isle.biome === "desert" || isle.biome === "frost" ? 14 : 46, 1),
    houses: scatterOn(isle, isle.biome === "town" || isle.biome === "harbor" ? 16 : 7, 2),
    rocks: scatterOn(isle, 12, 3),
  });
}

function islandPath(ctx, isle, scale) {
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const r = coastRadius(isle, a) * scale;
    const x = isle.x + Math.cos(a) * isle.rx * r;
    const y = isle.y + Math.sin(a) * isle.ry * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawWorld(ctx, state, view) {
  const { w, h } = view;
  const cam = cameraFor(state, view);
  drawSea(ctx, state, cam, view);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const isle of ISLANDS) drawIsland(ctx, isle, state);
  drawHazards(ctx, state);
  drawPearls(ctx, state);
  drawRoute(ctx, state);
  drawBoatAndCourier(ctx, state);
  ctx.restore();
  drawWeather(ctx, state, view);
  drawHud(ctx, state, view);
  if (state.won) drawVictory(ctx, state, view);
  return cam;
}

export function cameraFor(state, view) {
  const zoom = view.zoom || 1;
  const vw = view.w / zoom;
  const vh = view.h / zoom;
  return {
    zoom,
    x: Math.max(-80, Math.min(WORLD.width - vw + 80, state.player.x - vw / 2)),
    y: Math.max(-80, Math.min(WORLD.height - vh + 80, state.player.y - vh / 2)),
  };
}

function drawSea(ctx, state, cam, view) {
  const day = Math.sin(state.dayPhase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, day > 0.45 ? "#2e7fa3" : "#173f5e");
  grad.addColorStop(0.55, day > 0.45 ? "#1f6a8f" : "#123653");
  grad.addColorStop(1, day > 0.45 ? "#155a7d" : "#0c2a44");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  // Sun glitter / moon path and drifting wave strokes, world-anchored.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.strokeStyle = "rgba(255,244,214,0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173) % WORLD.width) + Math.sin(state.time * 0.7 + i) * 14;
    const y = ((i * 311) % WORLD.height) + Math.cos(state.time * 0.5 + i * 2) * 8;
    ctx.beginPath();
    ctx.arc(x, y, 16 + (i % 4) * 7, 0.15 * Math.PI, 0.55 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIsland(ctx, isle, state) {
  const pal = BIOMES[isle.biome];
  // Shallows halo, beach, grass, high ground: four coastlines nested.
  islandPath(ctx, isle, 1.16); ctx.fillStyle = "rgba(127,205,196,0.5)"; ctx.fill();
  islandPath(ctx, isle, 1.0); ctx.fillStyle = pal.sand; ctx.fill();
  islandPath(ctx, isle, 0.9); ctx.fillStyle = pal.grass; ctx.fill();
  islandPath(ctx, isle, 0.62); ctx.fillStyle = pal.dark; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;

  const scatter = SCATTER.get(isle.id);
  for (const rock of scatter.rocks) {
    ctx.fillStyle = "#8d8577";
    ctx.beginPath(); ctx.ellipse(rock.x, rock.y, 13 * rock.size, 9 * rock.size, 0.4, 0, 7); ctx.fill();
  }
  for (const tree of scatter.trees) drawTree(ctx, isle, tree);
  for (const house of scatter.houses) drawHouse(ctx, house, pal.roof);
  drawPort(ctx, isle);
  drawLandmark(ctx, isle, state);

  ctx.font = "bold 25px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(20,40,30,0.85)";
  ctx.fillText(isle.name, isle.x, isle.y + isle.ry * 0.78);
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillStyle = "rgba(20,40,30,0.65)";
  ctx.fillText(isle.peak, isle.x, isle.y + isle.ry * 0.78 + 21);
}

function drawTree(ctx, isle, tree) {
  const s = tree.size;
  if (isle.biome === "desert") {           // palm
    ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(tree.x, tree.y);
    ctx.quadraticCurveTo(tree.x + 6 * s, tree.y - 18 * s, tree.x + 12 * s, tree.y - 30 * s); ctx.stroke();
    ctx.strokeStyle = "#3e8a4a"; ctx.lineWidth = 3.4;
    for (let i = 0; i < 5; i++) {
      const a = -0.4 - i * 0.55;
      ctx.beginPath(); ctx.moveTo(tree.x + 12 * s, tree.y - 30 * s);
      ctx.quadraticCurveTo(tree.x + 12 * s + Math.cos(a) * 20 * s, tree.y - 30 * s + Math.sin(a) * 14 * s - 6,
        tree.x + 12 * s + Math.cos(a) * 30 * s, tree.y - 30 * s + Math.sin(a) * 20 * s + 8);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = "#6e4a2a";
  ctx.fillRect(tree.x - 2.4 * s, tree.y - 10 * s, 4.8 * s, 12 * s);
  ctx.fillStyle = isle.biome === "frost" ? "#dcefe8" : isle.biome === "orchard" ? "#4c9440" : "#2e7a3c";
  ctx.beginPath(); ctx.arc(tree.x, tree.y - 20 * s, 15 * s, 0, 7); ctx.fill();
  ctx.fillStyle = isle.biome === "orchard" ? "#d94f3d" : "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.arc(tree.x - 5 * s, tree.y - 25 * s, 6 * s, 0, 7); ctx.fill();
}

function drawHouse(ctx, house, roof) {
  const s = house.size;
  ctx.fillStyle = "#f2e4c4";
  ctx.fillRect(house.x - 15 * s, house.y - 12 * s, 30 * s, 22 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(house.x - 19 * s, house.y - 12 * s);
  ctx.lineTo(house.x, house.y - 28 * s);
  ctx.lineTo(house.x + 19 * s, house.y - 12 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5a3d24";
  ctx.fillRect(house.x - 4 * s, house.y - 2 * s, 8 * s, 12 * s);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(house.x + 7 * s, house.y - 7 * s, 6 * s, 6 * s);
}

function drawPort(ctx, isle) {
  const port = portOf(isle.id);
  ctx.strokeStyle = "#7a5a36"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(port.x + 34, port.y - 18); ctx.lineTo(port.x - 38, port.y + 26); ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(port.x + 34 - 72 * t, port.y - 18 + 44 * t);
    ctx.lineTo(port.x + 46 - 72 * t, port.y - 4 + 44 * t);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("⚓ port", port.x - 6, port.y + 52);
}

function drawLandmark(ctx, isle, state) {
  const mark = landmarkOf(isle.id);
  const x = mark.x, y = mark.y;
  ctx.save();
  ctx.translate(x, y);
  if (mark.kind === "beacon") {
    const lit = state.won;
    ctx.fillStyle = "#e8e2d2"; ctx.fillRect(-13, -86, 26, 86);
    ctx.fillStyle = "#c2452f"; ctx.fillRect(-13, -66, 26, 15); ctx.fillRect(-13, -36, 26, 15);
    ctx.fillStyle = lit ? "#ffd75e" : "#3a3f4a"; ctx.fillRect(-10, -104, 20, 18);
    ctx.fillStyle = "#26303c"; ctx.beginPath();
    ctx.moveTo(-15, -104); ctx.lineTo(0, -122); ctx.lineTo(15, -104); ctx.closePath(); ctx.fill();
    if (lit) {
      const sweep = state.time * 0.5;
      const beam = ctx.createLinearGradient(0, -95, Math.cos(sweep) * 420, -95 + Math.sin(sweep) * 160);
      beam.addColorStop(0, "rgba(255,215,94,0.55)"); beam.addColorStop(1, "rgba(255,215,94,0)");
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(0, -95);
      ctx.lineTo(Math.cos(sweep - 0.09) * 430, -95 + Math.sin(sweep - 0.09) * 430);
      ctx.lineTo(Math.cos(sweep + 0.09) * 430, -95 + Math.sin(sweep + 0.09) * 430);
      ctx.closePath(); ctx.fill();
    }
  } else if (mark.kind === "windmill") {
    ctx.fillStyle = "#f4efe0"; ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-9, -74); ctx.lineTo(9, -74); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7a5a36"; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = state.time * 0.45 + i * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(0, -66);
      ctx.lineTo(Math.cos(a) * 44, -66 + Math.sin(a) * 44); ctx.stroke();
      ctx.fillStyle = "#fff8e6";
      ctx.fillRect(Math.cos(a) * 30 - 6, -66 + Math.sin(a) * 30 - 6, 13, 13);
    }
  } else if (mark.kind === "bell") {
    ctx.fillStyle = "#e5d7b8"; ctx.fillRect(-15, -96, 30, 96);
    ctx.fillStyle = "#8a4a2e"; ctx.beginPath();
    ctx.moveTo(-21, -96); ctx.lineTo(0, -126); ctx.lineTo(21, -96); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f2c94c"; ctx.beginPath(); ctx.arc(0, -78, 11, 0, 7); ctx.fill();
    ctx.fillStyle = "#3a2c1c"; ctx.fillRect(-6, -34, 12, 34);
  } else if (mark.kind === "forge" || isle.biome === "volcano") {
    // The smoking cone behind the forge.
    ctx.fillStyle = "#5c5248"; ctx.beginPath();
    ctx.moveTo(-95, 26); ctx.lineTo(0, -118); ctx.lineTo(95, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff7a33"; ctx.beginPath(); ctx.ellipse(0, -112, 22, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(240,240,240,0.75)";
    for (let i = 0; i < 4; i++) {
      const rise = (state.time * 14 + i * 26) % 104;
      ctx.beginPath(); ctx.arc(Math.sin(i * 2 + state.time) * 9 + rise * 0.22, -122 - rise, 11 + rise * 0.16, 0, 7); ctx.fill();
    }
    drawHouse(ctx, { x: 66, y: 34, size: 1.25 }, "#8a3b2a");
  } else if (mark.kind === "tower") {
    ctx.strokeStyle = "#6e4a2a"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-8, -78); ctx.moveTo(18, 0); ctx.lineTo(8, -78); ctx.stroke();
    ctx.fillStyle = "#a05a2c"; ctx.fillRect(-26, -102, 52, 28);
    ctx.fillStyle = "#2f7038"; ctx.beginPath();
    ctx.moveTo(-34, -102); ctx.lineTo(0, -132); ctx.lineTo(34, -102); ctx.closePath(); ctx.fill();
  } else if (mark.kind === "bazaar") {
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = ["#c2543a", "#e0a83c", "#3f7f8c"][i + 1];
      ctx.beginPath(); ctx.moveTo(i * 44 - 26, -34); ctx.lineTo(i * 44, -62); ctx.lineTo(i * 44 + 26, -34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f2e4c4"; ctx.fillRect(i * 44 - 20, -34, 40, 34);
    }
  } else if (mark.kind === "barn") {
    ctx.fillStyle = "#b03a30"; ctx.fillRect(-34, -44, 68, 44);
    ctx.fillStyle = "#7e2a24"; ctx.beginPath();
    ctx.moveTo(-40, -44); ctx.lineTo(0, -72); ctx.lineTo(40, -44); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 4; ctx.strokeRect(-13, -30, 26, 30);
  } else if (mark.kind === "hut") {
    ctx.fillStyle = "#dfe9ea"; ctx.beginPath(); ctx.arc(0, 0, 34, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#9fc4c6"; ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(44, -74); ctx.lineTo(58, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#33505e"; ctx.fillRect(-8, -24, 16, 24);
  } else {
    drawHouse(ctx, { x: 0, y: 6, size: 1.7 }, "#b4552d");
    ctx.fillStyle = "#26303c"; ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("HARBOR OFFICE", 0, -52);
  }
  ctx.restore();
  ctx.font = "bold 16px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,248,230,0.95)";
  ctx.fillText(`◆ ${mark.name}`, x, y + 34);
}

function drawHazards(ctx, state) {
  for (const pool of WHIRLPOOLS) {
    ctx.strokeStyle = "rgba(220,245,250,0.8)";
    for (let ring = 0; ring < 3; ring++) {
      ctx.lineWidth = 3.4 - ring * 0.7;
      ctx.beginPath();
      const start = state.time * pool.spin * (0.9 + ring * 0.35) + ring * 2.1;
      ctx.arc(pool.x, pool.y, pool.r * (0.32 + ring * 0.3), start, start + 4.4);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(10,50,70,0.55)";
    ctx.beginPath(); ctx.arc(pool.x, pool.y, pool.r * 0.2, 0, 7); ctx.fill();
  }
  for (const reef of REEFS) {
    ctx.fillStyle = "#6d6a63";
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + reef.x * 0.01;
      ctx.beginPath();
      ctx.moveTo(reef.x + Math.cos(a) * reef.r * 0.7, reef.y + Math.sin(a) * reef.r * 0.7);
      ctx.lineTo(reef.x + Math.cos(a) * reef.r * 0.25, reef.y + Math.sin(a) * reef.r * 0.25 - reef.r * 0.55);
      ctx.lineTo(reef.x + Math.cos(a + 0.7) * reef.r * 0.7, reef.y + Math.sin(a + 0.7) * reef.r * 0.7);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(reef.x, reef.y, reef.r * 0.95, 0, 7); ctx.stroke();
  }
}

function drawPearls(ctx, state) {
  for (const pearl of state.pearls) {
    if (pearl.taken) continue;
    const pulse = 1 + Math.sin(state.time * 3 + pearl.id) * 0.25;
    ctx.fillStyle = "rgba(255,240,200,0.35)";
    ctx.beginPath(); ctx.arc(pearl.x, pearl.y, 17 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff6da";
    ctx.beginPath(); ctx.arc(pearl.x, pearl.y, 7, 0, 7); ctx.fill();
    ctx.fillStyle = "#e8b64c"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("✦", pearl.x, pearl.y - 14 * pulse);
  }
}

function drawRoute(ctx, state) {
  const goal = objective(state);
  const p = state.player;
  ctx.strokeStyle = "rgba(255,215,94,0.95)";
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 12]);
  ctx.lineDashOffset = -state.time * 42;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  const midX = (p.x + goal.x) / 2 + Math.sin(state.time * 0.4) * 30;
  const midY = (p.y + goal.y) / 2 - 60;
  ctx.quadraticCurveTo(midX, midY, goal.x, goal.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const bob = Math.sin(state.time * 2.6) * 7;
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath();
  ctx.moveTo(goal.x, goal.y - 58 + bob);
  ctx.lineTo(goal.x - 15, goal.y - 86 + bob);
  ctx.lineTo(goal.x + 15, goal.y - 86 + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#8a5a12"; ctx.lineWidth = 2.4; ctx.stroke();
}

function drawBoatAndCourier(ctx, state) {
  const p = state.player;
  const boat = state.boat;
  // Wake first, so hull and courier sit on top of it.
  if (p.mode === "sail" && boat.speed > 40) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x - Math.cos(boat.heading) * i * 26, p.y - Math.sin(boat.heading) * i * 26,
        10 + i * 8, boat.heading + 2.2, boat.heading + 4.1);
      ctx.stroke();
    }
  }
  drawSkiff(ctx, boat.x, boat.y, boat.heading, state);
  if (p.mode === "walk") drawCourier(ctx, p.x, p.y, p.facing, p.stride, state.carrying);
  else drawCourier(ctx, p.x - Math.cos(boat.heading) * 8, p.y - Math.sin(boat.heading) * 8 - 12, p.facing, 0, state.carrying);
}

function drawSkiff(ctx, x, y, heading, state) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = "#7a4a2a";
  ctx.beginPath();
  ctx.moveTo(40, 0); ctx.quadraticCurveTo(18, 17, -30, 14);
  ctx.lineTo(-38, 0); ctx.lineTo(-30, -14);
  ctx.quadraticCurveTo(18, -17, 40, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a06a3c";
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 10.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#4c3018"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(4, -52); ctx.stroke();
  const billow = 16 + Math.sin(state.time * 2.2) * 3;
  ctx.fillStyle = state.owned.sail ? "#ffd75e" : "#fff6e0";
  ctx.beginPath();
  ctx.moveTo(6, -52);
  ctx.quadraticCurveTo(6 + billow, -30, 34, -6);
  ctx.lineTo(6, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#c9b48a"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = "#c2452f";
  ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(24, -46); ctx.lineTo(4, -40); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCourier(ctx, x, y, facing, stride, carrying) {
  const step = Math.sin(stride) * 7;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(0, 20, 15, 5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#33415c"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(step, 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-step, 19); ctx.stroke();
  ctx.fillStyle = "#2e7f86";                       // teal courier coat
  ctx.beginPath(); ctx.ellipse(0, -6, 11, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2c094";                       // face
  ctx.beginPath(); ctx.arc(1, -25, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#e0a83c";                       // wide straw hat
  ctx.beginPath(); ctx.ellipse(1, -30, 15, 4.6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(1, -31, 8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "#f2c094"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(13, carrying ? -2 : 4 + step * 0.4); ctx.stroke();
  if (carrying) {
    ctx.fillStyle = "#c98d4b";
    ctx.fillRect(8, -12, 17, 14);
    ctx.strokeStyle = "#8a5a24"; ctx.lineWidth = 2; ctx.strokeRect(8, -12, 17, 14);
    ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(25, -5); ctx.stroke();
  }
  ctx.restore();
}

function drawWeather(ctx, state, view) {
  const night = Math.max(0, Math.sin(state.dayPhase * Math.PI * 2 + Math.PI / 2)) ;
  if (night > 0.25) {
    ctx.fillStyle = `rgba(8,18,44,${(night - 0.25) * 0.52})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (state.storm > 0.08) {
    ctx.fillStyle = `rgba(30,44,58,${state.storm * 0.34})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.strokeStyle = "rgba(210,230,245,0.55)"; ctx.lineWidth = 1.6;
    const slant = Math.cos(state.wind.angle) * 22;
    for (let i = 0; i < 130 * state.storm; i++) {
      const x = (i * 97 + state.time * 620) % (view.w + 60) - 30;
      const y = (i * 61 + state.time * 880) % (view.h + 40) - 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + slant, y + 17); ctx.stroke();
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(16,38,48,0.82)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,215,94,0.75)"; ctx.lineWidth = 2; ctx.stroke();
}

function drawHud(ctx, state, view) {
  const goal = objective(state);
  // Quest card, top-left: the task in words big enough to read small.
  panel(ctx, 18, 16, 470, 118);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd75e"; ctx.font = "bold 21px Georgia, serif";
  ctx.fillText(state.won ? "★ CONTRACT COMPLETE ★" : `✉ PARCEL ${Math.min(state.leg + 1, 6)} OF 6`, 36, 48);
  ctx.fillStyle = "#fff6e0"; ctx.font = "19px Georgia, serif";
  wrapText(ctx, goal.label, 36, 78, 436, 24);
  ctx.fillStyle = "#bfe0da"; ctx.font = "16px Georgia, serif";
  ctx.fillText(scoreLine(state), 36, 124);

  drawMinimap(ctx, state, view);

  // Bottom bar: controls, wind, hull.
  panel(ctx, 18, view.h - 76, view.w - 36, 58);
  ctx.fillStyle = "#fff6e0"; ctx.font = "17px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("WASD / arrows move & steer · Shift run / full sail · E board · deliver · mend · 1-3 buy at port · M map", 36, view.h - 40);
  const windTxt = `Wind ${compassName(state.wind.angle)} ${state.storm > 0.4 ? "· SQUALL!" : ""}`;
  ctx.fillStyle = state.storm > 0.4 ? "#ff9a7a" : "#bfe0da";
  ctx.textAlign = "right";
  ctx.fillText(windTxt, view.w - 36, view.h - 40);
  // Hull bar.
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(view.w - 236, view.h - 66, 200, 10);
  ctx.fillStyle = state.hull > 45 ? "#7fc25e" : "#e05a3a";
  ctx.fillRect(view.w - 236, view.h - 66, 200 * Math.max(0, state.hull) / 100, 10);

  // The latest word from the world, centre-bottom.
  if (state.time - state.messageAt < 9) {
    ctx.font = "italic 19px Georgia, serif"; ctx.textAlign = "center";
    const wdt = Math.min(view.w - 80, ctx.measureText(state.message).width + 44);
    panel(ctx, (view.w - wdt) / 2, view.h - 142, wdt, 46);
    ctx.fillStyle = "#fff6e0";
    ctx.fillText(state.message, view.w / 2, view.h - 113);
  }
  drawShopHint(ctx, state, view);
}

function drawShopHint(ctx, state, view) {
  const missing = UPGRADES.filter((u) => !state.owned[u.id]);
  if (!missing.length) return;
  panel(ctx, 18, 148, 470, 30 + missing.length * 24);
  ctx.textAlign = "left"; ctx.fillStyle = "#ffd75e"; ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("SHIPWRIGHT (at any port)", 36, 172);
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#fff6e0";
  missing.forEach((up, i) => {
    ctx.fillText(`${UPGRADES.indexOf(up) + 1} · ${up.name} — ${up.cost}c · ${up.blurb}`, 36, 196 + i * 24);
  });
}

function drawMinimap(ctx, state, view) {
  const mw = 330, mh = 224;
  const mx = view.w - mw - 18, my = 16;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 40);
  ctx.fillStyle = "#17455e";
  ctx.fillRect(mx, my, mw, mh);
  const sx = mw / WORLD.width, sy = mh / WORLD.height;
  for (const isle of ISLANDS) {
    ctx.fillStyle = BIOMES[isle.biome].grass;
    ctx.beginPath();
    ctx.ellipse(mx + isle.x * sx, my + isle.y * sy, isle.rx * sx, isle.ry * sy, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#fff6e0"; ctx.font = "bold 11px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(isle.name.replace(" Isle", "").replace(" Cay", ""), mx + isle.x * sx, my + isle.y * sy + 4);
  }
  const goal = objective(state);
  ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(mx + state.player.x * sx, my + state.player.y * sy);
  ctx.lineTo(mx + goal.x * sx, my + goal.y * sy);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath(); ctx.arc(mx + goal.x * sx, my + goal.y * sy, 6, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 5.5, 0, 7); ctx.fill();
  ctx.strokeStyle = "#c2452f"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = "#ffd75e"; ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("THE NINE TIDES — chart", mx + 2, my + mh + 24);
  ctx.textAlign = "right"; ctx.fillStyle = "#bfe0da";
  ctx.fillText(`wind ${compassName(state.wind.angle)} →`, mx + mw - 2, my + mh + 24);
}

function drawVictory(ctx, state, view) {
  ctx.fillStyle = "rgba(10,30,44,0.45)";
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 330, view.h / 2 - 120, 660, 240);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd75e"; ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("★ THE BEACON BURNS ★", view.w / 2, view.h / 2 - 48);
  ctx.fillStyle = "#fff6e0"; ctx.font = "21px Georgia, serif";
  ctx.fillText("Six parcels delivered across the Nine Tides.", view.w / 2, view.h / 2 - 6);
  ctx.fillText(scoreLine(state), view.w / 2, view.h / 2 + 32);
  ctx.font = "italic 18px Georgia, serif"; ctx.fillStyle = "#bfe0da";
  ctx.fillText("Keep sailing — the pearls are still out there. R sails a new contract.", view.w / 2, view.h / 2 + 72);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}
