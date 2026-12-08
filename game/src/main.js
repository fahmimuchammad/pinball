// Midnight Midway — the boot. One job: size the canvas, run the fixed
// timestep loop, and wire input, rules, sound and drawing together. A
// ?shot=name&seed=n URL instead plays one screenshot scene forward from a
// fresh state and renders its frame once, so the shot is a real game frame.

import { VIEW, PHYSICS } from './config.js';
import { newGameState, stepGame } from './state.js';
import { drawGame } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Keep the table's shape on any window: letterbox, never stretch.
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

if (shotName) {
  // Screenshot mode: play the scene forward, draw its frame once, stop.
  const { state } = runShot(shotName, seed);
  drawGame(ctx, state);
  window.__shotReady = true;
  window.__shotState = state;
} else {
  const audio = makeAudio();
  const input = makeInput(canvas);
  const state = newGameState((Math.random() * 0xffffffff) >>> 0);
  // Expose the live state so a play-test (or a debugger) can read it.
  window.__game = state;

  const unlockAudio = () => audio.unlock();
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= PHYSICS.step && steps < 12) {
      const snapshot = input.snapshot();
      stepGame(state, snapshot, PHYSICS.step);
      input.clearEdges();
      accumulator -= PHYSICS.step;
      steps += 1;
      // Play this step's sounds, oldest first.
      for (const name of state.sounds) audio.play(name);
      state.sounds.length = 0;
    }
    if (steps === 12) accumulator = 0; // a long hitch drops time, never spirals
    drawGame(ctx, state);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
