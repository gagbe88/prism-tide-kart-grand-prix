// Paint Drift, the game's own mechanic: a drifting kart lays a ribbon of its own colour on the
// grey asphalt. Driving on your own paint lifts your top speed by 18 percent and driving on a
// rival's holds you back by 28 percent. The same module reads the slipstream: a kart tucked in
// behind another, nose to tail and lined up, gets 50 percent more top speed and the HUD's
// SLIPSTREAM +50% label. The field is a flat grid of cells, so both the effect and the picture
// come from the same bytes.

export const PAINT_CELL = 11;
export const PAINT_LIFETIME = 15;
export const PAINT_FADE = 5;
export const PAINT_RADIUS = 13;
export const SLIPSTREAM_TOP = 1.5;
export const PAINT_OWN_TOP = 1.18;
export const PAINT_RIVAL_TOP = 0.72;

/** A field of cells covering the track and a margin, empty and cool. */
export function createPaintField(track) {
  const margin = 110;
  const minX = track.bounds.minX - margin;
  const minY = track.bounds.minY - margin;
  const cols = Math.ceil((track.bounds.maxX - track.bounds.minX + margin * 2) / PAINT_CELL);
  const rows = Math.ceil((track.bounds.maxY - track.bounds.minY + margin * 2) / PAINT_CELL);
  return {
    cell: PAINT_CELL,
    cols,
    rows,
    originX: minX,
    originY: minY,
    owner: new Uint8Array(cols * rows),
    age: new Float32Array(cols * rows).fill(99),
    laid: 0,
    ribbons: 0,
  };
}

/** The cell a world point falls in, or -1 when it is off the field. */
export function cellAt(field, x, y) {
  const column = Math.floor((x - field.originX) / field.cell);
  const row = Math.floor((y - field.originY) / field.cell);
  if (column < 0 || row < 0 || column >= field.cols || row >= field.rows) return -1;
  return row * field.cols + column;
}

/** Lay one kart's colour under and just behind it. Returns whether any cell changed owner. */
export function layPaint(world, kart) {
  const field = world.paint;
  const radius = PAINT_RADIUS;
  const cell = field.cell;
  const minColumn = Math.floor((kart.x - radius - field.originX) / cell);
  const maxColumn = Math.floor((kart.x + radius - field.originX) / cell);
  const minRow = Math.floor((kart.y - radius - field.originY) / cell);
  const maxRow = Math.floor((kart.y + radius - field.originY) / cell);
  const owner = kart.index + 1;
  let changed = false;
  for (let row = minRow; row <= maxRow; row += 1) {
    if (row < 0 || row >= field.rows) continue;
    for (let column = minColumn; column <= maxColumn; column += 1) {
      if (column < 0 || column >= field.cols) continue;
      const dx = field.originX + (column + 0.5) * cell - kart.x;
      const dy = field.originY + (row + 0.5) * cell - kart.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      const index = row * field.cols + column;
      if (field.owner[index] !== owner) changed = true;
      field.owner[index] = owner;
      field.age[index] = 0;
    }
  }
  if (changed) {
    field.laid += 1;
    if (field.laid % 40 === 1) field.ribbons += 1;
  }
  return changed;
}

/** What the paint under a kart does for it: its own colour, a rival's, or nothing. */
export function paintEffectAt(world, kart) {
  const field = world.paint;
  const own = kart.index + 1;
  const noseX = kart.x + Math.cos(kart.angle) * 12;
  const noseY = kart.y + Math.sin(kart.angle) * 12;
  let seen = 0;
  const points = [[kart.x, kart.y], [noseX, noseY]];
  for (let i = 0; i < points.length; i += 1) {
    const index = cellAt(field, points[i][0], points[i][1]);
    if (index < 0) continue;
    const owner = field.owner[index];
    if (owner === 0 || field.age[index] > PAINT_LIFETIME) continue;
    if (owner === own) return 'own';
    seen = 1;
  }
  return seen === 1 ? 'rival' : 'none';
}

/** Every paint cell ages; past its lifetime it is gone, and in its last seconds it fades. */
export function agePaint(world, dt) {
  const field = world.paint;
  const age = field.age;
  const owner = field.owner;
  for (let i = 0; i < age.length; i += 1) {
    if (owner[i] === 0) continue;
    age[i] += dt;
    if (age[i] > PAINT_LIFETIME) {
      owner[i] = 0;
      age[i] = 99;
    }
  }
}

/** Clear the whole field, for a fresh race. */
export function clearPaint(world) {
  world.paint.owner.fill(0);
  world.paint.age.fill(99);
  world.paint.laid = 0;
  world.paint.ribbons = 0;
}

/** The alpha a paint cell is drawn with, from its age. */
export function paintAlpha(age) {
  if (age >= PAINT_LIFETIME) return 0;
  if (age < PAINT_LIFETIME - PAINT_FADE) return 0.9;
  return 0.9 * (1 - (age - (PAINT_LIFETIME - PAINT_FADE)) / PAINT_FADE);
}

/**
 * Slipstream for the whole field: a kart is drafting when another kart sits in its cone ahead,
 * close and lined up. The kart in front gets nothing; the one tucked in gets 50 percent more top
 * speed in karts-twelve-racers-grid.js and the HUD's SLIPSTREAM +50% label.
 */
export function updateSlipstream(world) {
  const karts = world.karts;
  for (let i = 0; i < karts.length; i += 1) karts[i].slipstream = false;
  for (let a = 0; a < karts.length; a += 1) {
    const kart = karts[a];
    if (kart.speed < 110 || kart.finished) continue;
    const cos = Math.cos(kart.angle);
    const sin = Math.sin(kart.angle);
    for (let b = 0; b < karts.length; b += 1) {
      const other = karts[b];
      if (other === kart || other.ghost > 0) continue;
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      const along = dx * cos + dy * sin;
      if (along < 26 || along > 235) continue;
      const side = Math.abs(-dx * sin + dy * cos);
      if (side > 46) continue;
      kart.slipstream = true;
      break;
    }
  }
}

/** How many cells of the field hold paint, for the dossier's honest count. */
export function paintedCells(world) {
  const owner = world.paint.owner;
  let count = 0;
  for (let i = 0; i < owner.length; i += 1) if (owner[i] !== 0) count += 1;
  return count;
}
