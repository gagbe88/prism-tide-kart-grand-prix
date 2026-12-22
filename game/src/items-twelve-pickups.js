// Twelve named pickups, the glowing prism boxes that hand them out, and the coins on the racing
// line. Each item is real: BOOST SHELL, BANANA PEEL, STAR SHIELD, MAGNET, INK CLOUD, SPRING JUMP,
// ROCKET, BUBBLE TRAP, LIGHTNING, COIN MAGNET, GHOST and TIDE WAVE all change the race when used.
// A kart near the back draws the stronger items, so the pack can come back; a kart in front draws
// what holds a lead. drawItemIcon is the one drawing routine for every item, in the HUD, the
// select panel and the boxes themselves.

import { trackAt } from './tracks-eight-circuits-four-cups.js';
import { giveBoost, spinKart } from './karts-twelve-racers-grid.js';

export const ITEMS = [
  { key: 'boost-shell', name: 'BOOST SHELL', color: '#ff8a3d', use: 'fires a shell forward and gives you a shove' },
  { key: 'banana-peel', name: 'BANANA PEEL', color: '#ffe94d', use: 'drops a peel that spins whoever hits it' },
  { key: 'star-shield', name: 'STAR SHIELD', color: '#ffd166', use: 'six seconds untouchable, spinning what you touch' },
  { key: 'magnet', name: 'MAGNET', color: '#ff5f7a', use: 'drags the kart ahead of you back for three seconds' },
  { key: 'ink-cloud', name: 'INK CLOUD', color: '#a06bff', use: 'drops an ink cloud that blinds and slows' },
  { key: 'spring-jump', name: 'SPRING JUMP', color: '#5ce06a', use: 'hops over paint and peels, boosting on landing' },
  { key: 'rocket', name: 'ROCKET', color: '#ff4fd8', use: 'two and a half seconds of rocket thrust' },
  { key: 'bubble-trap', name: 'BUBBLE TRAP', color: '#35e0ff', use: 'leaves a bubble that traps a kart that enters it' },
  { key: 'lightning', name: 'LIGHTNING', color: '#ffe94d', use: 'shrinks and slows every rival for three seconds' },
  { key: 'coin-magnet', name: 'COIN MAGNET', color: '#ffc63a', use: 'sweeps up every coin near you for eight seconds' },
  { key: 'ghost', name: 'GHOST', color: '#b9e7ff', use: 'five seconds through karts and through paint' },
  { key: 'tide-wave', name: 'TIDE WAVE', color: '#2fa3ff', use: 'sends a wave down the track that shoves and slows' },
];

export const ITEM_BY_KEY = new Map(ITEMS.map((item) => [item.key, item]));

// How likely each item is for the leader and for the last kart: [front, back]. Comebacks come
// from the back column, lead protection from the front one.
const DRAW_WEIGHTS = {
  'boost-shell': [0.13, 0.09],
  'banana-peel': [0.2, 0.04],
  'star-shield': [0.06, 0.12],
  magnet: [0.1, 0.08],
  'ink-cloud': [0.16, 0.05],
  'spring-jump': [0.1, 0.1],
  rocket: [0.04, 0.16],
  'bubble-trap': [0.08, 0.1],
  lightning: [0.02, 0.12],
  'coin-magnet': [0.12, 0.07],
  ghost: [0.04, 0.1],
  'tide-wave': [0.02, 0.14],
};

export const COINS_PER_TRACK = 36;

/** Six rows of two glowing boxes across the racing line, twelve in all, one row just before the
 * finish so a pack can always be seen bursting them on the run to the line. */
export const BOX_ROWS = [0.06, 0.22, 0.38, 0.54, 0.7, 0.96];

export function createItemBoxes(world) {
  const track = world.track;
  const boxes = [];
  for (let row = 0; row < BOX_ROWS.length; row += 1) {
    const s = BOX_ROWS[row] * track.length;
    const at = trackAt(track, s);
    for (let column = 0; column < 2; column += 1) {
      const lateral = column === 0 ? -46 : 46;
      boxes.push({
        x: at.x + at.nx * lateral,
        y: at.y + at.ny * lateral,
        s,
        lateral,
        active: true,
        timer: 0,
        spin: row * 0.73 + column,
      });
    }
  }
  world.boxes = boxes;
  return boxes;
}

/** Coins down the racing line: small boosts that reward holding a clean line. */
export function createCoins(world) {
  const track = world.track;
  const coins = [];
  for (let i = 0; i < COINS_PER_TRACK; i += 1) {
    const s = ((i + 0.35) / COINS_PER_TRACK) * track.length;
    const lateral = Math.sin(i * 2.3) * 58;
    const at = trackAt(track, s);
    coins.push({ x: at.x + at.nx * lateral, y: at.y + at.ny * lateral, s, taken: false, timer: 0, spin: i });
  }
  world.coins = coins;
  return coins;
}

/** How far back in the field a kart is, from 0 (leader) to 1 (last). */
export function fieldPosition(world, kart) {
  const order = world.race.order;
  if (order.length < 2) return 0;
  const place = order.indexOf(kart);
  if (place < 0) return 0.5;
  return place / (order.length - 1);
}

/** Draw an item for a kart: stronger items for the back of the field. */
export function rollItem(world, kart) {
  const back = fieldPosition(world, kart);
  const weights = ITEMS.map((item) => {
    const pair = DRAW_WEIGHTS[item.key];
    return pair[0] + (pair[1] - pair[0]) * back;
  });
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) total += weights[i];
  let roll = world.rng() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return ITEMS[i].key;
  }
  return ITEMS[ITEMS.length - 1].key;
}

/** Hand a kart an item and flash its slot. */
export function giveItem(world, kart, key) {
  kart.item = key === undefined ? rollItem(world, kart) : key;
  kart.itemFlash = 0.6;
}

/** Boxes spin, respawn and burst when a kart reaches them. */
export function updateBoxes(world, dt) {
  const boxes = world.boxes;
  for (let i = 0; i < boxes.length; i += 1) {
    const box = boxes[i];
    box.spin += dt * 1.7;
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
      continue;
    }
    for (let k = 0; k < world.karts.length; k += 1) {
      const kart = world.karts[k];
      if (kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy > 34 * 34) continue;
      giveItem(world, kart);
      kart.boxesHit += 1;
      box.active = false;
      box.timer = 4.5;
      world.bursts.push({ x: box.x, y: box.y, life: 0.6, color: '#ffe94d', count: 14 });
      world.lastPickup = { kart: kart.index, key: kart.item, t: world.t };
      break;
    }
  }
}

/** Use whatever a kart is holding, if it holds anything. */
export function useItem(world, kart) {
  const key = kart.item;
  if (key === null) return false;
  kart.item = null;
  kart.itemUses += 1;
  kart.itemFlash = 0.5;
  world.lastUse = { kart: kart.index, key, t: world.t };
  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);
  switch (key) {
    case 'boost-shell':
      world.effects.push({ type: 'shell', owner: kart.index, x: kart.x + forwardX * 40, y: kart.y + forwardY * 40, angle: kart.angle, speed: 660, ttl: 2.6, radius: 20 });
      giveBoost(world, kart, 0.55, 'shell');
      break;
    case 'banana-peel':
      world.effects.push({ type: 'banana', owner: kart.index, x: kart.x - forwardX * 46, y: kart.y - forwardY * 46, angle: kart.angle, ttl: 26, radius: 17 });
      break;
    case 'star-shield':
      kart.shield = 6;
      break;
    case 'magnet':
      world.effects.push({ type: 'magnet', owner: kart.index, ttl: 3.2 });
      break;
    case 'ink-cloud':
      world.effects.push({ type: 'ink', owner: kart.index, x: kart.x - forwardX * 70, y: kart.y - forwardY * 70, angle: kart.angle, ttl: 11, radius: 82 });
      break;
    case 'spring-jump':
      kart.air = 0.8;
      kart.springPending = true;
      break;
    case 'rocket':
      giveBoost(world, kart, 2.6, 'rocket');
      break;
    case 'bubble-trap':
      world.effects.push({ type: 'bubble', owner: kart.index, x: kart.x + forwardX * 280, y: kart.y + forwardY * 280, angle: kart.angle, ttl: 14, radius: 54 });
      break;
    case 'lightning':
      for (let i = 0; i < world.karts.length; i += 1) {
        const rival = world.karts[i];
        if (rival === kart || rival.finished) continue;
        rival.shrink = 2.8;
        rival.speed *= 0.88;
      }
      world.flash = 0.35;
      break;
    case 'coin-magnet':
      kart.coinMagnet = 8;
      break;
    case 'ghost':
      kart.ghost = 5;
      break;
    case 'tide-wave':
      world.effects.push({ type: 'tide', owner: kart.index, x: kart.x + forwardX * 60, y: kart.y + forwardY * 60, angle: kart.angle, ttl: 2.6, radius: 30, hit: [] });
      break;
    default:
      break;
  }
  return true;
}

/** Move and expire every item's effect, and let each one touch the karts it reaches. */
export function updateItems(world, dt) {
  const effects = world.effects;
  for (let i = effects.length - 1; i >= 0; i -= 1) {
    const effect = effects[i];
    effect.ttl -= dt;
    const owner = world.karts[effect.owner];
    if (effect.type === 'shell') {
      effect.x += Math.cos(effect.angle) * effect.speed * dt;
      effect.y += Math.sin(effect.angle) * effect.speed * dt;
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished) continue;
        if ((kart.x - effect.x) ** 2 + (kart.y - effect.y) ** 2 > 26 * 26) continue;
        spinKart(world, kart, 'boost shell');
        world.bursts.push({ x: effect.x, y: effect.y, life: 0.5, color: '#ff8a3d', count: 10 });
        effect.ttl = 0;
        break;
      }
    } else if (effect.type === 'banana') {
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished || kart.air > 0) continue;
        if ((kart.x - effect.x) ** 2 + (kart.y - effect.y) ** 2 > 24 * 24) continue;
        spinKart(world, kart, 'banana peel');
        effect.ttl = 0;
        break;
      }
    } else if (effect.type === 'ink') {
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished || kart.ghost > 0) continue;
        if ((kart.x - effect.x) ** 2 + (kart.y - effect.y) ** 2 > effect.radius * effect.radius) continue;
        kart.ink = Math.max(kart.ink, 1.6);
        kart.speed *= 0.94;
      }
    } else if (effect.type === 'bubble') {
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished || kart.trapped > 0 || kart.shield > 0) continue;
        if ((kart.x - effect.x) ** 2 + (kart.y - effect.y) ** 2 > effect.radius * effect.radius) continue;
        kart.trapped = 1.8;
        effect.ttl = 0;
        break;
      }
    } else if (effect.type === 'magnet') {
      let best = null;
      let bestGap = 540;
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished) continue;
        const gap = Math.hypot(kart.x - owner.x, kart.y - owner.y);
        if (gap < bestGap) {
          bestGap = gap;
          best = kart;
        }
      }
      if (best !== null) {
        best.speed *= 0.93;
        best.magnetPulled = 0.2;
      }
    } else if (effect.type === 'tide') {
      effect.x += Math.cos(effect.angle) * 430 * dt;
      effect.y += Math.sin(effect.angle) * 430 * dt;
      for (let k = 0; k < world.karts.length; k += 1) {
        const kart = world.karts[k];
        if (kart === owner || kart.finished || effect.hit.includes(kart.index)) continue;
        if ((kart.x - effect.x) ** 2 + (kart.y - effect.y) ** 2 > 96 * 96) continue;
        effect.hit.push(kart.index);
        kart.speed *= 0.7;
        kart.slide += 0.5;
        world.bursts.push({ x: kart.x, y: kart.y, life: 0.5, color: '#2fa3ff', count: 12 });
      }
    }
    if (effect.ttl <= 0) effects.splice(i, 1);
  }

  for (let k = 0; k < world.karts.length; k += 1) {
    const kart = world.karts[k];
    if (kart.springPending && kart.air <= 0) {
      kart.springPending = false;
      giveBoost(world, kart, 0.9, 'spring');
    }
    kart.magnetPulled = Math.max(0, (kart.magnetPulled || 0) - dt);
  }
}

/** Coins: ride over one for a small boost, or let the coin magnet sweep them in. */
export function updateCoins(world, dt) {
  const coins = world.coins;
  for (let i = 0; i < coins.length; i += 1) {
    const coin = coins[i];
    coin.spin += dt * 3;
    if (coin.taken) {
      coin.timer -= dt;
      if (coin.timer <= 0) coin.taken = false;
      continue;
    }
    for (let k = 0; k < world.karts.length; k += 1) {
      const kart = world.karts[k];
      if (kart.finished) continue;
      const dx = kart.x - coin.x;
      const dy = kart.y - coin.y;
      const gap = dx * dx + dy * dy;
      const reach = kart.coinMagnet > 0 ? 70 : 30;
      if (kart.coinMagnet > 0 && gap < 260 * 260 && gap > reach * reach) {
        const pull = Math.min(1, dt * 6);
        coin.x += dx * pull;
        coin.y += dy * pull;
      }
      if (gap > reach * reach) continue;
      coin.taken = true;
      coin.timer = 9;
      kart.coins = (kart.coins || 0) + 1;
      giveBoost(world, kart, 0.35, 'coin');
      world.bursts.push({ x: coin.x, y: coin.y, life: 0.35, color: '#ffd166', count: 6 });
      break;
    }
  }
}

/** The item slot's label: the held item's name, or EMPTY. */
export function itemName(key) {
  const item = key === null ? null : ITEM_BY_KEY.get(key);
  return item === undefined || item === null ? 'EMPTY' : item.name;
}

/**
 * One icon routine for every item, drawn centred in a square of `size`: the HUD slot, the select
 * panel's legend and the boxes all use it, so an item looks the same wherever it appears.
 */
export function drawItemIcon(ctx, key, cx, cy, size) {
  const item = ITEM_BY_KEY.get(key);
  const color = item === undefined ? '#8899aa' : item.color;
  const r = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,10,20,0.85)';
  ctx.fillStyle = color;
  const path = new Path2D();
  if (key === 'boost-shell') {
    path.arc(0, r * 0.1, r * 0.62, 0, Math.PI * 2);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      path.moveTo(Math.cos(a) * r * 0.6, r * 0.1 + Math.sin(a) * r * 0.6);
      path.lineTo(Math.cos(a) * r * 0.95, r * 0.1 + Math.sin(a) * r * 0.95);
    }
  } else if (key === 'banana-peel') {
    path.moveTo(-r * 0.75, -r * 0.45);
    path.quadraticCurveTo(0, r * 0.85, r * 0.8, -r * 0.25);
    path.quadraticCurveTo(0, r * 0.1, -r * 0.75, -r * 0.45);
  } else if (key === 'star-shield') {
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const radius = i % 2 === 0 ? r * 0.92 : r * 0.4;
      if (i === 0) path.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else path.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    path.closePath();
  } else if (key === 'magnet') {
    path.moveTo(-r * 0.6, -r * 0.7);
    path.lineTo(-r * 0.6, r * 0.15);
    path.arc(0, r * 0.15, r * 0.6, Math.PI, 0, true);
    path.lineTo(r * 0.6, -r * 0.7);
    path.lineTo(r * 0.2, -r * 0.7);
    path.lineTo(r * 0.2, r * 0.15);
    path.arc(0, r * 0.15, r * 0.2, 0, Math.PI, false);
    path.lineTo(-r * 0.2, -r * 0.7);
    path.closePath();
  } else if (key === 'ink-cloud') {
    path.arc(-r * 0.35, r * 0.1, r * 0.45, 0, Math.PI * 2);
    path.arc(r * 0.3, r * 0.2, r * 0.5, 0, Math.PI * 2);
    path.arc(0, -r * 0.35, r * 0.42, 0, Math.PI * 2);
  } else if (key === 'spring-jump') {
    path.moveTo(-r * 0.7, r * 0.6);
    for (let i = 0; i < 4; i += 1) {
      path.lineTo(-r * 0.5 + i * r * 0.36, r * 0.3);
      path.lineTo(-r * 0.32 + i * r * 0.36, r * 0.6);
    }
    path.lineTo(r * 0.7, r * 0.6);
    path.moveTo(0, -r * 0.85);
    path.lineTo(r * 0.55, -r * 0.15);
    path.lineTo(-r * 0.55, -r * 0.15);
    path.closePath();
  } else if (key === 'rocket') {
    path.moveTo(0, -r * 0.95);
    path.quadraticCurveTo(r * 0.5, -r * 0.2, r * 0.34, r * 0.45);
    path.lineTo(-r * 0.34, r * 0.45);
    path.quadraticCurveTo(-r * 0.5, -r * 0.2, 0, -r * 0.95);
    path.closePath();
    path.moveTo(-r * 0.34, r * 0.1);
    path.lineTo(-r * 0.85, r * 0.7);
    path.lineTo(-r * 0.3, r * 0.62);
    path.moveTo(r * 0.34, r * 0.1);
    path.lineTo(r * 0.85, r * 0.7);
    path.lineTo(r * 0.3, r * 0.62);
  } else if (key === 'bubble-trap') {
    path.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    path.moveTo(-r * 0.4, -r * 0.1);
    path.arc(0, 0, r * 0.4, Math.PI * 0.85, Math.PI * 1.5);
  } else if (key === 'lightning') {
    path.moveTo(r * 0.2, -r * 0.95);
    path.lineTo(-r * 0.55, r * 0.12);
    path.lineTo(-r * 0.05, r * 0.12);
    path.lineTo(-r * 0.2, r * 0.95);
    path.lineTo(r * 0.6, -r * 0.18);
    path.lineTo(r * 0.08, -r * 0.18);
    path.closePath();
  } else if (key === 'coin-magnet') {
    path.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    path.moveTo(-r * 0.3, r * 0.1);
    path.lineTo(0, -r * 0.45);
    path.lineTo(r * 0.3, r * 0.1);
  } else if (key === 'ghost') {
    path.moveTo(-r * 0.6, r * 0.8);
    path.lineTo(-r * 0.6, -r * 0.1);
    path.arc(0, -r * 0.1, r * 0.6, Math.PI, 0, false);
    path.lineTo(r * 0.6, r * 0.8);
    path.lineTo(r * 0.2, r * 0.45);
    path.lineTo(-r * 0.2, r * 0.8);
    path.closePath();
  } else {
    path.moveTo(-r * 0.85, r * 0.1);
    path.quadraticCurveTo(-r * 0.45, -r * 0.55, 0, r * 0.05);
    path.quadraticCurveTo(r * 0.45, r * 0.65, r * 0.85, -r * 0.15);
    path.moveTo(-r * 0.85, r * 0.55);
    path.quadraticCurveTo(-r * 0.4, -r * 0.1, 0, r * 0.5);
    path.quadraticCurveTo(r * 0.4, r * 1.05, r * 0.85, r * 0.3);
  }
  ctx.stroke(path);
  ctx.fill(path);
  if (key === 'star-shield' || key === 'coin-magnet') {
    ctx.fillStyle = 'rgba(20,26,40,0.75)';
    ctx.beginPath();
    ctx.arc(0, key === 'star-shield' ? 0 : r * 0.02, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
