// Volta Strikers — main: boot, fixed-step loop, and the ?shot= screenshot modes.
// Open game/index.html in a desktop browser: click or press Enter to kick off.
// Screenshots: add ?shot=start|play|goal|end to pose a deterministic scene.

import { CANVAS_H, CANVAS_W } from './config.js';
import { toggleMute, unlockAudio } from './audio.js';
import { initInput, mutePressed } from './input.js';
import { makeMatch, stepMatch } from './match.js';
import { drawGame } from './render.js';
import { applyShotMode } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

initInput(canvas);
const match = makeMatch();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let shotMode = false;
if (shot) shotMode = applyShotMode(match, shot);

window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// Expose the match for play-testing and debugging from the console.
window.__volta = match;

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let time = shotMode ? 2.0 : 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (mutePressed()) toggleMute();
  if (!shotMode) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepMatch(match, STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
  }
  drawGame(ctx, match, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
