// Everything drawn over the world: the lap and cup band, the position band, the item slot, the
// minimap with a dot per kart, the slipstream and paint labels, the countdown, the title screen's
// cup and item board, the finish banner and the results with the podium, the table and the cup
// standings. Text is sized from the window width, so at 1280 wide every HUD label is 32 pixels or
// more, white or yellow with a dark stroke, on a dark band that keeps it off the bright ground.

import { CUPS, thumbnailOutline } from './tracks-eight-circuits-four-cups.js';
import { ITEMS, ITEM_BY_KEY, drawItemIcon, itemName } from './items-twelve-pickups.js';
import { cupStandings, ordinal } from './race-laps-position-finish.js';

/** Every HUD label is at least 32 px tall at 1280 wide, so it survives being seen at a third size. */
export const HUD_MIN_TEXT_PX = 32;
const FONT = '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif';

/** A dark band under HUD text, so no label ever sits on bright ground. */
export function band(ctx, x, y, width, height, alpha = 0.78) {
  ctx.fillStyle = `rgba(7,11,22,${alpha})`;
  ctx.beginPath();
  const r = Math.min(14, height / 2);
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
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Text with a dark stroke, so it reads over any ground. */
export function hudText(ctx, text, x, y, size, color, options = {}) {
  ctx.save();
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = options.align || 'left';
  ctx.textBaseline = options.baseline || 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, size * 0.2);
  ctx.strokeStyle = options.stroke || 'rgba(5,8,16,0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** How wide a piece of HUD text is, for laying a row out. */
export function textWidth(ctx, text, size) {
  ctx.save();
  ctx.font = `bold ${size}px ${FONT}`;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

/** The lap band: lap count, circuit name, cup and circuit numbers. */
export function drawLapBand(ctx, world, x, y, u) {
  const track = world.track;
  const lap = Math.min(world.player.lap, world.race.lapTotal);
  band(ctx, x, y, 372 * u, 134 * u);
  hudText(ctx, `LAP ${lap}/${world.race.lapTotal}`, x + 18 * u, y + 36 * u, 46 * u, '#ffe94d');
  hudText(ctx, track.name, x + 18 * u, y + 80 * u, 34 * u, '#ffffff');
  hudText(ctx, `CUP ${track.cup + 1}/4   CIRCUIT ${track.circuit}/8`, x + 18 * u, y + 114 * u, 32 * u, '#8ef0ff');
}

/** The position band: the player's place out of twelve. */
export function drawPositionBand(ctx, world, x, y, u) {
  const place = world.player.position || world.karts.length;
  band(ctx, x, y, 244 * u, 118 * u);
  hudText(ctx, `P${place}/${world.karts.length}`, x + 228 * u, y + 50 * u, 58 * u, '#ffe94d', { align: 'right' });
  hudText(ctx, 'POSITION', x + 228 * u, y + 92 * u, 32 * u, '#ffffff', { align: 'right' });
}

/** The live order from P1 to P12, as a panel of two columns beside the grid. */
export function drawOrderPanel(ctx, world, x, y, u) {
  const order = world.race.order;
  band(ctx, x, y, 336 * u, 234 * u);
  hudText(ctx, 'ORDER', x + 14 * u, y + 22 * u, 32 * u, '#8ef0ff');
  for (let i = 0; i < order.length; i += 1) {
    const kart = order[i];
    const column = i < 6 ? 0 : 1;
    const row = i % 6;
    const cx = x + 16 * u + column * 160 * u;
    const cy = y + 52 * u + row * 32 * u;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(cx + 8 * u, cy, 8 * u, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, `P${i + 1} #${kart.number}`, cx + 22 * u, cy, 32 * u, kart.isPlayer ? '#ffe94d' : '#ffffff');
  }
}

/** The item slot: the held item's icon and its name, or EMPTY. */
export function drawItemSlot(ctx, world, x, y, u) {
  const kart = world.player;
  const key = kart.item;
  const item = key === null ? null : ITEM_BY_KEY.get(key);
  const width = 404 * u;
  const height = 106 * u;
  band(ctx, x, y, width, height);
  const boxSize = 78 * u;
  const boxX = x + 14 * u;
  const boxY = y + 14 * u;
  ctx.fillStyle = item === null ? 'rgba(255,255,255,0.06)' : `${item.color}33`;
  ctx.beginPath();
  ctx.arc(boxX + boxSize / 2, boxY + boxSize / 2, boxSize / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = item === null ? 'rgba(255,255,255,0.3)' : item.color;
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.arc(boxX + boxSize / 2, boxY + boxSize / 2, boxSize / 2, 0, Math.PI * 2);
  ctx.stroke();
  if (key !== null) {
    const pulse = 1 + Math.sin(world.t * 8) * 0.04;
    drawItemIcon(ctx, key, boxX + boxSize / 2, boxY + boxSize / 2, boxSize * 0.64 * pulse);
  }
  hudText(ctx, 'ITEM', x + 104 * u, y + 26 * u, 32 * u, '#8ef0ff');
  hudText(ctx, itemName(key), x + 104 * u, y + 64 * u, 34 * u, item === null ? '#9aa7b8' : '#ffe94d');
  hudText(ctx, 'SPACE / MOUSE', x + 104 * u, y + 92 * u, 32 * u, '#c8d6e5');
}

/** The minimap: the circuit's outline, a dot per kart and a ring on the player. */
export function drawMinimap(ctx, world, x, y, width, height, u) {
  band(ctx, x, y, width, height);
  hudText(ctx, 'MINIMAP', x + 14 * u, y + 24 * u, 32 * u, '#8ef0ff');
  const mapX = x + 12 * u;
  const mapY = y + 40 * u;
  const mapW = width - 24 * u;
  const mapH = height - 52 * u;
  const track = world.track;
  const points = thumbnailOutline(track, mapW, mapH);
  ctx.save();
  ctx.translate(mapX, mapY);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 0, mapW, mapH);
  ctx.strokeStyle = track.palette.road;
  ctx.lineWidth = 9 * u;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.strokeStyle = track.palette.curbA;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  const { minX, maxX, minY, maxY } = track.bounds;
  const scale = Math.min((mapW - 12) / (maxX - minX), (mapH - 12) / (maxY - minY));
  const offX = (mapW - (maxX - minX) * scale) / 2 - minX * scale;
  const offY = (mapH - (maxY - minY) * scale) / 2 - minY * scale;
  const startX = track.xs[0] * scale + offX;
  const startY = track.ys[0] * scale + offY;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(startX - 3 * u, startY - 6 * u, 6 * u, 12 * u);
  for (let i = 0; i < world.karts.length; i += 1) {
    const kart = world.karts[i];
    const px = kart.x * scale + offX;
    const py = kart.y * scale + offY;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(px, py, (kart.isPlayer ? 5.5 : 4) * u, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffe94d';
      ctx.lineWidth = 2.5 * u;
      ctx.beginPath();
      ctx.arc(px, py, 9 * u, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The slipstream and paint labels, centred above the pack. */
/** A label on its own dark band, so it never sits on bright ground. */
function labelBand(ctx, text, centerX, y, size, u) {
  const width = textWidth(ctx, text, size) + 26 * u;
  band(ctx, centerX - width / 2, y - size * 0.62, width, size * 1.24, 0.72);
}

export function drawStatusLabels(ctx, world, centerX, top, u, size = 38) {
  const kart = world.player;
  let y = top;
  if (kart.slipstream) {
    labelBand(ctx, 'SLIPSTREAM +50%', centerX, y, size * u, u);
    hudText(ctx, 'SLIPSTREAM +50%', centerX, y, size * u, '#ffe94d', { align: 'center' });
    y += (size + 4) * u;
  }
  if (kart.paintEffect === 'own') {
    labelBand(ctx, 'OWN PAINT +18%', centerX, y, 32 * u, u);
    hudText(ctx, 'OWN PAINT +18%', centerX, y, 32 * u, '#8ef0ff', { align: 'center' });
  } else if (kart.paintEffect === 'rival') {
    labelBand(ctx, 'RIVAL PAINT -28%', centerX, y, 32 * u, u);
    hudText(ctx, 'RIVAL PAINT -28%', centerX, y, 32 * u, '#ff7a8a', { align: 'center' });
  }
}

/** The paint gauge: the drift charge and the paint cells the kart has laid. */
export function drawPaintGauge(ctx, world, centerX, y, u) {
  const kart = world.player;
  const width = 430 * u;
  const height = 62 * u;
  const x = centerX - width / 2;
  band(ctx, x, y, width, height, 0.7);
  hudText(ctx, 'PAINT DRIFT', x + 14 * u, y + 20 * u, 32 * u, '#ffffff');
  hudText(ctx, `${kart.paintCells} CELLS`, x + width - 14 * u, y + 20 * u, 32 * u, '#8ef0ff', { align: 'right' });
  const barX = x + 14 * u;
  const barY = y + 40 * u;
  const barW = width - 28 * u;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX, barY, barW, 12 * u);
  ctx.fillStyle = kart.color;
  ctx.fillRect(barX, barY, barW * kart.driftCharge, 12 * u);
}

/** The ink a rival's cloud leaves on the player's screen. */
export function drawInkOverlay(ctx, world) {
  const kart = world.player;
  if (kart.ink <= 0) return;
  const alpha = Math.min(0.85, kart.ink * 0.7);
  ctx.save();
  ctx.fillStyle = `rgba(38,10,60,${alpha})`;
  for (let blob = 0; blob < 7; blob += 1) {
    const x = world.width * (0.12 + ((blob * 0.137 + 0.05) % 0.8));
    const y = world.height * (0.15 + ((blob * 0.211 + 0.1) % 0.7));
    ctx.beginPath();
    ctx.arc(x, y, world.width * (0.05 + (blob % 3) * 0.02), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The 3, 2, 1 and GO of the countdown, above the pack so the grid stays visible. */
export function drawCountdown(ctx, world) {
  const race = world.race;
  const u = world.width / 1280;
  let label = '';
  if (race.state === 'countdown') {
    label = String(Math.max(1, Math.ceil(race.countdown - 0.9)));
  } else if (race.goTimer > 0) {
    label = 'GO!';
  }
  if (label === '') return;
  const size = 104 * u;
  labelBand(ctx, label, world.width / 2, world.height * 0.17, size, u);
  hudText(ctx, label, world.width / 2, world.height * 0.17, size, label === 'GO!' ? '#8ef0ff' : '#ffe94d', { align: 'center', stroke: 'rgba(5,8,16,0.95)' });
}

/** One small track thumbnail: its own outline and colours, with its circuit number. */
export function drawTrackThumb(ctx, track, x, y, width, height, u, highlighted, numbered = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = track.palette.ground;
  ctx.fillRect(0, 0, width, height);
  const points = thumbnailOutline(track, width, height);
  ctx.strokeStyle = track.palette.road;
  ctx.lineWidth = Math.max(3, 5 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.strokeStyle = track.palette.curbA;
  ctx.lineWidth = Math.max(1.5, 1.6 * u);
  ctx.stroke();
  ctx.strokeStyle = highlighted ? '#ffe94d' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = (highlighted ? 3 : 2) * u;
  ctx.strokeRect(0, 0, width, height);
  if (numbered) hudText(ctx, `${track.circuit}`, x + 5 * u, y + height - 14 * u, 32 * u, '#ffffff');
  ctx.restore();
}

/**
 * The cup and item board: four cups of two circuits with their thumbnails, and the twelve items
 * with their names. `compact` fits it in a card over the race, otherwise it fills a screen.
 */
export function drawSelectPanel(ctx, world, x, y, width, height, u, compact, columns = compact ? 2 : 6) {
  band(ctx, x, y, width, height, compact ? 0.92 : 0.84);
  hudText(ctx, '8 CIRCUITS   4 CUPS   12 ITEMS', x + 14 * u, y + 22 * u, 32 * u, '#8ef0ff');
  const rowHeight = compact ? 34 * u : 58 * u;
  const thumbW = compact ? 96 * u : 138 * u;
  const thumbH = compact ? 30 * u : 44 * u;
  let rowY = y + 40 * u;
  for (let cupIndex = 0; cupIndex < CUPS.length; cupIndex += 1) {
    const cup = CUPS[cupIndex];
    const label = `CUP ${cupIndex + 1} ${cup.name}`;
    hudText(ctx, label, x + 14 * u, rowY + thumbH / 2, 32 * u, cup.color);
    const startX = x + 14 * u + textWidth(ctx, label, 32 * u) + 12 * u;
    for (let slot = 0; slot < cup.tracks.length; slot += 1) {
      const track = world.allTracks[cup.tracks[slot]];
      const thumbX = startX + slot * (thumbW + 8 * u);
      if (Array.isArray(world.thumbHits)) world.thumbHits.push({ track: track.index, x: thumbX, y: rowY, w: thumbW, h: thumbH });
      drawTrackThumb(ctx, track, thumbX, rowY, thumbW, thumbH, u, track.index === world.track.index, !compact);
    }
    rowY += rowHeight;
  }
  const itemTop = rowY + 6 * u;
  const columnWidth = (width - 28 * u) / columns;
  const itemRowHeight = compact ? 29 * u : 46 * u;
  for (let i = 0; i < ITEMS.length; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const ix = x + 14 * u + column * columnWidth;
    const iy = itemTop + row * itemRowHeight;
    drawItemIcon(ctx, ITEMS[i].key, ix + 13 * u, iy + 14 * u, 25 * u);
    hudText(ctx, ITEMS[i].name, ix + 31 * u, iy + 14 * u, 32 * u, '#ffffff');
  }
  return itemTop + Math.ceil(ITEMS.length / columns) * itemRowHeight;
}

/** The title screen: name, the board, the controls and the circuits. */
export function drawTitleScreen(ctx, world) {
  const u = world.width / 1280;
  world.thumbHits = [];
  ctx.save();
  ctx.fillStyle = 'rgba(4,7,16,0.62)';
  ctx.fillRect(0, 0, world.width, world.height);
  hudText(ctx, 'PRISM TIDE KART GRAND PRIX', world.width / 2, 56 * u, 62 * u, '#ffe94d', { align: 'center' });
  hudText(ctx, '8 TRACKS   12 KARTS   12 ITEMS   4 CUPS   PAINT DRIFT', world.width / 2, 102 * u, 32 * u, '#8ef0ff', { align: 'center' });
  const panelX = 22 * u;
  const panelY = 112 * u;
  const panelW = world.width * 0.52;
  const panelH = Math.min(world.height - panelY - 10 * u, 470 * u);
  drawSelectPanel(ctx, world, panelX, panelY, panelW, panelH, u, true, 2);
  const sideX = panelX + panelW + 14 * u;
  const sideW = world.width - sideX - 22 * u;
  band(ctx, sideX, panelY, sideW, panelH);
  hudText(ctx, 'HOW TO RACE', sideX + 14 * u, panelY + 26 * u, 34 * u, '#ffe94d');
  const lines = [
    'ARROWS OR WASD   DRIVE',
    'SHIFT OR LEFT MOUSE   DRIFT',
    'SPACE OR RIGHT MOUSE   ITEM',
    '1 TO 8 OR A CLICK   TRACK',
    'R   RESTART THE RACE',
    'DRIFT PAINTS YOUR COLOUR',
    'DRAFT BEHIND   +50 PERCENT',
  ];
  for (let i = 0; i < lines.length; i += 1) {
    hudText(ctx, lines[i], sideX + 12 * u, panelY + 56 * u + i * 30 * u, 28 * u, '#ffffff');
  }
  const pulse = 0.62 + 0.38 * Math.abs(Math.sin(world.t * 3.4));
  band(ctx, sideX + 10 * u, panelY + panelH - 52 * u, sideW - 20 * u, 44 * u, 0.55);
  ctx.globalAlpha = pulse;
  hudText(ctx, 'PRESS ENTER TO RACE', sideX + sideW / 2, panelY + panelH - 26 * u, 38 * u, '#ffe94d', { align: 'center' });
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The finish banner: the player's place, big, in the frame's clear corner. */
export function drawFinishBanner(ctx, world, x, y, width, u) {
  const place = world.player.place || 1;
  band(ctx, x, y, width, 100 * u, 0.84);
  hudText(ctx, ordinal(place), x + 16 * u, y + 36 * u, 52 * u, '#ffe94d');
  hudText(ctx, `P${place}/${world.karts.length}`, x + width - 16 * u, y + 36 * u, 44 * u, '#8ef0ff', { align: 'right' });
  hudText(ctx, place === 1 ? 'YOU WIN' : 'FINISHED', x + 16 * u, y + 76 * u, 34 * u, '#ffffff');
}

/** The results: podium for the top three, the table for all twelve and the cup standings. */
export function drawResultsPanel(ctx, world, x, y, width, height, u) {
  band(ctx, x, y, width, height, 0.93);
  const track = world.track;
  hudText(ctx, `RESULTS  CUP ${track.cup + 1}  RACE ${world.race.raceInCup} OF 2`, x + 14 * u, y + 22 * u, 30 * u, '#8ef0ff');
  const results = world.race.results;
  const steps = [
    { place: 2, column: 0, h: 46 },
    { place: 1, column: 1, h: 62 },
    { place: 3, column: 2, h: 38 },
  ];
  const stepWidth = (width - 40 * u) / 3;
  const baseY = y + 100 * u;
  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    const entry = results[step.place - 1];
    if (entry === undefined) continue;
    const kart = entry.kart;
    const sx = x + 14 * u + step.column * (stepWidth + 6 * u);
    const sh = step.h * u;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(sx, baseY - sh, stepWidth, sh);
    ctx.fillStyle = kart.color;
    ctx.fillRect(sx, baseY - sh, stepWidth, 6 * u);
    hudText(ctx, ordinal(step.place), sx + 8 * u, baseY - sh + 20 * u, 30 * u, '#ffe94d');
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(sx + stepWidth - 20 * u, baseY - sh + 20 * u, 12 * u, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, `${kart.number}`, sx + stepWidth - 20 * u, baseY - sh + 20 * u, 30 * u, '#101722', { align: 'center' });
  }
  const tableTop = y + 122 * u;
  const columnWidth = (width - 24 * u) / 2;
  for (let i = 0; i < results.length; i += 1) {
    const entry = results[i];
    const column = i < 6 ? 0 : 1;
    const row = i % 6;
    const tx = x + 12 * u + column * columnWidth;
    const ty = tableTop + row * 30 * u;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(tx, ty + 9 * u, columnWidth - 10 * u, 1 * u);
    ctx.fillStyle = entry.kart.color;
    ctx.beginPath();
    ctx.arc(tx + 11 * u, ty - 3 * u, 11 * u, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, `${entry.kart.number}`, tx + 11 * u, ty - 3 * u, 20 * u, '#101722', { align: 'center' });
    hudText(ctx, `${entry.place}`, tx + 28 * u, ty, 30 * u, '#ffe94d');
    hudText(ctx, entry.kart.short, tx + 74 * u, ty, 30 * u, entry.kart.isPlayer ? '#ffe94d' : '#ffffff');
    const points = world.race.points.get(entry.kart.index) ?? 0;
    hudText(ctx, `${points}`, tx + columnWidth - 8 * u, ty, 30 * u, '#8ef0ff', { align: 'right' });
  }
  const cupTop = y + 306 * u;
  hudText(ctx, `CUP ${track.cup + 1} POINTS`, x + 14 * u, cupTop, 30 * u, '#ffe94d');
  const standings = cupStandings(world);
  for (let i = 0; i < Math.min(4, standings.length); i += 1) {
    const row = standings[i];
    hudText(ctx, `#${row.kart.number} ${row.points}`, x + 14 * u + i * 130 * u, cupTop + 28 * u, 30 * u, '#ffffff');
  }
  ctx.globalAlpha = 0.62 + 0.38 * Math.abs(Math.sin(world.t * 3.4));
  hudText(ctx, 'R  RACE AGAIN    ENTER  TITLE', x + 14 * u, y + height - 20 * u, 30 * u, '#ffe94d');
  ctx.globalAlpha = 1;
}

/** A capture-mode caption: plain words saying what the frame shows, on a dark band. */
export function drawCaption(ctx, world, lines) {
  const u = world.width / 1280;
  const height = (lines.length * 32 + 14) * u;
  const y = world.height - height;
  ctx.fillStyle = 'rgba(4,7,16,0.92)';
  ctx.fillRect(0, y, world.width, height);
  ctx.strokeStyle = 'rgba(142,240,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(world.width, y);
  ctx.stroke();
  for (let i = 0; i < lines.length; i += 1) {
    hudText(ctx, lines[i], 14 * u, y + 18 * u + i * 32 * u, 32 * u, '#ffffff');
  }
}

/** The whole HUD for a race frame. */
export function drawHud(ctx, world, options = {}) {
  const u = world.width / 1280;
  const captionLines = options.caption || [];
  const captionHeight = captionLines.length > 0 ? (captionLines.length * 32 + 14) * u : 0;
  const bottom = world.height - captionHeight;
  drawLapBand(ctx, world, 14 * u, 12 * u, u);
  if (options.position !== false) drawPositionBand(ctx, world, world.width - 258 * u, 12 * u, u);
  if (options.items !== false) drawItemSlot(ctx, world, 14 * u, bottom - 118 * u, u);
  if (options.minimap !== false) drawMinimap(ctx, world, world.width - 236 * u, bottom - 176 * u, 222 * u, 164 * u, u);
  drawStatusLabels(ctx, world, options.statusX === undefined ? world.width / 2 : options.statusX, 46 * u, u);
  if (options.gauge !== false) drawPaintGauge(ctx, world, options.gaugeX === undefined ? world.width / 2 : options.gaugeX, bottom - 70 * u, u);
  if (options.order === true) drawOrderPanel(ctx, world, 14 * u, 156 * u, u);
  drawCountdown(ctx, world);
  drawInkOverlay(ctx, world);
  for (let i = 0; i < world.toasts.length; i += 1) {
    hudText(ctx, world.toasts[i].text, world.width / 2, 170 * u + i * 40 * u, 36 * u, '#ffffff', { align: 'center' });
  }
  if (captionLines.length > 0) drawCaption(ctx, world, captionLines);
}

/** The hero frame's HUD: lap and cup top left, position top right, item bottom left, slipstream
 *  across the top. Nothing else, so the drift and the paint are the first thing the eye finds. */
export function drawHeroHud(ctx, world) {
  const u = world.width / 1280;
  drawLapBand(ctx, world, 14 * u, 12 * u, u);
  drawPositionBand(ctx, world, world.width - 258 * u, 12 * u, u);
  drawItemSlot(ctx, world, 14 * u, world.height - 130 * u, u);
  drawStatusLabels(ctx, world, world.width * 0.48, 46 * u, u, 38);
}

/** A compact lap badge, for the frame where the cup board takes the left of the screen. */
export function drawLapBadge(ctx, world, x, y, u) {
  const track = world.track;
  const lap = Math.min(world.player.lap, world.race.lapTotal);
  band(ctx, x, y, 344 * u, 96 * u);
  hudText(ctx, `LAP ${lap}/${world.race.lapTotal}`, x + 16 * u, y + 32 * u, 44 * u, '#ffe94d');
  hudText(ctx, `CUP ${track.cup + 1}/4  CIRC ${track.circuit}/8`, x + 16 * u, y + 70 * u, 32 * u, '#8ef0ff');
}

/** The HUD when a panel covers the left of the frame: lap badge and position at the right. */
export function drawHudCompact(ctx, world, options = {}) {
  const u = world.width / 1280;
  const captionLines = options.caption || [];
  const captionHeight = captionLines.length > 0 ? (captionLines.length * 32 + 14) * u : 0;
  const bottom = world.height - captionHeight;
  drawPositionBand(ctx, world, world.width - 258 * u, 12 * u, u);
  drawLapBadge(ctx, world, world.width - 358 * u, 140 * u, u);
  drawItemSlot(ctx, world, world.width - 418 * u, bottom - 118 * u, u);
  drawStatusLabels(ctx, world, 850 * u, 46 * u, u, 32);
  drawCountdown(ctx, world);
  drawInkOverlay(ctx, world);
  for (let i = 0; i < world.toasts.length; i += 1) {
    hudText(ctx, world.toasts[i].text, world.width / 2, 170 * u + i * 40 * u, 36 * u, '#ffffff', { align: 'center' });
  }
  if (captionLines.length > 0) drawCaption(ctx, world, captionLines);
}
