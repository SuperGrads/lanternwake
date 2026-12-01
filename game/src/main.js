// Lanternwake's entry point: sizes the canvas, runs the fixed-step loop, routes keys and clicks to
// the helm, the guns and the screens (title, sea, quay, wreck), and plays the sound of each event.
// With ?shot=<scene> it instead stages one deterministic screenshot frame and stops.
import { STEP } from './config.js';
import { angleDiff } from './geometry.js';
import { createInput } from './input.js';
import { buy, canDock, createVoyage, EVENT, say, sellCargo, stepVoyage } from './voyage.js';
import { PORT, STARBOARD } from './cannons.js';
import { cameraFor, drawFrame } from './render.js';
import { drawQuay, drawTitle, drawWreck } from './screens.js';
import { setMuted, sfxBell, sfxCannon, sfxCoin, sfxDig, sfxFanfare, sfxHit, sfxSink, sfxSplash, startAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

function fit() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fit();
window.addEventListener('resize', fit);

if (params.has('shot')) {
  const scene = stageShot(params.get('shot'), Number(params.get('seed') ?? 7));
  drawScene(scene.voyage, scene.screen, scene.time, scene.aimSide, scene.cam);
  window.__shotReady = true;
} else {
  runGame();
}

function drawScene(v, screen, time, aimSide, shotCam) {
  const w = canvas.width;
  const h = canvas.height;
  // The title frames the Lantern large, low on the left, under the card.
  const zoom = Math.min(w / 1280, h / 800) * 2.1;
  const scale = Math.min(w / 1280, h / 800);
  const cam = screen === 'title' ? { x: v.player.x + (w * 0.24) / zoom, y: v.player.y - (h * 0.17) / zoom, zoom } : shotCam && { ...shotCam, zoom: shotCam.zoom * scale };
  drawFrame(ctx, w, h, v, { time, aimSide, cam, hud: screen === 'sea' || screen === 'quay' || screen === 'wreck' });
  if (screen === 'title') drawTitle(ctx, w, h, time, readBest());
  if (screen === 'quay') return drawQuay(ctx, v, w, h, time);
  if (screen === 'wreck') drawWreck(ctx, v, w, h, time);
  return [];
}

function readBest() {
  try {
    return Number(localStorage.getItem('lanternwake.best') ?? 0);
  } catch {
    return 0;
  }
}

function saveBest(v) {
  try {
    if (v.plunder > readBest()) localStorage.setItem('lanternwake.best', String(v.plunder));
  } catch {
    // Private windows may refuse storage; the best haul is then not kept.
  }
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let v = createVoyage(Date.now() % 100000);
  let time = 0;
  let last = performance.now();
  let acc = 0;
  let aimSide = STARBOARD;
  let muted = false;
  let quayRows = [];
  let wreckClock = 0;

  const begin = () => {
    startAudio();
    v = createVoyage(Date.now() % 100000);
    screen = 'sea';
    status.textContent = 'The Lantern weighs anchor.';
  };

  // Selling may finish a cargo commission: then the fanfare plays over the coins.
  const sold = () => {
    const before = v.commissionIndex;
    if (sellCargo(v) > 0) sfxCoin();
    if (v.commissionIndex > before) sfxFanfare();
  };

  const mouseWorld = () => {
    const cam = cameraFor(v, canvas.width, canvas.height);
    return [(input.mouse.x - canvas.width / 2) / cam.zoom + cam.x, (input.mouse.y - canvas.height / 2) / cam.zoom + cam.y];
  };

  const sideToward = (x, y) => {
    const a = Math.atan2(y - v.player.y, x - v.player.x);
    return angleDiff(v.player.heading, a) < 0 ? PORT : STARBOARD;
  };

  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    let fire = null;

    for (const k of input.takePressed()) {
      if (k === 'm') {
        muted = !muted;
        setMuted(muted);
      }
      if (screen === 'title' || screen === 'wreck') {
        if (k === 'Enter' || k === ' ') begin();
        continue;
      }
      if (screen === 'quay') {
        if (k === 'Escape' || k === 'p') screen = 'sea';
        else if (k === 's') sold();
        else {
          const row = quayRows.find((r) => r.key === k);
          if (row && buy(v, row.id)) sfxCoin();
        }
        continue;
      }
      if (k === 'w' || k === 'ArrowUp') v.player.sail = Math.min(3, v.player.sail + 1);
      if (k === 's' || k === 'ArrowDown') v.player.sail = Math.max(0, v.player.sail - 1);
      if (k === 'q') fire = PORT;
      if (k === 'e') fire = STARBOARD;
      if (k === 'p' && canDock(v)) {
        screen = 'quay';
        v.player.sail = 0;
        say(v, 'Tied up at the Lantern Haven quay.');
      }
    }
    for (const c of input.takeClicks()) {
      startAudio();
      if (screen === 'title' || screen === 'wreck') begin();
      else if (screen === 'quay') {
        const row = quayRows.find((r) => c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h);
        if (row?.id === 'sell') sold();
        else if (row && buy(v, row.id)) sfxCoin();
      } else {
        const [mx, my] = mouseWorld();
        fire = sideToward(mx, my);
      }
    }

    if (screen === 'sea') {
      if (input.mouse.inside) {
        const [mx, my] = mouseWorld();
        aimSide = sideToward(mx, my);
      }
      if (fire) aimSide = fire;
      const rudder = (input.held('d') || input.held('ArrowRight') ? 1 : 0) - (input.held('a') || input.held('ArrowLeft') ? 1 : 0);
      acc += dt;
      let events = 0;
      while (acc >= STEP) {
        acc -= STEP;
        events |= stepVoyage(v, { rudder, sail: v.player.sail, fire, act: input.held('f') });
        fire = null;
      }
      playEvents(events);
      if (v.lost) {
        wreckClock += dt;
        if (wreckClock > 3) {
          screen = 'wreck';
          wreckClock = 0;
          saveBest(v);
        }
      }
    } else if (screen === 'title') {
      // The title sails the Lantern gently on its own.
      v.player.sail = 2;
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        stepVoyage(v, { rudder: Math.sin(time * 0.2) * 0.3, sail: 2, fire: null, act: false });
        v.raiders.length = 0;
        v.spawnClock = 99;
      }
    }

    const rows = drawScene(v, screen, time, aimSide);
    if (screen === 'quay') quayRows = rows;
    requestAnimationFrame(frame);
  };

  const playEvents = (e) => {
    if (e & EVENT.FIRE) sfxCannon(4);
    if (e & EVENT.SPLASH) sfxSplash();
    if (e & EVENT.HIT_THEM) sfxHit(false);
    if (e & EVENT.HIT_US) sfxHit(true);
    if (e & EVENT.COIN) sfxCoin();
    if (e & EVENT.SAIL_HO) sfxBell();
    if (e & (EVENT.SINK | EVENT.LOST)) sfxSink();
    if (e & EVENT.DIG) sfxDig();
    if (e & EVENT.COMMISSION) sfxFanfare();
    if (e & (EVENT.SAIL_HO | EVENT.SINK | EVENT.LOST | EVENT.COMMISSION)) status.textContent = v.log[0]?.text ?? '';
  };

  requestAnimationFrame(frame);
}
