// Prism Tide Kart Grand Prix: the page's entry point. It builds the eight circuits and the world
// they race in, runs the fixed simulation step, draws the world and the HUD, and reads the keyboard
// and the mouse. A capture URL (?shot=cover|title|race|results&seed=7) stages one deterministic frame
// of the same code through screenshots-capture.js and freezes it there.

import { TRACKS, buildTrack, seededRandom } from './tracks-eight-circuits-four-cups.js';
import { startRace, stepWorld, STEP, BASE_ZOOM } from './simulate-race-step.js';
import { drawWorld } from './render-track-world.js';
import { drawHud, drawHudCompact, drawHeroHud, drawTitleScreen, drawResultsPanel, drawFinishBanner, drawSelectPanel } from './render-hud-minimap.js';
import { stageCaptureShot } from './screenshots-capture.js';

/** A world with no race yet: eight circuits built, the title screen up. */
export function createWorld(canvas) {
  const world = {
    canvas,
    ctx: canvas.getContext('2d'),
    width: 1280,
    height: 480,
    dpr: 1,
    allTracks: TRACKS.map((_, index) => buildTrack(index)),
    track: null,
    trackIndex: 0,
    karts: [],
    player: null,
    paint: null,
    boxes: [],
    coins: [],
    effects: [],
    bursts: [],
    sparks: [],
    hits: [],
    boostFlashes: [],
    itemRequests: [],
    toasts: [],
    flash: 0,
    t: 0,
    camera: { x: 1500, y: 1150, zoom: BASE_ZOOM },
    mode: 'title',
    race: null,
    raceInCup: 1,
    cupPoints: new Map(),
    input: { up: false, down: false, left: false, right: false, drift: false, item: false },
    mouseDrift: false,
    rng: seededRandom(12345),
    capture: null,
    frozen: false,
    thumbHits: [],
    showGrid: true,
  };
  world.track = world.allTracks[0];
  startRace(world, 0);
  world.mode = 'title';
  world.race.state = 'countdown';
  world.race.countdown = 4.6;
  world.showGrid = true;
  return world;
}

/** Draw one frame: the world, then the HUD, or the title and the results screens. */
export function renderWorld(world) {
  const ctx = world.ctx;
  const dpr = world.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, world.width, world.height);
  drawWorld(ctx, world);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (world.mode === 'title') {
    drawTitleScreen(ctx, world);
    return;
  }

  const capture = world.capture;
  const caption = capture === null ? [] : capture.caption;
  const u = world.width / 1280;
  const captionHeight = caption.length > 0 ? (caption.length * 32 + 14) * u : 0;
  if (world.mode === 'results') {
    drawHud(ctx, world, { caption, position: false, minimap: false });
    drawFinishBanner(ctx, world, 396 * u, 12 * u, 296 * u, u);
    drawResultsPanel(ctx, world, world.width - 574 * u, 8 * u, 560 * u, world.height - 14 * u - captionHeight, u);
  } else if (capture !== null && capture.layout === 'hero') {
    drawHeroHud(ctx, world);
  } else if (capture !== null && capture.layout === 'compact') {
    drawHudCompact(ctx, world, { caption });
    drawSelectPanel(ctx, world, 14 * u, 8 * u, 628 * u, world.height - captionHeight - 14 * u, u, true);
  } else {
    drawHud(ctx, world, { caption, order: capture !== null && capture.order === true, items: !(capture !== null && capture.order === true), gauge: !(capture !== null && capture.order === true) });
  }
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,233,120,${world.flash * 0.5})`;
    ctx.fillRect(0, 0, world.width, world.height);
  }
}

/** Fit the canvas to the window, one CSS pixel per drawing unit. */
export function resizeWorld(world) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(320, window.innerWidth);
  const height = Math.max(240, window.innerHeight);
  world.width = width;
  world.height = height;
  world.dpr = dpr;
  world.canvas.width = Math.round(width * dpr);
  world.canvas.height = Math.round(height * dpr);
  world.canvas.style.width = `${width}px`;
  world.canvas.style.height = `${height}px`;
}

/** Keyboard and mouse: arrows or WASD to drive, shift or left mouse to drift, space or right mouse for an item. */
function bindInput(world) {
  const keys = new Set();
  const apply = () => {
    world.input.up = keys.has('ArrowUp') || keys.has('KeyW');
    world.input.down = keys.has('ArrowDown') || keys.has('KeyS');
    world.input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    world.input.right = keys.has('ArrowRight') || keys.has('KeyD');
    world.input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || world.mouseDrift;
  };
  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    apply();
    if (event.code === 'Space') {
      event.preventDefault();
      world.input.item = true;
    }
    if (event.code === 'Enter') {
      if (world.mode === 'title') startRace(world, world.trackIndex);
      else if (world.mode === 'results') {
        world.mode = 'title';
        world.race.state = 'countdown';
        world.race.countdown = 4.6;
        world.showGrid = true;
      }
    }
    if (event.code === 'KeyR' && world.mode !== 'title') startRace(world, world.trackIndex);
    if (/^Digit[1-8]$/.test(event.code)) startRace(world, Number(event.code.slice(5)) - 1);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    apply();
  });
  const canvas = world.canvas;
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      world.mouseDrift = true;
      apply();
      if (world.mode === 'title') {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        for (let i = 0; i < world.thumbHits.length; i += 1) {
          const hit = world.thumbHits[i];
          if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
            startRace(world, hit.track);
            break;
          }
        }
      }
    } else if (event.button === 2) {
      world.input.item = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      world.mouseDrift = false;
      apply();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    world.mouseDrift = false;
    apply();
  });
}

/** Read the capture parameters once: ?shot=cover&seed=7 stages a frame and freezes it. */
function captureRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === null) return null;
  const seed = Number(params.get('seed') || '7');
  return { shot, seed: Number.isFinite(seed) ? seed : 7 };
}

/** Boot the game on the page's canvas. */
export function boot() {
  const canvas = document.getElementById('game');
  const world = createWorld(canvas);
  window.__world = world;
  resizeWorld(world);
  bindInput(world);
  window.addEventListener('resize', () => resizeWorld(world));
  const request = captureRequest();
  if (request !== null) {
    world.capture = stageCaptureShot(world, request.shot, request.seed);
    world.frozen = true;
  }
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!world.frozen) {
      accumulator += delta;
      let steps = 0;
      while (accumulator >= STEP && steps < 5) {
        stepWorld(world, STEP);
        accumulator -= STEP;
        steps += 1;
      }
    }
    renderWorld(world);
    if (world.capture !== null && !window.__shotReady) window.__shotReady = true;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
