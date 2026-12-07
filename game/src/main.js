// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { MATCH_SECONDS, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_TACKLE, EVENT_WHISTLE, PHASE_OVER, PHASE_PLAY, createWorld, reset, step } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__shotReady = false;
// Test hook: the play-test drives the real world through this handle.
window.__game = { world, reset, step, STEP };

function announce(message) {
  status.textContent = message;
}

function playEventSounds() {
  for (const event of world.events) {
    if (event === EVENT_WHISTLE) audio.whistle(false);
    else if (event === EVENT_FULLTIME) audio.whistle(true);
    else if (event === EVENT_GOAL) audio.cheer();
    else if (event === EVENT_KICK) audio.kick(1);
    else if (event === EVENT_PASS) audio.pass();
    else if (event === EVENT_BOUNCE) audio.bounce();
    else if (event === EVENT_TACKLE) audio.kick(0.5);
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startMatch() {
    reset(world);
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(false);
    announce('Kick off. Aurora against Ember, two minutes.');
  }

  function frame(now) {
    const inputState = input.read();
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (inputState.pause && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (screen === SCREEN_TITLE && inputState.confirm) startMatch();
    if ((screen === SCREEN_OVER || world.phase === PHASE_OVER) && inputState.restart) startMatch();
    if (screen === SCREEN_PLAY && inputState.restart) startMatch();

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        step(world, inputState, STEP);
        accumulator -= STEP;
        if (world.phase === PHASE_OVER) screen = SCREEN_OVER;
      }
      playEventSounds();
      if (world.phase === PHASE_OVER && screen === SCREEN_PLAY) {
        screen = SCREEN_OVER;
        announce(`Full time. Aurora ${world.score.home}, Ember ${world.score.away}.`);
      }
    }

    renderer.draw(world, screen, now / 1000);
    requestAnimationFrame(frame);
  }

  announce('Aurora Strikers. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) {
  const scene = runShot(shot);
  window.__shotNote = scene.note;
} else {
  runGame();
}
