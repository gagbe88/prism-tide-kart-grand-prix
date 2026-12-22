// The race itself: the three lap count, the live order from P1 to P12, the finish line crossing,
// the results table and the cup points that carry from one circuit of a cup to the other. Points
// are 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, so a cup is decided over two races.

import { LAPS_PER_RACE } from './karts-twelve-racers-grid.js';

export const POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];
export const COUNTDOWN_SECONDS = 3.9;
export const GO_SECONDS = 1.1;

/** A race's bookkeeping, fresh for a track. */
export function createRace(world) {
  world.race = {
    state: 'countdown',
    lapTotal: LAPS_PER_RACE,
    countdown: COUNTDOWN_SECONDS,
    goTimer: 0,
    time: 0,
    order: world.karts.slice(),
    finishOrder: [],
    results: [],
    points: new Map(),
    cupPoints: world.cupPoints || new Map(),
    raceInCup: world.raceInCup || 1,
    lastLapShown: 1,
  };
  for (let i = 0; i < world.karts.length; i += 1) {
    const kart = world.karts[i];
    kart.lap = 1;
    kart.progress = kart.s;
    kart.finished = false;
    kart.finishTime = 0;
    kart.place = 0;
  }
  computePositions(world);
  return world.race;
}

/** The kart's distance round the whole race, which is what the order sorts on. */
export function raceProgress(world, kart) {
  if (kart.finished) return 1e9 - kart.place * 1000;
  return (kart.lap - 1) * world.track.length + kart.s;
}

/** Order every kart: finished ones by their finish time, the rest by how far round they are. */
export function computePositions(world) {
  const karts = world.karts;
  for (let i = 0; i < karts.length; i += 1) karts[i].progress = raceProgress(world, karts[i]);
  const order = karts.slice().sort((a, b) => b.progress - a.progress);
  for (let i = 0; i < order.length; i += 1) order[i].position = i + 1;
  world.race.order = order;
  return order;
}

/** The player's place, 1 to 12. */
export function playerPosition(world) {
  return world.player.position || world.karts.length;
}

/** One kart over the line: its place, its time and its cup points are set once. */
export function finishKart(world, kart) {
  if (kart.finished) return;
  const race = world.race;
  kart.finished = true;
  kart.finishTime = race.time;
  race.finishOrder.push(kart);
  kart.place = race.finishOrder.length;
  if (race.finishOrder.length === world.karts.length) race.allFinishedAt = race.time;
  const points = POINTS[kart.place - 1] || 0;
  race.points.set(kart.index, points);
  const cup = race.cupPoints.get(kart.index) || 0;
  race.cupPoints.set(kart.index, cup + points);
  world.cupPoints = race.cupPoints;
  world.bursts.push({ x: kart.x, y: kart.y, life: 0.7, color: kart.color, count: 16 });
}

/** Laps, the order, the finish and the hand-off to the results screen. */
export function updateRace(world, dt) {
  const race = world.race;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.state = 'race';
      race.goTimer = GO_SECONDS;
      race.countdown = 0;
    }
    computePositions(world);
    return;
  }
  race.goTimer = Math.max(0, race.goTimer - dt);
  if (race.state !== 'race') return;
  race.time += dt;
  const length = world.track.length;
  for (let i = 0; i < world.karts.length; i += 1) {
    const kart = world.karts[i];
    if (kart.finished) continue;
    if (kart.prevS > length * 0.72 && kart.s < length * 0.28) {
      kart.lap += 1;
      if (kart.lap > race.lapTotal) {
        finishKart(world, kart);
        if (kart.isPlayer) world.playerFinishAt = race.time;
      } else if (kart.isPlayer) {
        world.toasts.push({ text: `LAP ${Math.min(kart.lap, race.lapTotal)}/${race.lapTotal}`, t: 1.6 });
      }
    }
  }
  computePositions(world);
  if (race.state !== 'race') return;
  const playerDone = world.playerFinishAt !== undefined && race.time - world.playerFinishAt > 1.7;
  const fieldDone = race.allFinishedAt !== undefined && race.time - race.allFinishedAt > 2;
  if (playerDone || fieldDone) {
    race.state = 'results';
    buildResults(world);
  }
}

/** The final table: every kart's place, time and points, the player's marked. */
export function buildResults(world) {
  const race = world.race;
  const finished = race.finishOrder.slice();
  const rest = world.karts.filter((kart) => !kart.finished).sort((a, b) => b.progress - a.progress);
  const table = [];
  for (let i = 0; i < finished.length; i += 1) {
    const kart = finished[i];
    table.push({ place: kart.place, kart, time: kart.finishTime, points: race.points.get(kart.index) || 0 });
  }
  for (let i = 0; i < rest.length; i += 1) {
    const kart = rest[i];
    const place = finished.length + i + 1;
    kart.place = place;
    table.push({ place, kart, time: null, points: 0 });
  }
  race.results = table;
  computePositions(world);
  return table;
}

/** The cup's table after this race: points from this circuit and, if played, the cup's other one. */
export function cupStandings(world) {
  const race = world.race;
  const rows = world.karts.map((kart) => ({
    kart,
    points: race.cupPoints.get(kart.index) || 0,
    racePoints: race.points.get(kart.index) || 0,
  }));
  rows.sort((a, b) => b.points - a.points || b.racePoints - a.racePoints || a.kart.index - b.kart.index);
  return rows;
}

/** A race time as minutes, seconds and hundredths. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.--';
  const whole = Math.floor(seconds);
  const hundredths = Math.floor((seconds - whole) * 100);
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/** The place as an ordinal, for the finish banner. */
export function ordinal(place) {
  const last = place % 100;
  if (last >= 11 && last <= 13) return `${place}TH`;
  const endings = { 1: 'ST', 2: 'ND', 3: 'RD' };
  return `${place}${endings[place % 10] || 'TH'}`;
}
