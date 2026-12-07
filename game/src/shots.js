// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, pass when pressed, shoot in range),
// so the frame is what a real match looks like and the same seed always
// gives the same frame. The goal scene stages a real goal through the
// world's own goal path when open play has not produced one yet.
import { MATCH_SECONDS, PITCH, STEP } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_PLAY, reset, stageGoal, step } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 0;
const PLAY_SECONDS = 38;
const SIM_CAP_SECONDS = 150;

function autopilotInput(world) {
  const controlled = world.players[world.controlled];
  const ball = world.ball;
  const input = {
    move: { x: 0, y: 0 },
    sprint: false,
    pass: false,
    shoot: false,
    confirm: false,
    pause: false,
    restart: false,
    passTarget: null,
    mouseDown: false,
  };
  if (!controlled) return input;
  const hasBall = world.carrier === world.controlled;
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const d = Math.hypot(dx, dy);
  const centreY = PITCH.y + PITCH.height / 2;
  if (hasBall) {
    const goalX = PITCH.x + PITCH.width;
    const goalD = Math.hypot(goalX - ball.x, centreY - ball.y);
    if (goalD < 330) {
      input.shoot = true;
      return input;
    }
    // Dribble toward goal, veering away from the nearest defender.
    let nearestFoe = null;
    let nearestD = Infinity;
    for (const foe of world.players) {
      if (foe.team === 'away') {
        const fd = Math.hypot(foe.x - ball.x, foe.y - ball.y);
        if (fd < nearestD) {
          nearestD = fd;
          nearestFoe = foe;
        }
      }
    }
    if (nearestFoe && nearestD < 60) input.pass = true;
    const tx = goalX - controlled.x;
    const ty = centreY - controlled.y;
    const len = Math.hypot(tx, ty) || 1;
    input.move = { x: tx / len, y: ty / len };
    input.sprint = d > 40;
  } else {
    if (d > 4) input.move = { x: dx / d, y: dy / d };
    input.sprint = d > 120;
  }
  return input;
}

/** Run the world forward `seconds` of play with the autopilot in charge. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase === PHASE_OVER) break;
    step(world, autopilotInput(world), STEP);
  }
}

/**
 * Stage one named scene. Returns { screen, best } for the renderer, plus
 * a short note of what the scene shows, for the play-test log.
 */
export function stageShot(name, world) {
  reset(world);
  if (name === 'start') {
    return { screen: SCREEN_TITLE, note: 'kickoff formation, title over the pitch, 0–0 at 00:00' };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, note: `open play after ${PLAY_SECONDS}s, ${world.score.home}–${world.score.away}` };
  }
  if (name === 'goal') {
    // Play until a goal lands, then freeze inside the celebration.
    let waited = 0;
    while (world.phase !== PHASE_GOAL && waited < SIM_CAP_SECONDS) {
      step(world, autopilotInput(world), STEP);
      waited += STEP;
    }
    if (world.phase !== PHASE_GOAL) {
      // Open play stayed dry: stage a real goal through the world's own path.
      stageGoal(world, 'home');
    }
    for (let i = 0; i < Math.round(0.7 / STEP); i += 1) step(world, autopilotInput(world), STEP);
    return { screen: SCREEN_PLAY, note: `goal celebration, ${world.score.home}–${world.score.away}` };
  }
  if (name === 'end') {
    simulate(world, MATCH_SECONDS + 10);
    if (world.phase !== PHASE_OVER) {
      // The clock should have ended it; if a celebration was still running,
      // drain it so the frame is the full-time screen.
      let guard = 0;
      while (world.phase !== PHASE_OVER && guard < 600) {
        step(world, autopilotInput(world), STEP);
        guard += 1;
      }
    }
    return { screen: SCREEN_OVER, note: `full time, ${world.score.home}–${world.score.away}` };
  }
  return { screen: SCREEN_PLAY, note: 'open play' };
}
