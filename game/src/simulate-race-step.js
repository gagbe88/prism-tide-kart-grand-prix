// The race loop's fixed step: the countdown, the karts' physics, the bumps, the draft, the boxes,
// the coins, the items in flight, the paint ageing and the lap and position bookkeeping. Both the
// page and the capture staging run this same function, so a screenshot is a frame of the game.

import { placeKartsOnGrid, stepKart, resolveKartCollisions } from './karts-twelve-racers-grid.js';
import { createPaintField, updateSlipstream, agePaint } from './paint-drift-and-slipstream.js';
import { createItemBoxes, createCoins, updateBoxes, updateCoins, updateItems, useItem } from './items-twelve-pickups.js';
import { createRace, updateRace, computePositions, GO_SECONDS } from './race-laps-position-finish.js';

export const STEP = 1 / 60;
export const BASE_ZOOM = 0.92;

/** Start a race on a circuit: fresh grid, paint, boxes, coins and a fresh countdown. */
export function startRace(world, trackIndex, options = {}) {
  world.trackIndex = trackIndex;
  world.track = world.allTracks[trackIndex];
  world.paint = createPaintField(world.track);
  world.effects = [];
  world.bursts = [];
  world.sparks = [];
  world.hits = [];
  world.itemRequests = [];
  world.toasts = [];
  world.flash = 0;
  world.playerFinishAt = undefined;
  placeKartsOnGrid(world);
  createItemBoxes(world);
  createCoins(world);
  createRace(world);
  world.raceInCup = options.raceInCup || 1;
  world.race.raceInCup = world.raceInCup;
  world.race.cupPoints = world.cupPoints;
  world.mode = 'countdown';
  world.showGrid = true;
  world.camera.x = world.player.x;
  world.camera.y = world.player.y;
  world.camera.zoom = BASE_ZOOM;
  computePositions(world);
  return world.race;
}

/** One simulation step. Karts only move once the countdown says GO. */
export function stepWorld(world, dt) {
  world.t += dt;
  world.flash = Math.max(0, world.flash - dt);
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].t -= dt;
    if (world.toasts[i].t <= 0) world.toasts.splice(i, 1);
  }
  for (let i = world.bursts.length - 1; i >= 0; i -= 1) {
    world.bursts[i].life -= dt;
    if (world.bursts[i].life <= 0) world.bursts.splice(i, 1);
  }
  for (let i = world.sparks.length - 1; i >= 0; i -= 1) {
    world.sparks[i].life -= dt;
    if (world.sparks[i].life <= 0) world.sparks.splice(i, 1);
  }

  if (world.mode === 'title') {
    idleGrid(world, dt);
    return;
  }
  const race = world.race;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.state = 'race';
      race.goTimer = GO_SECONDS;
      race.countdown = 0;
      world.showGrid = false;
      world.mode = 'race';
    }
    computePositions(world);
    followPlayer(world, dt);
    return;
  }
  for (let i = 0; i < world.karts.length; i += 1) {
    const kart = world.karts[i];
    kart.prevS = kart.s;
    stepKart(world, kart, dt);
  }
  resolveKartCollisions(world);
  updateSlipstream(world);
  updateBoxes(world, dt);
  updateCoins(world, dt);
  updateItems(world, dt);
  agePaint(world, dt);
  for (let i = 0; i < world.itemRequests.length; i += 1) {
    const kart = world.karts[world.itemRequests[i]];
    if (kart !== undefined && kart.item !== null) useItem(world, kart);
  }
  world.itemRequests.length = 0;
  world.input.item = false;
  updateRace(world, dt);
  if (race.state === 'results') world.mode = 'results';
  followPlayer(world, dt);
}

/** On the title screen the karts sit on the grid, wheels turned, waiting. */
function idleGrid(world, dt) {
  world.camera.zoom = BASE_ZOOM;
  world.camera.x += (world.player.x - world.camera.x) * Math.min(1, dt * 3);
  world.camera.y += (world.player.y - world.camera.y) * Math.min(1, dt * 3);
  for (let i = 0; i < world.karts.length; i += 1) {
    world.karts[i].sparks = Math.max(0, world.karts[i].sparks - dt);
  }
}

/** The camera trails the player, looking a little way down the road. */
export function followPlayer(world, dt) {
  const player = world.player;
  const look = 46;
  const targetX = player.x + Math.cos(player.angle) * look;
  const targetY = player.y + Math.sin(player.angle) * look;
  const blend = Math.min(1, dt * 4.5);
  world.camera.x += (targetX - world.camera.x) * blend;
  world.camera.y += (targetY - world.camera.y) * blend;
  world.camera.zoom += (BASE_ZOOM - world.camera.zoom) * Math.min(1, dt * 3);
}
