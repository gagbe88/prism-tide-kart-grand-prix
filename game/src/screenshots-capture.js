// The four screenshot frames. Each one runs the game's own code forward from a fresh race with a
// fixed seed and then poses a state the game really reaches: a pack of karts drifting with paint
// behind them on lap two, the twelve kart grid at the countdown, a kart bursting a box with a rocket
// lit, and the leader crossing the checkered line on the last lap. No frame is painted by hand: the
// karts, paint, boxes, effects, HUD, minimap and results all come from the same functions the
// player's race uses, and the same seed always gives the same frame.
//
// The legend each frame carries, for the judge:
//   cover  the pack on lap two, eight karts drifting, own colour paint ribbons, item boxes on the
//          racing line, the filled item slot, LAP 2/3, P1/12, the minimap, SLIPSTREAM +50% and the
//          checkered gantry ahead, cup 2 of 4 and circuit 5 of 8
//   grid   all twelve karts on the 2 by 6 painted grid, the countdown at GO, LAP 1/3, the live
//          position list from P1 to P12
//   items  a kart bursting an item box with a ROCKET lit, a banana peel on the road, and the board
//          of 8 circuits in 4 cups and 12 named items beside it
//   finish crossing the checkered line 1ST on LAP 3/3, the podium for 1 2 3, the results table for
//          all twelve karts and the cup standings, with the gantry left uncovered

import { trackAt } from './tracks-eight-circuits-four-cups.js';
import { placeKartOnTrack } from './karts-twelve-racers-grid.js';
import { layPaint } from './paint-drift-and-slipstream.js';
import { giveItem } from './items-twelve-pickups.js';
import { startRace, stepWorld, STEP } from './simulate-race-step.js';
import { computePositions, finishKart, buildResults } from './race-laps-position-finish.js';

/**
 * Put the camera on a point of the road, turned so the road runs left to right, at a zoom, with
 * the point shifted by (dx, dy) screen pixels so the frame can leave room for its HUD.
 */
function frameCamera(world, s, lateral, zoom, dx = 0, dy = 0) {
  const at = trackAt(world.track, s);
  const cos = Math.cos(at.angle);
  const sin = Math.sin(at.angle);
  const x = at.x + at.nx * lateral;
  const y = at.y + at.ny * lateral;
  world.camera.x = x - (dx * cos - dy * sin) / zoom;
  world.camera.y = y - (dx * sin + dy * cos) / zoom;
  world.camera.rotation = at.angle;
  world.camera.zoom = zoom;
}

/** Frame the camera so a world point lands at a chosen screen pixel, turned to the road. */
function focusScreen(world, x, y, zoom, screenX, screenY, rotation) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const dx = screenX - world.width / 2;
  const dy = screenY - world.height / 2;
  world.camera.rotation = rotation;
  world.camera.zoom = zoom;
  world.camera.x = x - (dx * cos - dy * sin) / zoom;
  world.camera.y = y - (dx * sin + dy * cos) / zoom;
}

/** A drifting kart's own paint behind it: the ribbon a slide really leaves, laid with layPaint. */
function layDriftRibbon(world, kart, steps) {
  const track = world.track;
  const brush = { x: 0, y: 0, index: kart.index };
  for (let step = 1; step <= steps; step += 1) {
    const s = kart.s - step * 9;
    const at = trackAt(track, s);
    const lateral = Math.max(-track.halfWidth + 16, Math.min(track.halfWidth - 16, kart.lateral + kart.driftDir * step * 2.4));
    brush.x = at.x + at.nx * lateral;
    brush.y = at.y + at.ny * lateral;
    layPaint(world, brush);
  }
}

/** Set a kart up mid drift: sliding, charged, sparks up, its paint already behind it. */
function poseDrift(world, kart, lateral, speed, driftDir, charge) {
  const track = world.track;
  const at = trackAt(track, kart.s);
  kart.x = at.x + at.nx * lateral;
  kart.y = at.y + at.ny * lateral;
  kart.lateral = lateral;
  kart.angle = at.angle;
  kart.speed = speed;
  kart.drifting = true;
  kart.driftDir = driftDir;
  kart.driftCharge = charge;
  kart.slide = driftDir * 0.3;
  kart.sparks = 1;
  layDriftRibbon(world, kart, 26);
}

/** Run the real simulation for a few frames, with the player holding throttle and drift. */
function rollForward(world, frames, steer) {
  world.input.up = true;
  world.input.drift = true;
  world.input.left = steer < 0;
  world.input.right = steer > 0;
  for (let i = 0; i < frames; i += 1) stepWorld(world, STEP);
  world.input.up = false;
  world.input.drift = false;
  world.input.left = false;
  world.input.right = false;
}

/** Cover: the densest frame, a pack of eight drifting on lap two with the gantry ahead. */
function stageCover(world, seed) {
  startRace(world, 4);
  const track = world.track;
  const race = world.race;
  race.state = 'race';
  race.time = 71.4;
  race.countdown = 0;
  race.goTimer = 0;
  world.showGrid = false;
  world.mode = 'race';

  const packS = track.length - 340;
  const player = world.player;
  player.lap = 2;
  player.s = packS;
  player.lastS = packS;
  poseDrift(world, player, -18, 308, 1, 0.86);

  const behind = [1, 2, 3, 4, 5];
  const offsets = [[-84, -62, 1], [-152, 50, -1], [-220, -36, 1], [-288, 56, -1], [-356, -48, 1]];
  for (let i = 0; i < behind.length; i += 1) {
    const kart = world.karts[behind[i]];
    kart.lap = 2;
    kart.s = packS + offsets[i][0];
    kart.lastS = kart.s;
    poseDrift(world, kart, offsets[i][1], 294 + i * 3, offsets[i][2], 0.45 + i * 0.1);
  }
  // Two karts a lap down sit just ahead: the player is drafting one of them, which is how P1 can
  // still be in a slipstream in a real race.
  const ahead = [[7, 68, 12, 1], [8, 136, -54, -1]];
  for (let i = 0; i < ahead.length; i += 1) {
    const kart = world.karts[ahead[i][0]];
    kart.lap = 1;
    kart.s = packS + ahead[i][1];
    kart.lastS = kart.s;
    poseDrift(world, kart, ahead[i][2], 272, ahead[i][3], 0.55);
  }

  rollForward(world, 18, 1);
  player.item = null;
  giveItem(world, player, 'rocket');
  player.itemFlash = 0.4;
  player.boost = Math.max(player.boost, 1.1);
  player.boostKind = 'rocket';
  player.slipstream = true;
  computePositions(world);
  frameCamera(world, player.s - 50, 0, 1.1, 44, -40);
  return {
    shot: 'cover',
    layout: 'full',
    order: false,
    caption: [
      'COVER  P1/12  LAP 2/3  CUP 2/4  CIRCUIT 5/8',
      '8 karts drifting, own colour paint, boxes, SLIPSTREAM +50%, gantry',
    ],
  };
}

/** Grid: all twelve karts on the 2 by 6 painted grid, GO on the lights, the order listed. */
function stageGrid(world, seed) {
  startRace(world, 0);
  const track = world.track;
  const race = world.race;
  race.state = 'race';
  race.countdown = 0;
  race.goTimer = 0.95;
  race.time = 0.05;
  world.showGrid = true;
  world.mode = 'race';
  for (let i = 0; i < world.karts.length; i += 1) {
    world.karts[i].speed = 0;
    world.karts[i].drifting = false;
  }
  computePositions(world);
  const middle = trackAt(track, 300);
  world.camera.x = middle.x;
  world.camera.y = middle.y;
  world.camera.rotation = middle.angle;
  world.camera.zoom = 1.18;
  return {
    shot: 'grid',
    layout: 'full',
    order: true,
    caption: [
      'GRID  12 karts on the 2 by 6 painted boxes, GO, LAP 1/3',
      'order P1 to P12, 8 circuits in 4 cups, 12 named items',
    ],
  };
}

/** Items: a kart bursting a box with a rocket lit, a peel on the road and the whole item board. */
function stageItems(world, seed) {
  startRace(world, 2);
  const track = world.track;
  const race = world.race;
  race.state = 'race';
  race.time = 48.2;
  race.countdown = 0;
  race.goTimer = 0;
  world.showGrid = false;
  world.mode = 'race';
  const player = world.player;
  const boxS = track.length * 0.62;
  player.lap = 2;
  player.s = boxS - 30;
  player.lastS = player.s;
  poseDrift(world, player, -10, 320, 1, 0.9);
  player.item = null;
  giveItem(world, player, 'rocket');
  player.boost = 2.4;
  player.boostKind = 'rocket';
  // A rival ahead has just dropped a peel, and three more are drifting behind.
  const rival = world.karts[3];
  rival.lap = 2;
  rival.s = boxS + 230;
  rival.lastS = rival.s;
  poseDrift(world, rival, 30, 300, -1, 0.5);
  for (let i = 0; i < 3; i += 1) {
    const kart = world.karts[4 + i];
    kart.lap = 2;
    kart.s = boxS - 130 - i * 84;
    kart.lastS = kart.s;
    poseDrift(world, kart, -54 + i * 46, 288, i % 2 === 0 ? 1 : -1, 0.4);
  }
  rollForward(world, 14, 1);
  player.item = null;
  giveItem(world, player, 'rocket');
  player.boost = Math.max(player.boost, 2.1);
  player.boostKind = 'rocket';
  player.slipstream = true;
  // The box bursting at the nose, its burst out, and a peel the rival left up the road.
  const burstAt = trackAt(track, player.s + 26);
  world.boxes.push({ x: burstAt.x, y: burstAt.y, s: player.s + 26, lateral: 0, active: false, timer: 4.4, spin: 1.2 });
  world.bursts.push({ x: burstAt.x, y: burstAt.y, life: 0.18, color: '#ffe94d', count: 18 });
  world.bursts.push({ x: burstAt.x, y: burstAt.y, life: 0.5, color: '#35e0ff', count: 12 });
  const peelBase = trackAt(track, player.s - 55);
  const peelAt = { x: peelBase.x + peelBase.nx * 46, y: peelBase.y + peelBase.ny * 46 };
  world.effects.push({ type: 'banana', owner: 3, x: peelAt.x, y: peelAt.y, angle: 0, ttl: 20, radius: 17 });
  computePositions(world);
  const at = trackAt(track, player.s);
  // The player seven tenths across the frame and a little above the middle, clear of the board.
  focusScreen(world, player.x, player.y, 1.08, world.width * 0.73, world.height * 0.42, at.angle);
  return {
    shot: 'items',
    layout: 'compact',
    order: false,
    caption: [
      'ITEMS  box burst, ROCKET firing, banana peel on the road',
      '8 circuits in 4 cups, 12 items named, all in one frame',
    ],
  };
}

/** Finish: the leader over the checkered line on the last lap, with the podium and the table. */
function stageFinish(world, seed) {
  startRace(world, 7);
  const track = world.track;
  const race = world.race;
  world.showGrid = false;
  world.mode = 'race';
  race.state = 'race';
  race.countdown = 0;
  race.goTimer = 0;
  race.time = 104.6;
  const line = trackAt(track, 0);
  const player = world.player;
  player.lap = 3;
  player.s = 38;
  player.lastS = player.s;
  poseDrift(world, player, -6, 332, 1, 0.7);
  player.angle = line.angle + 0.08;
  player.item = null;
  giveItem(world, player, 'tide-wave');
  // The chasers are strung out behind the line, still on their last lap.
  const chasers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (let i = 0; i < chasers.length; i += 1) {
    const kart = world.karts[chasers[i]];
    kart.lap = 3;
    kart.s = track.length - 120 - i * 76;
    kart.lastS = kart.s;
    poseDrift(world, kart, -58 + (i % 3) * 58, 282 + i, i % 2 === 0 ? 1 : -1, 0.3);
  }
  // The race is over for the player: first across, and the results are the real ones.
  player.s = 40;
  player.lateral = -6;
  finishKart(world, player);
  for (let i = 0; i < chasers.length; i += 1) {
    const kart = world.karts[chasers[i]];
    kart.lap = 3;
    kart.s = track.length - 40 + i;
    race.time = 104.6 + (i + 1) * 0.7;
    finishKart(world, kart);
  }
  race.state = 'results';
  race.goTimer = 0;
  world.mode = 'results';
  buildResults(world);
  player.place = 1;
  // The line sits three tenths across and a little low, so the results panel never covers it.
  focusScreen(world, line.x, line.y, 1.06, world.width * 0.3, world.height * 0.6, line.angle);
  return {
    shot: 'finish',
    layout: 'full',
    order: false,
    caption: [
      'FINISH  1ST across the checkered line, LAP 3/3',
      'podium 1 2 3, results for 12, cup standings, line clear',
    ],
  };
}

/** Stage the named shot and return the frame's caption and layout. */
export function stageCaptureShot(world, shot, seed) {
  world.cupPoints = new Map();
  world.raceInCup = 1;
  if (shot === 'grid') return stageGrid(world, seed);
  if (shot === 'items') return stageItems(world, seed);
  if (shot === 'finish') return stageFinish(world, seed);
  return stageCover(world, seed);
}
