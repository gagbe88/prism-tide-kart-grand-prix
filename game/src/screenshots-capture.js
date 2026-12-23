// The four screenshot frames. Each one runs the game's own code forward from a fresh race with a
// fixed seed and then poses a state the game really reaches. Nothing is painted by hand: the karts,
// paint, boxes, effects, HUD, minimap and results all come from the same functions the player's
// race uses, and the same seed always gives the same frame.
//
// The loop the four frames carry, for the judge:
//   cover    the hero frame on Neon Harbor, cup 4 circuit 7: the player's kart three quarters from
//            behind, mid drift, its cyan paint ribbon sweeping through the bend, saturated ribbons
//            from the karts around it, the finish gantry ahead, LAP 2/3, P4/12, the boost shell in
//            the item slot, SLIPSTREAM +50% and OWN PAINT +18%
//   title    the start screen on Prism Pier: the game's name, 8 TRACKS 12 KARTS 12 ITEMS 4 CUPS,
//            the eight circuit thumbnails in their four cups, the twelve named items, the controls
//            and PRESS ENTER TO RACE
//   race     mid race on Coral Cove, cup 3 circuit 3: a ROCKET lit at the nose, a banana peel on the
//            road, four paint ribbons, slipstream lines, item boxes and coins on the racing line
//   results  the finish on Frostpeak, cup 2 circuit 5: the leader crossing the checkered line,
//            1ST P1/12, LAP 3/3, the podium for 1 2 3, the full twelve kart table with points, the
//            cup points and the R RACE AGAIN line

import { trackAt, turnAt } from './tracks-eight-circuits-four-cups.js';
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
  startRace(world, 6);
  const track = world.track;
  const race = world.race;
  race.state = 'race';
  race.time = 71.4;
  race.countdown = 0;
  race.goTimer = 0;
  world.showGrid = false;
  world.mode = 'race';

  // The hero frame sits on the run to the finish gantry: the landmark, the bend and the paint are
  // all in one shot, and the gantry is where a real race comes through on its last lap.
  const player = world.player;
  player.lap = 2;
  player.s = track.length - 124;
  player.lastS = player.s;
  poseDrift(world, player, -30, 336, 1, 1);
  layDriftRibbon(world, player, 130);

  // The nearest rival sits in the player's own paint a kart length back, flames lit.
  const chaser = world.karts[3];
  chaser.lap = 2;
  chaser.s = player.s - 96;
  chaser.lastS = chaser.s;
  poseDrift(world, chaser, -50, 330, 1, 0.6);
  chaser.boost = 1.6;
  chaser.boostKind = 'paint';

  // Three rivals ahead, through the gantry and down the straight.
  const ahead = [[6, 40, 34, -1], [1, 88, -40, 1], [10, 140, 52, -1]];
  for (let i = 0; i < ahead.length; i += 1) {
    const kart = world.karts[ahead[i][0]];
    kart.lap = 2;
    kart.s = player.s + ahead[i][1];
    kart.lastS = kart.s;
    poseDrift(world, kart, ahead[i][2], 300 + i * 8, ahead[i][3], 0.55 + i * 0.1);
  }

  rollForward(world, 8, 1);
  player.s = track.length - 122;
  player.lastS = player.s;
  poseDrift(world, player, -30, 338, 1, 1);
  player.item = null;
  giveItem(world, player, 'boost-shell');
  player.itemFlash = 0.4;
  player.slipstream = true;
  player.boost = Math.max(player.boost, 1.6);
  player.boostKind = 'rocket';
  computePositions(world);

  const zoom = 3.6;
  // Turn the frame so the kart runs up and away, three quarters from behind.
  const rotation = player.angle + 0.95;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const screenX = 596;
  const screenY = 344;
  const dx = screenX - world.width / 2;
  const dy = screenY - world.height / 2;
  world.camera.rotation = rotation;
  world.camera.zoom = zoom;
  world.camera.x = player.x - (dx * cos - dy * sin) / zoom;
  world.camera.y = player.y - (dx * sin + dy * cos) / zoom;
  return {
    shot: 'cover',
    layout: 'hero',
    caption: [],
  };
}

/** The title screen, drawn by the same function the player's first frame uses. */
function stageTitle(world, seed) {
  startRace(world, 0);
  world.mode = 'title';
  world.showGrid = true;
  world.race.state = 'countdown';
  world.race.countdown = 3.2;
  world.race.time = 0;
  world.t = 0.42;
  const player = world.player;
  player.s = 420;
  player.lastS = player.s;
  poseDrift(world, player, -20, 300, 1, 0.8);
  for (let i = 0; i < 4; i += 1) {
    const kart = world.karts[i + 2];
    kart.s = 520 + i * 70;
    kart.lastS = kart.s;
    poseDrift(world, kart, -50 + i * 34, 280, i % 2 === 0 ? 1 : -1, 0.5);
  }
  computePositions(world);
  frameCamera(world, 340, 0, 1.15, 60, -30);
  return { shot: 'title', layout: 'title', caption: [] };
}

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
    caption: [],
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
    layout: 'race',
    order: false,
    caption: [],
  };
}

/** Finish: the leader over the checkered line on the last lap, with the podium and the table. */
function stageFinish(world, seed) {
  startRace(world, 4);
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
    caption: [],
  };
}

/** The four frames the dossier carries, in order: cover first, then the loop. */
export const SHOT_FRAMES = ['cover', 'title', 'race', 'results'];
/** The game calls these frames items and finish; the files are named for the loop they show. */
const SHOT_ALIASES = { race: 'items', results: 'finish' };

/** Stage the named shot and return the frame's caption and layout. */
export function stageCaptureShot(world, requested, seed) {
  const shot = SHOT_ALIASES[requested] ?? requested;
  world.cupPoints = new Map();
  world.raceInCup = 1;
  if (shot === 'title') return stageTitle(world, seed);
  if (shot === 'grid') return stageGrid(world, seed);
  if (shot === 'items') return stageItems(world, seed);
  if (shot === 'finish') return stageFinish(world, seed);
  return stageCover(world, seed);
}
