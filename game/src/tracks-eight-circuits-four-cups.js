// Eight named circuits, two per cup, four cups. Every circuit is a closed loop built from a
// polar silhouette (radius harmonics plus a stretch) so its shape, width and palette differ, and
// its props follow one theme. Everything here is data plus pure geometry: sampling a loop,
// reading a point at a distance, finding the nearest point to a kart and the turn tightness.
//
// Cup membership is by theme, not by circuit number, so cup 2 really holds circuits 5 and 6:
//   cup 1 PRISM PIER CUP   circuit 1 Prism Pier      circuit 2 Lantern Bay
//   cup 2 WILDWATER CUP    circuit 5 Frostpeak       circuit 6 Jungle Falls
//   cup 3 CORAL COAST CUP  circuit 3 Coral Cove      circuit 4 Ember Coast
//   cup 4 NEON SUNSET CUP  circuit 7 Neon Harbor     circuit 8 Sunset Mesa

export const SAMPLE_STEP = 6;

export const CUPS = [
  { name: 'PRISM PIER', tracks: [0, 1], color: '#35e0ff' },
  { name: 'WILDWATER', tracks: [4, 5], color: '#9bff6b' },
  { name: 'CORAL COAST', tracks: [2, 3], color: '#ff8fa3' },
  { name: 'NEON SUNSET', tracks: [6, 7], color: '#ffb36b' },
];

export const TRACKS = [
  {
    id: 'prism-pier',
    name: 'PRISM PIER',
    cup: 0,
    halfWidth: 98,
    base: 770,
    stretch: [1.24, 0.86],
    harmonics: [[0.17, 2, 0.0], [0.07, 5, 1.1], [0.03, 3, 0.4]],
    palette: { ground: '#12778f', groundAlt: '#1d94ad', road: '#4a5568', curbA: '#ff5f9e', curbB: '#f4fbff', edge: '#082a3a', accent: '#35e0ff', glow: '#8ef6ff' },
    props: ['pylon', 'prism', 'buoy', 'crate'],
    propDensity: 150,
    boxCount: 12,
  },
  {
    id: 'lantern-bay',
    name: 'LANTERN BAY',
    cup: 0,
    halfWidth: 94,
    base: 800,
    stretch: [1.06, 1.0],
    harmonics: [[0.2, 3, 0.55], [0.06, 5, 2.0], [0.03, 2, 0.9]],
    palette: { ground: '#161b36', groundAlt: '#232b52', road: '#3d4358', curbA: '#ffc63a', curbB: '#ff7a2f', edge: '#070a18', accent: '#ffc63a', glow: '#ffd166' },
    props: ['lantern', 'boat', 'pylon', 'pier'],
    propDensity: 140,
    boxCount: 12,
  },
  {
    id: 'coral-cove',
    name: 'CORAL COVE',
    cup: 2,
    halfWidth: 100,
    base: 790,
    stretch: [1.12, 0.96],
    harmonics: [[0.21, 1, 1.15], [0.14, 2, 0.2], [0.05, 4, 1.7]],
    palette: { ground: '#1b9a94', groundAlt: '#37c4b2', road: '#566070', curbA: '#ff7f6b', curbB: '#fff1d0', edge: '#083f47', accent: '#ff8fa3', glow: '#ffc2d1' },
    props: ['coral', 'shell', 'rock', 'fern'],
    propDensity: 150,
    boxCount: 12,
  },
  {
    id: 'ember-coast',
    name: 'EMBER COAST',
    cup: 2,
    halfWidth: 104,
    base: 800,
    stretch: [1.18, 0.9],
    harmonics: [[0.19, 2, 0.25], [0.12, 4, 0.45], [0.04, 6, 1.2]],
    palette: { ground: '#33191d', groundAlt: '#542622', road: '#4a4348', curbA: '#ff8a3d', curbB: '#2b1a1c', edge: '#160809', accent: '#ff5a1f', glow: '#ffa552' },
    props: ['vent', 'rock', 'crystal', 'crate'],
    propDensity: 140,
    boxCount: 12,
  },
  {
    id: 'frostpeak',
    name: 'FROSTPEAK',
    cup: 1,
    halfWidth: 96,
    base: 810,
    stretch: [1.0, 1.04],
    harmonics: [[0.25, 3, 0.15], [0.09, 2, 1.4], [0.04, 6, 0.6]],
    palette: { ground: '#c6e3f3', groundAlt: '#a3cfec', road: '#5b6673', curbA: '#ffffff', curbB: '#3fa9f5', edge: '#2b5f8a', accent: '#8ef0ff', glow: '#d8fbff' },
    props: ['ice', 'pine', 'rock', 'crystal'],
    propDensity: 150,
    boxCount: 12,
  },
  {
    id: 'jungle-falls',
    name: 'JUNGLE FALLS',
    cup: 1,
    halfWidth: 98,
    base: 780,
    stretch: [1.14, 0.95],
    harmonics: [[0.16, 4, 0.1], [0.08, 3, 1.05], [0.02, 7, 2.2]],
    palette: { ground: '#1a5c33', groundAlt: '#277a44', road: '#4f5a4f', curbA: '#ffe94d', curbB: '#f4fbff', edge: '#0a3018', accent: '#9bff6b', glow: '#d3ffb0' },
    props: ['palm', 'fern', 'rock', 'vent'],
    propDensity: 160,
    boxCount: 12,
  },
  {
    id: 'neon-harbor',
    name: 'NEON HARBOR',
    cup: 3,
    halfWidth: 94,
    base: 800,
    stretch: [1.2, 0.9],
    harmonics: [[0.12, 4, 0.8], [0.03, 8, 0.3], [0.03, 2, 1.6]],
    palette: { ground: '#101528', groundAlt: '#1b2244', road: '#3c4257', curbA: '#c56bff', curbB: '#35e0ff', edge: '#060915', accent: '#ff4fd8', glow: '#9be7ff' },
    props: ['sign', 'tower', 'crate', 'pylon'],
    propDensity: 150,
    boxCount: 12,
  },
  {
    id: 'sunset-mesa',
    name: 'SUNSET MESA',
    cup: 3,
    halfWidth: 102,
    base: 790,
    stretch: [1.16, 1.0],
    harmonics: [[0.23, 2, 0.5], [0.11, 3, 2.0], [0.05, 1, 0.2]],
    palette: { ground: '#9c4f2b', groundAlt: '#c4763f', road: '#5a4a45', curbA: '#ffe0a3', curbB: '#ff5f7a', edge: '#3f1a10', accent: '#ffb36b', glow: '#ffd8a8' },
    props: ['mesa', 'cactus', 'rock', 'vent'],
    propDensity: 145,
    boxCount: 12,
  },
];

export const CENTER = [1500, 1150];

/** Mulberry32: the same seed always draws the same sequence, in the browser and in a capture run. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The loop's radius at an angle: base scaled by the sum of its harmonics. */
export function radiusAt(def, theta) {
  let r = 1;
  for (let i = 0; i < def.harmonics.length; i += 1) {
    const [amp, freq, phase] = def.harmonics[i];
    r += amp * Math.cos(freq * theta + phase);
  }
  return def.base * r;
}

/** The loop's raw outline, before arc-length resampling. */
function outlinePoints(def, count) {
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const theta = (i / count) * Math.PI * 2;
    const r = radiusAt(def, theta);
    points.push([
      CENTER[0] + Math.cos(theta) * r * def.stretch[0],
      CENTER[1] + Math.sin(theta) * r * def.stretch[1],
    ]);
  }
  return points;
}

/**
 * Build one circuit: samples evenly spaced by arc length along the closed outline, each with its
 * position, unit tangent, left normal and distance from the start line, plus the bounds, the grid
 * boxes and the themed props. Pure function of the track's own definition.
 */
export function buildTrack(index) {
  const def = TRACKS[index];
  const raw = outlinePoints(def, 1200);
  // Walk the raw outline once to get the length, then resample it at SAMPLE_STEP.
  const cumulative = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cumulative[raw.length];
  const count = Math.max(64, Math.round(length / SAMPLE_STEP));
  const step = length / count;
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  let cursor = 0;
  for (let i = 0; i < count; i += 1) {
    const target = i * step;
    while (cursor < raw.length - 1 && cumulative[cursor + 1] < target) cursor += 1;
    const a = raw[cursor];
    const b = raw[(cursor + 1) % raw.length];
    const span = cumulative[cursor + 1] - cumulative[cursor] || 1;
    const t = (target - cumulative[cursor]) / span;
    xs[i] = a[0] + (b[0] - a[0]) * t;
    ys[i] = a[1] + (b[1] - a[1]) * t;
  }
  const tx = new Float32Array(count);
  const ty = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const prev = (i - 1 + count) % count;
    const next = (i + 1) % count;
    let dx = xs[next] - xs[prev];
    let dy = ys[next] - ys[prev];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    tx[i] = dx;
    ty[i] = dy;
    nx[i] = -dy;
    ny[i] = dx;
    minX = Math.min(minX, xs[i]);
    maxX = Math.max(maxX, xs[i]);
    minY = Math.min(minY, ys[i]);
    maxY = Math.max(maxY, ys[i]);
  }
  const track = {
    index,
    id: def.id,
    name: def.name,
    cup: def.cup,
    circuit: index + 1,
    halfWidth: def.halfWidth,
    palette: def.palette,
    props: def.props,
    boxCount: def.boxCount,
    count,
    step,
    length,
    xs,
    ys,
    tx,
    ty,
    nx,
    ny,
    bounds: { minX, minY, maxX, maxY },
  };
  track.tightestTurn = tightestTurnRadius(track);
  track.props = buildProps(track, def, seededRandom(0x9e37 + index * 7919));
  return track;
}

/** Smallest radius of curvature anywhere on the loop: how tight its tightest corner is. */
export function tightestTurnRadius(track) {
  let tightest = Infinity;
  const span = 6;
  for (let i = 0; i < track.count; i += 1) {
    const a = (i - span + track.count) % track.count;
    const b = (i + span) % track.count;
    const cross = track.tx[a] * track.ty[b] - track.ty[a] * track.tx[b];
    const dot = track.tx[a] * track.tx[b] + track.ty[a] * track.ty[b];
    const angle = Math.abs(Math.atan2(cross, dot));
    if (angle < 1e-6) continue;
    const radius = (span * 2 * track.step) / angle;
    tightest = Math.min(tightest, radius);
  }
  return tightest;
}

/** The sample at a distance along the loop, wrapping at its length. */
export function trackAt(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length;
  const f = wrapped / track.step;
  const i = Math.floor(f) % track.count;
  const j = (i + 1) % track.count;
  const t = f - Math.floor(f);
  return {
    x: track.xs[i] + (track.xs[j] - track.xs[i]) * t,
    y: track.ys[i] + (track.ys[j] - track.ys[i]) * t,
    tx: track.tx[i] + (track.tx[j] - track.tx[i]) * t,
    ty: track.ty[i] + (track.ty[j] - track.ty[i]) * t,
    nx: track.nx[i] + (track.nx[j] - track.nx[i]) * t,
    ny: track.ny[i] + (track.ny[j] - track.ny[i]) * t,
    angle: Math.atan2(track.ty[i], track.tx[i]),
    s: wrapped,
  };
}

/** Turn tightness at a distance along the loop, in radians per 100 units (higher is sharper). */
export function turnAt(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length;
  const i = Math.floor(wrapped / track.step) % track.count;
  const j = (i + 10) % track.count;
  const cross = track.tx[i] * track.ty[j] - track.ty[i] * track.tx[j];
  const dot = track.tx[i] * track.tx[j] + track.ty[i] * track.ty[j];
  return Math.atan2(cross, dot);
}

/**
 * The point on the loop nearest to (x, y), searched around a hint distance so a kart's own last
 * position keeps it cheap. Returns the distance along the loop, how far off the centreline the
 * point is (positive on the left normal) and the gap to the centreline.
 */
export function nearestPoint(track, x, y, hintS = 0) {
  const centre = Math.round(((hintS % track.length) + track.length) % track.length / track.step);
  const window = 42;
  let best = -1;
  let bestGap = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = ((centre + k) % track.count + track.count) % track.count;
    const gap = (x - track.xs[i]) ** 2 + (y - track.ys[i]) ** 2;
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  }
  if (bestGap > 260 * 260) {
    for (let i = 0; i < track.count; i += 1) {
      const gap = (x - track.xs[i]) ** 2 + (y - track.ys[i]) ** 2;
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    }
  }
  const along = (x - track.xs[best]) * track.tx[best] + (y - track.ys[best]) * track.ty[best];
  const lateral = (x - track.xs[best]) * track.nx[best] + (y - track.ys[best]) * track.ny[best];
  return {
    s: (((best * track.step + along) % track.length) + track.length) % track.length,
    lateral,
    gap: Math.abs(lateral),
    index: best,
  };
}

/** Where the grid box for a kart sits: two columns of six, just past the start line, so the first
 * crossing of that line ends lap one. */
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const forward = 120 + row * 78 + column * 26;
  const at = trackAt(track, forward);
  const lateral = column === 0 ? -40 : 40;
  return {
    x: at.x + at.nx * lateral,
    y: at.y + at.ny * lateral,
    angle: at.angle,
    s: at.s,
    lateral,
  };
}

/** Themed scenery: seeded points kept clear of the road, so a track's edges stay readable. */
function buildProps(track, def, random) {
  const props = [];
  const margin = track.halfWidth + 62;
  const { minX, maxX, minY, maxY } = track.bounds;
  let guard = 0;
  while (props.length < def.propDensity && guard < def.propDensity * 30) {
    guard += 1;
    const x = minX - 220 + random() * (maxX - minX + 440);
    const y = minY - 220 + random() * (maxY - minY + 440);
    const near = nearestPoint(track, x, y, random() * track.length);
    if (near.gap < margin) continue;
    const kind = def.props[Math.floor(random() * def.props.length)];
    props.push({
      x,
      y,
      kind,
      size: 0.65 + random() * 0.9,
      angle: random() * Math.PI * 2,
      tint: random(),
    });
  }
  return props;
}

/** A circuit's outline scaled into a small box, for the select panel's thumbnails. */
export function thumbnailOutline(track, width, height) {
  const { minX, maxX, minY, maxY } = track.bounds;
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = Math.min((width - 12) / spanX, (height - 12) / spanY);
  const offX = (width - spanX * scale) / 2 - minX * scale;
  const offY = (height - spanY * scale) / 2 - minY * scale;
  const points = [];
  for (let i = 0; i < track.count; i += 10) {
    points.push([track.xs[i] * scale + offX, track.ys[i] * scale + offY]);
  }
  points.push(points[0]);
  return points;
}
