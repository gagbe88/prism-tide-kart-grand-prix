// The world under the camera: themed ground and scenery, the road with its curbs and its checkered
// start gantry, the grid boxes, the paint ribbons, the item boxes, the coins, the twelve karts and
// every effect in flight. Drawn in world units under one camera transform, so a frame is the same
// picture whatever the window size.

import { trackAt, gridSlot } from './tracks-eight-circuits-four-cups.js';
import { paintAlpha } from './paint-drift-and-slipstream.js';
import { ITEM_BY_KEY } from './items-twelve-pickups.js';

export const KART_LENGTH = 56;
export const KART_WIDTH = 36;

/** The part of the world the camera sees, allowing for its rotation. */
export function cameraView(world) {
  const zoom = world.camera.zoom;
  const rotation = world.camera.rotation || 0;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const halfWidth = world.width / (2 * zoom);
  const halfHeight = world.height / (2 * zoom);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const corners = [[-halfWidth, -halfHeight], [halfWidth, -halfHeight], [halfWidth, halfHeight], [-halfWidth, halfHeight]];
  for (let i = 0; i < corners.length; i += 1) {
    const x = world.camera.x + corners[i][0] * cos - corners[i][1] * sin;
    const y = world.camera.y + corners[i][0] * sin + corners[i][1] * cos;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

/** Apply the camera: world units in, pixels out, turned to the road when a shot asks for it. */
export function applyCamera(ctx, world) {
  const zoom = world.camera.zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(world.width / 2, world.height / 2);
  ctx.rotate(-(world.camera.rotation || 0));
  ctx.scale(zoom, zoom);
  ctx.translate(-world.camera.x, -world.camera.y);
}

function inView(view, x, y, margin) {
  return x > view.x0 - margin && x < view.x1 + margin && y > view.y0 - margin && y < view.y1 + margin;
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Themed ground patches, seeded once per circuit and kept clear of the road's middle. */
function groundPatches(track) {
  if (track.groundPatches !== undefined) return track.groundPatches;
  const patches = [];
  const { minX, maxX, minY, maxY } = track.bounds;
  let seed = 0x51f3 + track.index * 977;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 90; i += 1) {
    patches.push({
      x: minX - 260 + next() * (maxX - minX + 520),
      y: minY - 260 + next() * (maxY - minY + 520),
      rx: 90 + next() * 260,
      ry: 60 + next() * 200,
      angle: next() * Math.PI,
      alpha: 0.25 + next() * 0.35,
    });
  }
  track.groundPatches = patches;
  return patches;
}

/** Lit specks across the ground, seeded once per circuit, so no frame has a flat empty field. */
function groundLights(track) {
  if (track.groundLights !== undefined) return track.groundLights;
  const lights = [];
  const { minX, maxX, minY, maxY } = track.bounds;
  let seed = 0x2c71 + track.index * 613;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 1400; i += 1) {
    lights.push({
      x: minX - 300 + next() * (maxX - minX + 600),
      y: minY - 300 + next() * (maxY - minY + 600),
      r: 2 + next() * 5,
      alpha: 0.18 + next() * 0.4,
    });
  }
  track.groundLights = lights;
  return lights;
}

/** Asphalt grain: dry flecks and worn patches inside the road, seeded once per circuit. */
function roadSpecks(track) {
  if (track.roadSpecks !== undefined) return track.roadSpecks;
  const specks = [];
  const samples = track.xs.length;
  let seed = 0x9d13 + track.index * 449;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 1600; i += 1) {
    const n = Math.floor(next() * samples);
    const lateral = (next() - 0.5) * 1.9 * track.halfWidth;
    specks.push({
      x: track.xs[n] + track.nx[n] * lateral,
      y: track.ys[n] + track.ny[n] * lateral,
      w: 5 + next() * 20,
      h: 3 + next() * 9,
      angle: next() * Math.PI,
      light: next() > 0.55,
      alpha: 0.05 + next() * 0.12,
    });
  }
  track.roadSpecks = specks;
  return specks;
}

/** Ground first: the theme's colour, its soft patches, then the scenery that never sits on the road. */
export function drawGround(ctx, world, view) {
  const track = world.track;
  const palette = track.palette;
  ctx.fillStyle = palette.ground;
  ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
  const patches = groundPatches(track);
  ctx.fillStyle = palette.groundAlt;
  for (let i = 0; i < patches.length; i += 1) {
    const patch = patches[i];
    if (!inView(view, patch.x, patch.y, 300)) continue;
    ctx.globalAlpha = patch.alpha;
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, patch.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  const lights = groundLights(track);
  for (let i = 0; i < lights.length; i += 1) {
    const light = lights[i];
    if (!inView(view, light.x, light.y, 40)) continue;
    ctx.globalAlpha = light.alpha;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawProps(ctx, world, view);
}

/** The circuit's road: a dark shoulder, a curb ring, the asphalt, then its dashed curb stones. */
export function drawRoad(ctx, world, view) {
  const track = world.track;
  const palette = track.palette;
  const half = track.halfWidth;
  const path = new Path2D();
  path.moveTo(track.xs[0], track.ys[0]);
  for (let i = 1; i < track.count; i += 1) path.lineTo(track.xs[i], track.ys[i]);
  path.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.edge;
  ctx.lineWidth = half * 2 + 34;
  ctx.stroke(path);
  ctx.strokeStyle = palette.curbB;
  ctx.lineWidth = half * 2 + 18;
  ctx.stroke(path);
  ctx.strokeStyle = palette.road;
  ctx.lineWidth = half * 2;
  ctx.stroke(path);

  // Curb stones: short dashes of the two curb colours along both edges.
  const dash = 5;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < track.count; i += dash * 2) {
      const at = trackAt(track, i * track.step);
      const x = at.x + at.nx * half * side;
      const y = at.y + at.ny * half * side;
      const next = trackAt(track, (i + dash) * track.step);
      const nx = next.x + next.nx * half * side;
      const ny = next.y + next.ny * half * side;
      ctx.strokeStyle = (Math.floor(i / dash) % 2 === 0 ? palette.curbA : palette.curbB);
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
    }
  }

  // Asphalt grain: worn patches and dry flecks that stay inside the road.
  const specks = roadSpecks(track);
  ctx.save();
  ctx.clip(path);
  for (let i = 0; i < specks.length; i += 1) {
    const speck = specks[i];
    if (!inView(view, speck.x, speck.y, 30)) continue;
    ctx.globalAlpha = speck.alpha;
    ctx.fillStyle = speck.light ? '#dfe6f2' : '#11141c';
    ctx.beginPath();
    ctx.ellipse(speck.x, speck.y, speck.w, speck.h, speck.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // The asphalt's own grain: a faint centre line of lighter marks.
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 34]);
  ctx.beginPath();
  ctx.moveTo(track.xs[0], track.ys[0]);
  for (let i = 1; i < track.count; i += 2) ctx.lineTo(track.xs[i], track.ys[i]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The start and finish: a checkered stripe on the road and the gantry over it. */
export function drawFinishGantry(ctx, world) {
  const track = world.track;
  const palette = track.palette;
  const at = trackAt(track, 0);
  const half = track.halfWidth;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.angle);
  // The stripe: two rows of fourteen squares, white and dark, across the full road.
  const square = (half * 2) / 14;
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 14; column += 1) {
      ctx.fillStyle = (row + column) % 2 === 0 ? '#f7fbff' : '#101722';
      ctx.fillRect(row * square - square, -half + column * square, square, square);
    }
  }
  // The gantry: two posts, a beam, a banner and checkered flags, drawn with a shadow to stand up.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-16, -half - 52, 34, half * 2 + 104);
  ctx.fillStyle = '#1b2430';
  ctx.fillRect(-26, -half - 46, 22, 30);
  ctx.fillRect(-26, half + 16, 22, 30);
  ctx.fillStyle = palette.curbA;
  ctx.fillRect(-28, -half - 50, 26, 8);
  ctx.fillRect(-28, half + 12, 26, 8);
  const beam = ctx.createLinearGradient(-30, 0, 30, 0);
  beam.addColorStop(0, '#22303f');
  beam.addColorStop(0.5, '#33465a');
  beam.addColorStop(1, '#22303f');
  ctx.fillStyle = beam;
  roundRect(ctx, -22, -half - 46, 30, half * 2 + 92, 8);
  ctx.fill();
  // The banner on the beam, read along the road.
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = palette.accent;
  roundRect(ctx, -half - 40, -20, half * 2 + 80, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#08121e';
  ctx.font = 'bold 17px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRISM TIDE GRAND PRIX  *  START  FINISH', 0, -8);
  ctx.restore();
  // Flags at the posts.
  for (let side = -1; side <= 1; side += 2) {
    ctx.fillStyle = '#f7fbff';
    ctx.fillRect(-20, side * (half + 30) - 10, 16, 20);
    ctx.fillStyle = '#101722';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-20 + (i % 2) * 8, side * (half + 30) - 10 + Math.floor(i / 2) * 10, 8, 10);
  }
  ctx.restore();
}

/** The 2 by 6 grid, painted on the road with each kart's number and colour. */
export function drawGridBoxes(ctx, world) {
  const track = world.track;
  for (let slot = 0; slot < world.karts.length; slot += 1) {
    const box = gridSlot(track, slot);
    const kart = world.karts.find((k) => k.slot === slot);
    const color = kart === undefined ? '#ffffff' : kart.color;
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.rotate(box.angle);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.3;
    roundRect(ctx, -36, -26, 72, 52, 8);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    roundRect(ctx, -36, -26, 72, 52, 8);
    ctx.stroke();
    if (kart !== undefined) {
      ctx.fillStyle = color;
      ctx.font = 'bold 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(kart.number), 0, 1);
    }
    ctx.restore();
  }
}

/** Paint on the asphalt: one pass per colour, only the cells the camera can see. */
export function drawPaint(ctx, world, view) {
  const field = world.paint;
  const cell = field.cell;
  const minColumn = Math.max(0, Math.floor((view.x0 - field.originX) / cell));
  const maxColumn = Math.min(field.cols - 1, Math.ceil((view.x1 - field.originX) / cell));
  const minRow = Math.max(0, Math.floor((view.y0 - field.originY) / cell));
  const maxRow = Math.min(field.rows - 1, Math.ceil((view.y1 - field.originY) / cell));
  if (maxColumn < minColumn || maxRow < minRow) return;
  // Cells are laid as overlapping discs rather than squares, so a drift leaves a smooth ribbon
  // instead of a staircase of tiles, and a fresh ribbon keeps a wet looking sheen down its middle.
  const radius = cell * 0.82;
  const buckets = new Map();
  for (let row = minRow; row <= maxRow; row += 1) {
    const base = row * field.cols;
    for (let column = minColumn; column <= maxColumn; column += 1) {
      const index = base + column;
      const owner = field.owner[index];
      if (owner === 0) continue;
      const alpha = paintAlpha(field.age[index]);
      if (alpha <= 0.02) continue;
      let bucket = buckets.get(owner);
      if (bucket === undefined) {
        bucket = { alpha, path: new Path2D(), top: Infinity, bottom: -Infinity };
        buckets.set(owner, bucket);
      }
      if (alpha > bucket.alpha) bucket.alpha = alpha;
      const cx = field.originX + (column + 0.5) * cell;
      const cy = field.originY + (row + 0.5) * cell;
      if (cy < bucket.top) bucket.top = cy;
      if (cy > bucket.bottom) bucket.bottom = cy;
      bucket.path.moveTo(cx + radius, cy);
      bucket.path.arc(cx, cy, radius, 0, Math.PI * 2);
    }
  }
  buckets.forEach((bucket, owner) => {
    const kart = world.karts[owner - 1];
    if (kart === undefined) return;
    ctx.globalAlpha = bucket.alpha;
    ctx.fillStyle = kart.color;
    ctx.fill(bucket.path);
    // A sheen across the ribbon, so wet paint reads as a surface rather than flat colour.
    const sheen = ctx.createLinearGradient(0, bucket.top - radius, 0, bucket.bottom + radius);
    sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.globalAlpha = bucket.alpha;
    ctx.fillStyle = sheen;
    ctx.fill(bucket.path);
    ctx.globalAlpha = 1;
  });
}

/** Themed scenery, one small drawing per kind. */
export function drawProps(ctx, world, view) {
  const track = world.track;
  const palette = track.palette;
  const props = track.props;
  for (let i = 0; i < props.length; i += 1) {
    const prop = props[i];
    if (!inView(view, prop.x, prop.y, 120)) continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.angle);
    const s = prop.size;
    ctx.scale(s, s);
    drawProp(ctx, prop.kind, palette, prop.tint);
    ctx.restore();
  }
}

function drawProp(ctx, kind, palette, tint) {
  ctx.lineJoin = 'round';
  if (kind === 'pylon') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(6, 8, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#233240';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.curbB;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'prism') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(8, 10, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.glow;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 30);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'buoy') {
    ctx.fillStyle = '#ff5f7a';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7fbff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'crate') {
    ctx.fillStyle = '#5b4a33';
    roundRect(ctx, -18, -18, 36, 36, 4);
    ctx.fill();
    ctx.strokeStyle = '#8a6f47';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-18, -18);
    ctx.lineTo(18, 18);
    ctx.moveTo(18, -18);
    ctx.lineTo(-18, 18);
    ctx.stroke();
  } else if (kind === 'lantern') {
    ctx.fillStyle = palette.glow;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2a2333';
    ctx.fillRect(-3, 0, 6, 30);
    ctx.fillStyle = '#ffc63a';
    ctx.beginPath();
    ctx.arc(0, -6, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(-3, -9, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'boat') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(6, 6, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.quadraticCurveTo(0, 20, 34, 0);
    ctx.quadraticCurveTo(0, 10, -34, 0);
    ctx.fill();
    ctx.fillStyle = palette.curbA;
    ctx.fillRect(-4, -22, 3, 22);
  } else if (kind === 'pier') {
    ctx.fillStyle = '#5b4a33';
    ctx.fillRect(-30, -12, 60, 24);
    ctx.strokeStyle = '#7d6647';
    ctx.lineWidth = 3;
    for (let i = -24; i < 30; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, -12);
      ctx.lineTo(i, 12);
      ctx.stroke();
    }
  } else if (kind === 'coral') {
    ctx.strokeStyle = '#ff8fa3';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.quadraticCurveTo(i * 12, -4, i * 22, -24);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(4, -6, 0, -20);
    ctx.stroke();
  } else if (kind === 'shell') {
    ctx.fillStyle = '#fff1d0';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff7f6b';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, 6 + i * 5, i, i + Math.PI * 1.3);
      ctx.stroke();
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = tint > 0.5 ? '#4a4a52' : '#3a3a44';
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(-12, -16);
    ctx.lineTo(8, -20);
    ctx.lineTo(24, 2);
    ctx.lineTo(10, 18);
    ctx.lineTo(-10, 16);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'fern') {
    ctx.strokeStyle = '#9bff6b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.stroke();
    }
  } else if (kind === 'vent') {
    ctx.fillStyle = '#241014';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a1f';
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + Math.sin(tint * 9) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (kind === 'crystal') {
    ctx.fillStyle = tint > 0.5 ? '#8ef0ff' : '#b9e7ff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(14, -4);
    ctx.lineTo(6, 22);
    ctx.lineTo(-10, 18);
    ctx.lineTo(-14, -6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (kind === 'ice') {
    ctx.fillStyle = 'rgba(216,251,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'pine') {
    ctx.fillStyle = '#4a3524';
    ctx.fillRect(-4, 4, 8, 20);
    ctx.fillStyle = '#2f6b4a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, -30 + i * 12);
      ctx.lineTo(18 - i * 3, -6 + i * 12);
      ctx.lineTo(-18 + i * 3, -6 + i * 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f7ff';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(8, -20);
    ctx.lineTo(-8, -20);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.quadraticCurveTo(4, -6, 0, -18);
    ctx.stroke();
    ctx.strokeStyle = '#2f8a4a';
    ctx.lineWidth = 6;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i - 2) * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(Math.cos(a) * 18, -18 + Math.sin(a) * 14, Math.cos(a) * 34, -14 + Math.sin(a) * 26);
      ctx.stroke();
    }
  } else if (kind === 'sign') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-16, 2, 34, 34);
    ctx.fillStyle = '#1b1233';
    ctx.fillRect(-18, -30, 36, 46);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(-18, -30, 36, 46);
    ctx.fillStyle = palette.glow;
    ctx.fillRect(-10, -22, 20, 6);
    ctx.fillRect(-10, -10, 14, 6);
  } else if (kind === 'tower') {
    ctx.fillStyle = '#1a2240';
    ctx.fillRect(-16, -34, 32, 58);
    ctx.fillStyle = palette.glow;
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        if ((i + j + Math.floor(tint * 7)) % 3 === 0) continue;
        ctx.fillRect(-10 + j * 12, -28 + i * 16, 8, 9);
      }
    }
  } else if (kind === 'mesa') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(8, 12, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a4522c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d07a44';
    ctx.beginPath();
    ctx.ellipse(0, -6, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe0a3';
    ctx.beginPath();
    ctx.ellipse(-4, -9, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#3f7a44';
    ctx.fillRect(-8, -18, 16, 34);
    ctx.fillRect(-20, -6, 10, 8);
    ctx.fillRect(-20, -6, 10, 20);
    ctx.fillRect(10, -2, 10, 8);
    ctx.fillRect(10, -2, 10, 18);
  }
}

/** Glowing prism item boxes: a spinning diamond with a glow ring, brighter when it is ready. */
export function drawItemBoxes(ctx, world, view) {
  const boxes = world.boxes;
  for (let i = 0; i < boxes.length; i += 1) {
    const box = boxes[i];
    if (!inView(view, box.x, box.y, 60)) continue;
    if (!box.active) {
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#ffe94d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(box.x, box.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    const pulse = 0.7 + 0.3 * Math.sin(world.t * 4 + box.spin);
    ctx.save();
    ctx.translate(box.x, box.y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, `rgba(255,233,77,${0.55 * pulse})`);
    glow.addColorStop(1, 'rgba(255,233,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(box.spin);
    ctx.fillStyle = 'rgba(28,36,58,0.92)';
    roundRect(ctx, -19, -19, 38, 38, 7);
    ctx.fill();
    ctx.strokeStyle = '#ffe94d';
    ctx.lineWidth = 3.5;
    roundRect(ctx, -19, -19, 38, 38, 7);
    ctx.stroke();
    ctx.rotate(-box.spin * 1.8);
    ctx.fillStyle = '#35e0ff';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Coins: small gold rings with a shine, spinning. */
export function drawCoins(ctx, world, view) {
  const coins = world.coins;
  for (let i = 0; i < coins.length; i += 1) {
    const coin = coins[i];
    if (coin.taken || !inView(view, coin.x, coin.y, 30)) continue;
    const squash = 0.55 + 0.45 * Math.abs(Math.cos(coin.spin));
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(squash, 1);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a06b00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(-3, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The twelve karts: shadow, body in the kart's own colour, number, driver, and every status drawn on top. */
export function drawKarts(ctx, world) {
  const karts = world.karts;
  for (let i = 0; i < karts.length; i += 1) drawKart(ctx, world, karts[i]);
}

function drawKart(ctx, world, kart) {
  const scale = kart.shrink > 0 ? 0.72 : 1;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow, offset with the kart's height when it jumps.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(5, 7 + kart.air * 12, KART_LENGTH * 0.5 * scale, KART_WIDTH * 0.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kart.slipstream) {
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 70);
    glow.addColorStop(0, 'rgba(255,255,255,0.34)');
    glow.addColorStop(0.55, 'rgba(142,240,255,0.22)');
    glow.addColorStop(1, 'rgba(142,240,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(kart.angle + kart.spinAngle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = kart.ghost > 0 ? 0.45 : 1;

  if (kart.boost > 0) {
    const flame = 22 + Math.sin(world.t * 30) * 6 + (kart.boostKind === 'rocket' ? 14 : 0);
    const gradient = ctx.createLinearGradient(-KART_LENGTH * 0.5, 0, -KART_LENGTH * 0.5 - flame, 0);
    gradient.addColorStop(0, 'rgba(255,233,77,0.95)');
    gradient.addColorStop(0.5, 'rgba(255,122,47,0.8)');
    gradient.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-KART_LENGTH * 0.45, -11);
    ctx.lineTo(-KART_LENGTH * 0.45 - flame, 0);
    ctx.lineTo(-KART_LENGTH * 0.45, 11);
    ctx.closePath();
    ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = '#161b24';
  roundRect(ctx, -20, -KART_WIDTH * 0.5 - 4, 16, 8, 3);
  ctx.fill();
  roundRect(ctx, -20, KART_WIDTH * 0.5 - 4, 16, 8, 3);
  ctx.fill();
  roundRect(ctx, 10, -KART_WIDTH * 0.5 - 4, 15, 8, 3);
  ctx.fill();
  roundRect(ctx, 10, KART_WIDTH * 0.5 - 4, 15, 8, 3);
  ctx.fill();

  // Body: a nose wedge and a cockpit, in the kart's colour.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(KART_LENGTH * 0.52, 0);
  ctx.lineTo(KART_LENGTH * 0.16, -KART_WIDTH * 0.44);
  ctx.lineTo(-KART_LENGTH * 0.42, -KART_WIDTH * 0.5);
  ctx.lineTo(-KART_LENGTH * 0.5, 0);
  ctx.lineTo(-KART_LENGTH * 0.42, KART_WIDTH * 0.5);
  ctx.lineTo(KART_LENGTH * 0.16, KART_WIDTH * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,10,20,0.75)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = kart.accent;
  ctx.beginPath();
  ctx.moveTo(KART_LENGTH * 0.2, 0);
  ctx.lineTo(KART_LENGTH * 0.02, -KART_WIDTH * 0.32);
  ctx.lineTo(-KART_LENGTH * 0.34, -KART_WIDTH * 0.36);
  ctx.lineTo(-KART_LENGTH * 0.34, KART_WIDTH * 0.36);
  ctx.lineTo(KART_LENGTH * 0.02, KART_WIDTH * 0.32);
  ctx.closePath();
  ctx.fill();
  // Driver.
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath();
  ctx.arc(-KART_LENGTH * 0.12, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath();
  ctx.arc(-KART_LENGTH * 0.12, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Number disc.
  ctx.fillStyle = '#f7fbff';
  ctx.beginPath();
  ctx.arc(-KART_LENGTH * 0.34, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#101722';
  ctx.font = 'bold 11px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.number), -KART_LENGTH * 0.34, 0.5);
  ctx.globalAlpha = 1;
  ctx.restore();

  // Drift sparks: two hot points at the rear wheels while the kart slides.
  if (kart.sparks > 0.05) {
    const back = 20;
    for (let side = -1; side <= 1; side += 2) {
      const px = kart.x - Math.cos(kart.angle) * back - Math.sin(kart.angle) * side * 15;
      const py = kart.y - Math.sin(kart.angle) * back + Math.cos(kart.angle) * side * 15;
      const heat = kart.driftCharge;
      ctx.fillStyle = heat > 0.7 ? '#fff3c4' : heat > 0.35 ? '#ffd166' : '#ff8a3d';
      ctx.beginPath();
      ctx.arc(px, py, 3 + kart.sparks * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,138,61,0.35)';
      ctx.beginPath();
      ctx.arc(px, py, 8 + kart.sparks * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Status rings.
  ctx.save();
  ctx.translate(kart.x, kart.y);
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 36 + Math.sin(world.t * 12) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (kart.trapped > 0) {
    ctx.fillStyle = 'rgba(53,224,255,0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,251,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (kart.ink > 0) {
    ctx.fillStyle = 'rgba(60,20,90,0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffe94d';
    ctx.beginPath();
    ctx.moveTo(0, -52 - Math.sin(world.t * 6) * 3);
    ctx.lineTo(9, -40);
    ctx.lineTo(-9, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,24,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** Speed lines behind a kart in a slipstream, so the draft reads in a still frame. */
export function drawSlipstreamLines(ctx, world) {
  for (let i = 0; i < world.karts.length; i += 1) {
    const kart = world.karts[i];
    if (!kart.slipstream) continue;
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let line = 0; line < 5; line += 1) {
      const side = (line - 2) * 9;
      const length = 60 + ((line * 37 + Math.floor(world.t * 40)) % 40);
      ctx.beginPath();
      ctx.moveTo(-34 - length, side);
      ctx.lineTo(-34, side);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Shells, bananas, ink, bubbles, tides, coin magnet fields and the little burst particles. */
export function drawEffects(ctx, world) {
  const effects = world.effects;
  for (let i = 0; i < effects.length; i += 1) {
    const effect = effects[i];
    if (effect.type === 'shell') {
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.rotate(effect.angle);
      ctx.fillStyle = 'rgba(255,138,61,0.35)';
      ctx.beginPath();
      ctx.arc(-14, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe94d';
      ctx.lineWidth = 3;
      for (let spike = 0; spike < 8; spike += 1) {
        const a = (spike / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
        ctx.stroke();
      }
      ctx.restore();
    } else if (effect.type === 'banana') {
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.rotate(effect.angle + 0.4);
      ctx.fillStyle = '#ffe94d';
      ctx.beginPath();
      ctx.arc(0, 0, 15, -0.2, Math.PI * 1.1);
      ctx.arc(0, -8, 15, Math.PI * 1.1, -0.2, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a06b00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (effect.type === 'ink') {
      ctx.fillStyle = 'rgba(80,30,120,0.5)';
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(40,10,70,0.75)';
      for (let blob = 0; blob < 6; blob += 1) {
        const a = (blob / 6) * Math.PI * 2 + effect.ttl * 0.2;
        ctx.beginPath();
        ctx.arc(effect.x + Math.cos(a) * effect.radius * 0.55, effect.y + Math.sin(a) * effect.radius * 0.55, effect.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effect.type === 'bubble') {
      ctx.fillStyle = 'rgba(53,224,255,0.18)';
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(216,251,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(effect.x - effect.radius * 0.35, effect.y - effect.radius * 0.35, effect.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.type === 'tide') {
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.rotate(effect.angle);
      for (let wave = 0; wave < 3; wave += 1) {
        ctx.strokeStyle = wave === 0 ? 'rgba(216,251,255,0.95)' : 'rgba(47,163,255,0.6)';
        ctx.lineWidth = 8 - wave * 2;
        ctx.beginPath();
        ctx.moveTo(-wave * 14, -70);
        ctx.quadraticCurveTo(-24 - wave * 14, 0, -wave * 14, 70);
        ctx.stroke();
      }
      ctx.restore();
    } else if (effect.type === 'magnet') {
      const owner = world.karts[effect.owner];
      if (owner === undefined) continue;
      ctx.strokeStyle = 'rgba(255,95,122,0.5)';
      ctx.lineWidth = 3;
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.beginPath();
        ctx.arc(owner.x, owner.y, 40 + ring * 34 + (world.t * 60) % 34, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i < world.bursts.length; i += 1) {
    const burst = world.bursts[i];
    const t = burst.life;
    ctx.fillStyle = burst.color;
    ctx.globalAlpha = Math.min(1, t * 2);
    for (let dot = 0; dot < burst.count; dot += 1) {
      const a = (dot / burst.count) * Math.PI * 2;
      const radius = (1 - t) * 46;
      ctx.beginPath();
      ctx.arc(burst.x + Math.cos(a) * radius, burst.y + Math.sin(a) * radius, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < world.sparks.length; i += 1) {
    const spark = world.sparks[i];
    ctx.globalAlpha = Math.min(1, spark.life * 3);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** One frame of the world, in order: ground, road, paint, boxes, coins, effects, karts, lines. */
export function drawWorld(ctx, world) {
  const view = cameraView(world);
  ctx.save();
  applyCamera(ctx, world);
  drawGround(ctx, world, view);
  drawRoad(ctx, world, view);
  drawFinishGantry(ctx, world);
  if (world.showGrid) drawGridBoxes(ctx, world);
  drawPaint(ctx, world, view);
  drawCoins(ctx, world, view);
  drawItemBoxes(ctx, world, view);
  drawEffects(ctx, world);
  drawSlipstreamLines(ctx, world);
  drawKarts(ctx, world);
  ctx.restore();
  return view;
}
