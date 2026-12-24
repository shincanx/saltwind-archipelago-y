// Saltwind Archipelago — browser shell: keyboard and mouse input, the
// frame loop, procedural sea-and-gull audio, and screenshot poses.
// All rules live in state.js, all painting in render.js; this file
// only wires the player's hands to them.

import { newGame, stepGame } from "./state.js";
import { drawWorld } from "./render.js";
import { islandById, landmarkOf, portOf } from "./world.js";

const canvas = document.getElementById("sea");
const ctx = canvas.getContext("2d");
let state = newGame();
const keys = new Set();
let interactQueued = false;
let buyQueued = null;
let audio = null;

function resize() {
  if (new URLSearchParams(location.search).has("shot")) {
    canvas.width = 1280;
    canvas.height = 800;
    canvas.style.width = "1280px";
    canvas.style.height = "800px";
    return;
  }
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === "e" || key === " ") interactQueued = true;
  if (key === "1") buyQueued = "sail";
  if (key === "2") buyQueued = "hull";
  if (key === "3") buyQueued = "lantern";
  if (key === "r" && state.won) state = newGame();
  startAudio();
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

// Mouse: hold to steer the skiff (or walk) toward the pointer, so the
// game plays with keyboard and mouse as the brief asks.
let pointer = null;
canvas.addEventListener("pointerdown", (event) => { pointer = { x: event.clientX, y: event.clientY }; startAudio(); });
canvas.addEventListener("pointermove", (event) => { if (pointer) pointer = { x: event.clientX, y: event.clientY }; });
window.addEventListener("pointerup", () => { pointer = null; });

function readInput() {
  const input = {
    left: keys.has("a") || keys.has("arrowleft"),
    right: keys.has("d") || keys.has("arrowright"),
    up: keys.has("w") || keys.has("arrowup"),
    down: keys.has("s") || keys.has("arrowdown"),
    run: keys.has("shift"),
    interact: interactQueued,
    buy: buyQueued,
  };
  interactQueued = false;
  buyQueued = null;
  if (pointer) {
    const dx = pointer.x - canvas.width / 2;
    const dy = pointer.y - canvas.height / 2;
    if (state.player.mode === "walk") {
      if (dx < -30) input.left = true;
      if (dx > 30) input.right = true;
      if (dy < -30) input.up = true;
      if (dy > 30) input.down = true;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - state.boat.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (diff < -0.12) input.left = true;
      if (diff > 0.12) input.right = true;
      input.up = true;
    }
  }
  return input;
}

// Procedural audio: filtered noise for surf, a soft two-note gull cry
// now and then, and a wooden thunk when a parcel changes hands. No
// audio files, nothing loaded, starts on the first key or click.
function startAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const surf = ac.createBufferSource();
    surf.buffer = buffer; surf.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 520;
    const gain = ac.createGain(); gain.gain.value = 0.11;
    const swell = ac.createOscillator(); swell.frequency.value = 0.09;
    const swellGain = ac.createGain(); swellGain.gain.value = 0.05;
    swell.connect(swellGain); swellGain.connect(gain.gain);
    surf.connect(filter); filter.connect(gain); gain.connect(ac.destination);
    surf.start(); swell.start();
    audio = { ac, lastDelivered: 0, nextGull: 4 };
  } catch { audio = null; }
}

function updateAudio() {
  if (!audio) return;
  if (state.delivered !== audio.lastDelivered) {
    audio.lastDelivered = state.delivered;
    const { ac } = audio;
    [523, 659, 784].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.frequency.value = freq; osc.type = "triangle";
      gain.gain.setValueAtTime(0.14, ac.currentTime + i * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.13 + 0.5);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(ac.currentTime + i * 0.13);
      osc.stop(ac.currentTime + i * 0.13 + 0.55);
    });
  }
  if (state.time > audio.nextGull) {
    audio.nextGull = state.time + 7 + Math.random() * 9;
    const { ac } = audio;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1450, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(950, ac.currentTime + 0.34);
    gain.gain.setValueAtTime(0.035, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.4);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + 0.45);
  }
}

// Screenshot poses (?shot=1..4): the same game, parked at four honest
// moments of a real contract — taking the mail at Port Brine, under
// canvas on the Emberfall run, delivering at the forge, and the lit
// Grand Beacon at dusk. Used only to take the entry's screenshots.
function applyShotPose(shot) {
  if (shot === "1") {
    const mark = landmarkOf("brine");
    state.player.x = mark.x + 90; state.player.y = mark.y + 70;
    state.player.mode = "walk"; state.player.stride = 2.2;
    state.message = "Take the first parcel from the Harbor Office (E).";
    state.messageAt = 0; state.time = 3;
  } else if (shot === "2") {
    state.leg = 3; state.carrying = true; state.delivered = 3; state.coins = 215;
    state.owned.sail = true;
    state.player.mode = "sail";
    state.player.x = 1330; state.player.y = 1040;
    state.boat.x = 1330; state.boat.y = 1040;
    state.boat.heading = 1.15; state.boat.speed = 300;
    state.wind.angle = 0.2; state.dayPhase = 0.3; state.time = 240;
    state.message = "South to the smoking cone. Fragile — mind the whirlpool!";
    state.messageAt = 238;
  } else if (shot === "3") {
    state.leg = 3; state.carrying = true; state.delivered = 3; state.coins = 215;
    const mark = landmarkOf("ember");
    state.player.mode = "walk";
    state.player.x = mark.x - 120; state.player.y = mark.y + 95;
    state.player.stride = 1.4;
    const port = portOf("ember");
    state.boat.x = port.x; state.boat.y = port.y; state.boat.heading = 0.4;
    state.dayPhase = 0.42; state.time = 330;
    state.message = "Emberfall! Carry the glass panes up to the Forge of Ash.";
    state.messageAt = 328;
  } else if (shot === "4") {
    state.leg = 5; state.delivered = 6; state.coins = 540; state.pearlsFound = 7;
    state.won = true; state.owned.sail = true; state.owned.lantern = true;
    const isle = islandById("beacon");
    state.player.mode = "sail";
    state.player.x = isle.x - 330; state.player.y = isle.y + 190;
    state.boat.x = state.player.x; state.boat.y = state.player.y;
    state.boat.heading = -0.5; state.boat.speed = 120;
    state.dayPhase = 0.78; state.time = 612;
    state.message = "The Grand Beacon blazes over the Nine Tides!";
    state.messageAt = 610;
  }
}
const shot = new URLSearchParams(location.search).get("shot");
if (shot) applyShotPose(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    stepGame(state, readInput(), dt);
    updateAudio();
  } else {
    state.time += dt;   // water, windmill and smoke keep living in poses
  }
  drawWorld(ctx, state, { w: canvas.width, h: canvas.height, zoom: 1 });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
