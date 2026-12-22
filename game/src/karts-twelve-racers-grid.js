// Twelve racers, each with its own name, number and paint, and the arcade handling they share:
// throttle, brake, steering, drift, boost, spin, the track edge, the pack's bumps, and the rival
// drivers' own racing line. The player's kart is racer 0 (number 7, PRISM DASH); the other eleven
// drive themselves. Slipstream and paint live in paint-drift-and-slipstream.js, which this file
// reads every step, so the +50% draft and the paint boost are the same numbers here as in the HUD.

import { gridSlot, nearestPoint, trackAt, turnAt } from './tracks-eight-circuits-four-cups.js';
import { layPaint, paintEffectAt, updateSlipstream } from './paint-drift-and-slipstream.js';

export const KARTS = [
  { name: 'PRISM DASH', short: 'PRISM', number: 7, color: '#35e0ff', accent: '#0b4d6b' },
  { name: 'CORAL COMET', short: 'COMET', number: 3, color: '#ff5f7a', accent: '#7a1030' },
  { name: 'LANTERN WISP', short: 'WISP', number: 12, color: '#ffc63a', accent: '#7a4a00' },
  { name: 'EMBER NIBBLER', short: 'NIBBL', number: 5, color: '#ff7a2f', accent: '#6b2400' },
  { name: 'FROST FLICK', short: 'FLICK', number: 9, color: '#b9e7ff', accent: '#2b6c8f' },
  { name: 'JUNGLE JINX', short: 'JINX', number: 2, color: '#5ce06a', accent: '#14521f' },
  { name: 'NEON NUDGE', short: 'NUDGE', number: 11, color: '#c56bff', accent: '#3d1170' },
  { name: 'MESA MIRAGE', short: 'MIRAG', number: 4, color: '#ffb36b', accent: '#6b3a10' },
  { name: 'PEARL PROWLER', short: 'PROWL', number: 8, color: '#f2f0e6', accent: '#5a5a52' },
  { name: 'KELPIE KID', short: 'KELPI', number: 6, color: '#2fa3ff', accent: '#0b3a66' },
  { name: 'SUNSPOT', short: 'SUNSP', number: 10, color: '#ffe94d', accent: '#6b5a00' },
  { name: 'BRINE BARON', short: 'BARON', number: 1, color: '#8ef0c8', accent: '#0f5a44' },
];

export const PLAYER_INDEX = 0;
export const BASE_MAX_SPEED = 330;
export const BOOST_MULTIPLIER = 1.45;
export const PAINT_OWN_MULTIPLIER = 1.18;
export const PAINT_RIVAL_MULTIPLIER = 0.72;
export const SLIPSTREAM_MULTIPLIER = 1.5;
export const OFF_TRACK_MULTIPLIER = 0.55;
export const LAPS_PER_RACE = 3;

/** A fresh kart sitting on its grid box, its timers clear. */
function makeKart(index, slot) {
  const spec = KARTS[index];
  return {
    index,
    name: spec.name,
    short: spec.short,
    number: spec.number,
    color: spec.color,
    accent: spec.accent,
    isPlayer: index === PLAYER_INDEX,
    slot,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    slide: 0,
    s: 0,
    lateral: 0,
    lap: 1,
    progress: 0,
    lastS: 0,
    drifting: false,
    driftCharge: 0,
    driftDir: 1,
    paintTimer: 0,
    paintCells: 0,
    boost: 0,
    boostKind: 'none',
    spin: 0,
    spinAngle: 0,
    air: 0,
    trapped: 0,
    shrink: 0,
    ink: 0,
    shield: 0,
    ghost: 0,
    coinMagnet: 0,
    slipstream: false,
    paintEffect: 'none',
    offTrack: false,
    item: null,
    itemFlash: 0,
    itemUses: 0,
    boxesHit: 0,
    finished: false,
    finishTime: 0,
    place: 0,
    sparks: 0,
    ai: {
      skill: 0.9 + (index % 5) * 0.025,
      lineOffset: ((index % 3) - 1) * 18,
      wobble: index * 1.7,
      itemTimer: 1.2 + (index % 4) * 0.4,
      driftHold: 0,
      mistake: 0,
    },
  };
}

/** The twelve karts on the grid: racer 0 starts from the back of the 2 by 6 grid. */
export function placeKartsOnGrid(world) {
  const track = world.track;
  const karts = [];
  for (let index = 0; index < KARTS.length; index += 1) {
    const slot = index === PLAYER_INDEX ? KARTS.length - 1 : index - 1;
    const kart = makeKart(index, slot);
    placeKartAtSlot(kart, track, slot);
    karts.push(kart);
  }
  world.karts = karts;
  world.player = karts[PLAYER_INDEX];
  return karts;
}

/** Put a kart on a grid box: position, facing, distance along the loop and lap one. */
export function placeKartAtSlot(kart, track, slot) {
  const box = gridSlot(track, slot);
  kart.slot = slot;
  kart.x = box.x;
  kart.y = box.y;
  kart.angle = box.angle;
  kart.s = box.s;
  kart.lastS = box.s;
  kart.lateral = box.lateral;
  kart.lap = 1;
  kart.progress = box.s;
  kart.speed = 0;
  kart.finished = false;
  kart.place = 0;
}

/** Put a kart on the loop at a distance, at a lateral offset, with a speed, for staging a frame. */
export function placeKartOnTrack(kart, track, s, lateral, speed) {
  const at = trackAt(track, s);
  kart.x = at.x + at.nx * lateral;
  kart.y = at.y + at.ny * lateral;
  kart.angle = at.angle;
  kart.s = at.s;
  kart.lastS = at.s;
  kart.lateral = lateral;
  kart.speed = speed;
}

/** Every multiplier on a kart's top speed this step, as numbers a HUD can name. */
export function speedMultipliers(world, kart) {
  let top = 1;
  const reasons = [];
  if (kart.slipstream) {
    top *= SLIPSTREAM_MULTIPLIER;
    reasons.push('slipstream');
  }
  if (kart.boost > 0) {
    top *= BOOST_MULTIPLIER;
    reasons.push('boost');
  }
  if (kart.paintEffect === 'own') {
    top *= PAINT_OWN_MULTIPLIER;
    reasons.push('own paint');
  } else if (kart.paintEffect === 'rival') {
    top *= PAINT_RIVAL_MULTIPLIER;
    reasons.push('rival paint');
  }
  if (kart.offTrack) {
    top *= OFF_TRACK_MULTIPLIER;
    reasons.push('off track');
  }
  if (kart.trapped > 0) {
    top *= 0.2;
    reasons.push('bubble');
  }
  if (kart.shrink > 0) {
    top *= 0.7;
    reasons.push('lightning');
  }
  if (kart.spin > 0) {
    top *= 0.3;
    reasons.push('spun');
  }
  if (kart.air > 0) top *= 1.05;
  return { top, reasons };
}

/** The player's controls this step: arrows or WASD to drive, left mouse or shift to drift, right mouse or space for the item. */
export function playerControls(world, kart) {
  const input = world.input;
  const forward = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  return {
    throttle: forward,
    steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
    drift: input.drift,
    item: input.item,
  };
}

/** A rival's controls: aim at a point down its own racing line and brake for the corner it can see. */
export function rivalControls(world, kart) {
  const track = world.track;
  const look = 105 + kart.speed * 0.42;
  const aheadS = kart.s + look;
  const turn = turnAt(track, kart.s + look * 0.55);
  const inside = -Math.sign(turn) * Math.min(26, Math.abs(turn) * 62);
  const wander = Math.sin(world.t * 0.7 + kart.ai.wobble) * 14;
  const offset = kart.ai.lineOffset + inside + wander;
  const target = trackAt(track, aheadS);
  const tx = target.x + target.nx * offset;
  const ty = target.y + target.ny * offset;
  let diff = Math.atan2(ty - kart.y, tx - kart.x) - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (kart.ai.mistake > 0) diff += Math.sign(diff || 1) * 0.5;
  const sharp = Math.min(1, Math.abs(turn) * 2.1);
  const wanted = (1 - sharp * 0.42) * kart.ai.skill;
  let throttle = kart.speed < BASE_MAX_SPEED * wanted ? 1 : -0.25;
  if (kart.spin > 0) throttle = 0.2;
  const drift = Math.abs(turn) > 0.12 && kart.speed > 180;
  const item = kart.item !== null && kart.ai.itemTimer <= 0;
  return {
    throttle,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift,
    item,
  };
}

/** One fixed step of a kart: controls, speed, heading, drift, paint, the track edge and its timers. */
export function stepKart(world, kart, dt) {
  const track = world.track;
  const controls = kart.finished
    ? { throttle: 0, steer: 0, drift: false, item: false }
    : kart.isPlayer
      ? playerControls(world, kart)
      : rivalControls(world, kart);

  kart.timers = kart.timers || {};
  kart.boost = Math.max(0, kart.boost - dt);
  kart.spin = Math.max(0, kart.spin - dt);
  kart.air = Math.max(0, kart.air - dt);
  kart.trapped = Math.max(0, kart.trapped - dt);
  kart.shrink = Math.max(0, kart.shrink - dt);
  kart.ink = Math.max(0, kart.ink - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.ghost = Math.max(0, kart.ghost - dt);
  kart.coinMagnet = Math.max(0, kart.coinMagnet - dt);
  kart.itemFlash = Math.max(0, kart.itemFlash - dt);
  kart.ai.itemTimer = Math.max(0, kart.ai.itemTimer - dt);
  kart.ai.mistake = Math.max(0, kart.ai.mistake - dt);

  // Paint under the kart, read before it moves: its own colour lifts it, a rival's holds it back.
  const paint = paintEffectAt(world, kart);
  kart.paintEffect = kart.ghost > 0 || kart.air > 0 ? 'none' : paint;
  kart.offTrack = Math.abs(kart.lateral) > track.halfWidth;

  const multipliers = speedMultipliers(world, kart);
  const topSpeed = BASE_MAX_SPEED * multipliers.top;
  const accel = 300 * (kart.paintEffect === 'own' ? 1.25 : 1);
  if (controls.throttle > 0) {
    kart.speed += accel * dt * controls.throttle;
  } else if (controls.throttle < 0) {
    kart.speed -= 520 * dt * -controls.throttle;
  } else {
    kart.speed -= 130 * dt;
  }
  if (kart.speed > topSpeed) kart.speed += (topSpeed - kart.speed) * Math.min(1, dt * 6);
  kart.speed = Math.max(kart.speed, 0);

  // Steering: sharper while drifting, and only as sharp as the speed allows.
  const grip = Math.min(1, kart.speed / 130);
  const driftSteer = kart.drifting ? 1.55 : 1;
  kart.steer += (controls.steer - kart.steer) * Math.min(1, dt * 12);
  kart.angle += kart.steer * 2.9 * grip * driftSteer * dt;

  // Drift: hold it to slide and paint; let go with charge for a mini turbo.
  const wantsDrift = controls.drift && kart.speed > 90 && kart.air <= 0 && kart.trapped <= 0;
  if (wantsDrift) {
    if (!kart.drifting) {
      kart.drifting = true;
      kart.driftDir = kart.steer === 0 ? kart.driftDir : Math.sign(kart.steer);
      kart.driftCharge = 0;
    }
    kart.driftCharge = Math.min(1, kart.driftCharge + dt * (0.5 + 0.55 * Math.abs(kart.steer)));
    kart.slide += (kart.driftDir * 0.3 - kart.slide) * Math.min(1, dt * 7);
    kart.paintTimer -= dt;
    if (kart.paintTimer <= 0 && kart.speed > 110) {
      kart.paintTimer = 0.024;
      if (layPaint(world, kart)) kart.paintCells += 1;
    }
    kart.sparks = Math.min(1, kart.sparks + dt * 5);
  } else {
    if (kart.drifting && kart.driftCharge > 0.3) {
      kart.boost = Math.max(kart.boost, 0.3 + kart.driftCharge * 0.8);
      kart.boostKind = 'drift';
    }
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.sparks = Math.max(0, kart.sparks - dt * 3);
    kart.slide += (0 - kart.slide) * Math.min(1, dt * 5);
  }

  // Move along the heading plus the drift slide, then read the loop under the new position.
  const travel = kart.speed * dt;
  const moveAngle = kart.angle + kart.slide;
  kart.x += Math.cos(moveAngle) * travel;
  kart.y += Math.sin(moveAngle) * travel;
  const near = nearestPoint(track, kart.x, kart.y, kart.lastS);
  kart.lastS = near.s;
  kart.lateral = near.lateral;
  const limit = track.halfWidth + 58;
  if (Math.abs(near.lateral) > limit) {
    const push = Math.abs(near.lateral) - limit;
    const at = trackAt(track, near.s);
    const side = Math.sign(near.lateral);
    kart.x -= at.nx * side * push;
    kart.y -= at.ny * side * push;
    kart.lateral = side * limit;
    kart.speed *= 0.94;
    if (Math.abs(kart.steer) > 0.2) world.sparks.push({ x: kart.x, y: kart.y, life: 0.25, color: '#ffe9a8' });
  }
  kart.s = near.s;
  if (kart.spin > 0) kart.spinAngle += dt * (Math.PI * 2) / 0.9;

  if (controls.item && kart.item !== null) world.itemRequests.push(kart.index);
}

/** Bumps between karts: push apart, trade a little speed, and let a star shield spin what it touches. */
export function resolveKartCollisions(world) {
  const karts = world.karts;
  for (let a = 0; a < karts.length; a += 1) {
    for (let b = a + 1; b < karts.length; b += 1) {
      const one = karts[a];
      const two = karts[b];
      if (one.ghost > 0 || two.ghost > 0) continue;
      const dx = two.x - one.x;
      const dy = two.y - one.y;
      const dist = Math.hypot(dx, dy);
      const reach = 38;
      if (dist > reach || dist < 0.001) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (reach - dist) * 0.5;
      one.x -= nx * push;
      one.y -= ny * push;
      two.x += nx * push;
      two.y += ny * push;
      const slower = Math.min(one.speed, two.speed);
      one.speed = Math.max(one.speed * 0.94, slower * 0.9);
      two.speed = Math.max(two.speed * 0.94, slower * 0.9);
      if (one.shield > 0 && two.spin <= 0) spinKart(world, two, 'star shield');
      if (two.shield > 0 && one.spin <= 0) spinKart(world, one, 'star shield');
      world.sparks.push({ x: (one.x + two.x) / 2, y: (one.y + two.y) / 2, life: 0.3, color: '#fff2b0' });
    }
  }
}

/** Spin a kart exactly once: a fixed duration, one full turn, most of its speed gone. */
export function spinKart(world, kart, cause) {
  if (kart.shield > 0 || kart.ghost > 0 || kart.air > 0 || kart.spin > 0) return false;
  kart.spin = 0.9;
  kart.spinAngle = 0;
  kart.speed *= 0.4;
  kart.hitBy = cause;
  kart.hitFlash = 0.6;
  world.hits.push({ kart: kart.index, cause, t: world.t });
  return true;
}

/** A short boost, named for the HUD (drift, rocket, spring, coin, paint). */
export function giveBoost(world, kart, seconds, kind) {
  kart.boost = Math.max(kart.boost, seconds);
  kart.boostKind = kind;
  world.boostFlashes.push({ kart: kart.index, kind, t: world.t });
}

/** True when the kart is inside its slipstream window behind `other` (nose to tail, lined up). */
export function isDrafting(kart, other) {
  if (other === kart || other.ghost > 0) return false;
  const dx = other.x - kart.x;
  const dy = other.y - kart.y;
  const along = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
  const side = Math.abs(-dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle));
  return along > 26 && along < 235 && side < 46 && kart.speed > 110;
}

export { updateSlipstream };
