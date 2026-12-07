// The match itself: players, ball, clock, goals and the AI that plays them.
// Everything here is deterministic given the seed: the world never reads
// Math.random or the wall clock, only the seeded generator and fixed steps.
import { FORMATION, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER_NAMES, PLAYER_RADIUS, BALL_RADIUS, TEAMS, TUNING } from './config.js';
import { range } from './random.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

export const EVENT_WHISTLE = 'whistle';
export const EVENT_KICK = 'kick';
export const EVENT_PASS = 'pass';
export const EVENT_GOAL = 'goal';
export const EVENT_BOUNCE = 'bounce';
export const EVENT_FULLTIME = 'fulltime';
export const EVENT_TACKLE = 'tackle';

const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

function goalX(team) {
  // The goal a team defends: Aurora defends the left line, Ember the right.
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a role stands at kickoff, from its own goal line. */
function formationSpot(team, roleIndex) {
  const [fx, fy] = FORMATION[roleIndex];
  const x = team === 'home' ? PITCH.x + fx * PITCH.width : PITCH.x + (1 - fx) * PITCH.width;
  return { x, y: PITCH.y + fy * PITCH.height };
}

function makePlayer(team, roleIndex, random) {
  const spot = formationSpot(team, roleIndex);
  return {
    team,
    role: ROLES[roleIndex],
    roleIndex,
    number: roleIndex + 1,
    name: PLAYER_NAMES[team][roleIndex],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    faceX: TEAMS[team].attack,
    faceY: 0,
    stamina: 100,
    tackleCooldown: 0,
    think: range(random, 0, 0.4),
    targetX: spot.x,
    targetY: spot.y,
  };
}

export function createWorld(random) {
  const world = {
    random,
    time: 0,
    score: { home: 0, away: 0 },
    phase: PHASE_KICKOFF,
    phaseTimer: TUNING.kickoffSeconds,
    kickoffTeam: 'home',
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
    carrier: -1,
    controlled: 4,
    events: [],
    stats: { home: { shots: 0, passes: 0 }, away: { shots: 0, passes: 0 } },
    goalInfo: null,
    confetti: [],
    winner: null,
  };
  for (let i = 0; i < 5; i += 1) world.players.push(makePlayer('home', i, random));
  for (let i = 0; i < 5; i += 1) world.players.push(makePlayer('away', i, random));
  resetPositions(world, 'home');
  return world;
}

function resetPositions(world, kickoffTeam) {
  for (const player of world.players) {
    const spot = formationSpot(player.team, player.roleIndex);
    player.x = spot.x;
    player.y = spot.y;
    // The kickoff forward stands over the ball at the centre spot.
    if (player.team === kickoffTeam && player.role === 'FW') {
      player.x = PITCH.x + PITCH.width / 2;
      player.y = goalCenterY();
    }
    player.vx = 0;
    player.vy = 0;
    player.faceX = TEAMS[player.team].attack;
    player.faceY = 0;
    player.stamina = Math.max(player.stamina, 60);
    player.targetX = spot.x;
    player.targetY = spot.y;
  }
  world.ball.x = PITCH.x + PITCH.width / 2;
  world.ball.y = goalCenterY();
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.carrier = kickoffTeam === 'home' ? 4 : 9;
  world.kickoffTeam = kickoffTeam;
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = TUNING.kickoffSeconds;
  world.goalInfo = null;
  world.confetti = [];
  pickControlled(world);
}

/** The human controls the home outfield player nearest the ball. */
function pickControlled(world) {
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < 5; i += 1) {
    if (world.players[i].role === 'GK') continue;
    const d = distance(world.players[i].x, world.players[i].y, world.ball.x, world.ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  world.controlled = best;
}

function teamHasBall(world, team) {
  return world.carrier >= 0 && world.players[world.carrier].team === team;
}

function movePlayer(player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
    return;
  }
  const wantSprint = sprint && player.stamina > 12 && d > 60;
  const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  const staminaFactor = 0.75 + (player.stamina / 100) * 0.25;
  const targetVx = (dx / d) * speed * staminaFactor;
  const targetVy = (dy / d) * speed * staminaFactor;
  const blend = Math.min(1, (TUNING.accel / speed) * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - TUNING.sprintDrain * dt);
  else player.stamina = Math.min(100, player.stamina + TUNING.staminaRegen * dt);
  player.faceX = dx / d;
  player.faceY = dy / d;
}

function integratePlayer(player, dt) {
  player.x = clamp(player.x + player.vx * dt, PITCH.x - GOAL_DEPTH, PITCH.x + PITCH.width + GOAL_DEPTH);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 14, PITCH.y + PITCH.height + 14);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
}

/** A pass to the teammate who best advances the attack and is open. */
function choosePassTarget(world, passer, toward) {
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'GK');
  if (mates.length === 0) return null;
  const goalX = attackGoalX(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const progress = (mate.x - passer.x) * TEAMS[passer.team].attack;
    const toMate = distance(passer.x, passer.y, mate.x, mate.y);
    if (toMate > TUNING.passRange) continue;
    let openness = 0;
    for (const foe of world.players) {
      if (foe.team === passer.team) continue;
      openness += distance(foe.x, foe.y, mate.x, mate.y);
    }
    let directionScore = 0;
    if (toward) {
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const len = Math.hypot(dx, dy) || 1;
      const tdx = toward.x - passer.x;
      const tdy = toward.y - passer.y;
      const tlen = Math.hypot(tdx, tdy) || 1;
      directionScore = (dx / len) * (tdx / tlen) + (dy / len) * (tdy / tlen);
    }
    const score = progress * 1.6 + openness * 0.12 + directionScore * 260 - Math.abs(mate.y - goalCenterY()) * 0.1;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return mates[0];
  return best;
}

function doPass(world, passer, toward) {
  const target = choosePassTarget(world, passer, toward);
  if (!target) return;
  const leadX = target.x + target.vx * TUNING.passLead;
  const leadY = target.y + target.vy * TUNING.passLead;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(TUNING.passSpeed, 320 + d * 0.9);
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.vz = 70;
  world.carrier = -1;
  world.stats[passer.team].passes += 1;
  world.events.push(EVENT_PASS);
}

function doShoot(world, shooter) {
  const goalX = attackGoalX(shooter.team);
  const aimY = goalCenterY() + range(world.random, -GOAL_MOUTH / 2 + 18, GOAL_MOUTH / 2 - 18);
  const dx = goalX - world.ball.x;
  const dy = aimY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / d) * TUNING.shootSpeed;
  world.ball.vy = (dy / d) * TUNING.shootSpeed;
  world.ball.vz = TUNING.shootRise;
  world.carrier = -1;
  world.stats[shooter.team].shots += 1;
  world.events.push(EVENT_KICK);
}

function spawnConfetti(world, team) {
  const gx = attackGoalX(team);
  const gy = goalCenterY();
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ffffff'];
  for (let i = 0; i < 90; i += 1) {
    world.confetti.push({
      x: gx + range(world.random, -30, 30),
      y: gy + range(world.random, -70, 70),
      vx: range(world.random, -140, 140) * (team === 'home' ? 1 : -1),
      vy: range(world.random, -260, -40),
      life: range(world.random, 0.8, 1.8),
      maxLife: 1.8,
      color: colors[i % colors.length],
      size: range(world.random, 3, 7),
    });
  }
}

function doGoal(world, team) {
  world.score[team] += 1;
  const scorer = world.players[world.carrier >= 0 ? world.carrier : (team === 'home' ? 4 : 9)];
  world.goalInfo = { team, scorer: scorer.name, minute: Math.floor(world.time / 60) + 1 };
  world.phase = PHASE_GOAL;
  world.phaseTimer = TUNING.celebrationSeconds;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  spawnConfetti(world, team);
  world.events.push(EVENT_GOAL);
}

/** Used by the staged goal screenshot: runs the real goal path from a shot. */
export function stageGoal(world, team) {
  world.ball.x = attackGoalX(team) - TEAMS[team].attack * 4;
  world.ball.y = goalCenterY() + 12;
  world.ball.z = 0;
  world.carrier = team === 'home' ? 4 : 9;
  doGoal(world, team);
}

function endMatch(world) {
  world.phase = PHASE_OVER;
  world.phaseTimer = 0;
  world.winner = world.score.home === world.score.away
    ? null
    : world.score.home > world.score.away ? 'home' : 'away';
  world.events.push(EVENT_FULLTIME);
}

function updateBall(world, dt) {
  const ball = world.ball;
  if (world.carrier >= 0) {
    const carrier = world.players[world.carrier];
    ball.x = carrier.x + carrier.faceX * TUNING.dribbleDistance;
    ball.y = carrier.y + carrier.faceY * TUNING.dribbleDistance;
    ball.z = 0;
    ball.vx = carrier.vx;
    ball.vy = carrier.vy;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= TUNING.shotGravity * dt;
  if (ball.z <= 0) {
    if (ball.vz < -120) world.events.push(EVENT_BOUNCE);
    ball.z = 0;
    ball.vz = 0;
  }
  const drag = Math.exp(-TUNING.ballRollDrag * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < TUNING.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Walls bounce, except the goal mouths.
  const inMouth = Math.abs(ball.y - goalCenterY()) < GOAL_MOUTH / 2;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  if (ball.x - BALL_RADIUS < left && !(inMouth && ball.z < 70)) {
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL_RADIUS > right && !(inMouth && ball.z < 70)) {
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // A goal: the ball crosses a line inside the mouth, low enough to count.
  if (ball.z < 70) {
    if (ball.x < left - 4 && inMouth) doGoal(world, 'away');
    else if (ball.x > right + 4 && inMouth) doGoal(world, 'home');
  }
  // A loose ball is picked up by the nearest player who reaches it.
  if (world.phase === PHASE_PLAY && Math.hypot(ball.vx, ball.vy) < 260) {
    let best = null;
    let bestD = 30;
    for (let i = 0; i < world.players.length; i += 1) {
      const p = world.players[i];
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best !== null) {
      world.carrier = best;
      pickControlled(world);
    }
  }
}

function aiThink(world, player, dt) {
  player.think -= dt;
  if (player.think > 0) return;
  player.think = 0.25 + world.random() * 0.25;
  const ball = world.ball;
  const myGoal = goalX(player.team);
  const theirGoal = attackGoalX(player.team);
  const spot = formationSpot(player.team, player.roleIndex);
  const hasBall = world.carrier >= 0 && world.players[world.carrier] === player;
  const weHaveBall = teamHasBall(world, player.team);

  if (player.role === 'GK') {
    // Guard the line, track the ball, and rush a close shot.
    const ballThreat = ball.vx * (player.team === 'home' ? 1 : -1) > 120
      && distance(ball.x, ball.y, myGoal, goalCenterY()) < TUNING.gkRange + 120;
    if (ballThreat) {
      const t = clamp((ball.x - myGoal) / (ball.vx || 1), 0, 0.6);
      player.targetX = myGoal + TEAMS[player.team].attack * 26;
      player.targetY = clamp(ball.y + ball.vy * t, goalCenterY() - GOAL_MOUTH / 2, goalCenterY() + GOAL_MOUTH / 2);
    } else {
      player.targetX = myGoal + TEAMS[player.team].attack * 26;
      player.targetY = clamp(
        goalCenterY() + (ball.y - goalCenterY()) * 0.32,
        goalCenterY() - GOAL_MOUTH / 2 - 10,
        goalCenterY() + GOAL_MOUTH / 2 + 10,
      );
    }
    return;
  }

  if (hasBall) {
    // Dribble upfield, pass when pressed, shoot when in range.
    const goalD = distance(ball.x, ball.y, theirGoal, goalCenterY());
    let nearestFoe = Infinity;
    for (const foe of world.players) {
      if (foe.team !== player.team) nearestFoe = Math.min(nearestFoe, distance(foe.x, foe.y, ball.x, ball.y));
    }
    if (goalD < TUNING.shootRange && world.random() < 0.5) {
      doShoot(world, player);
      return;
    }
    if (nearestFoe < 55 && world.random() < 0.7) {
      doPass(world, player, null);
      return;
    }
    const laneY = goalCenterY() + (player.y - goalCenterY()) * 0.4;
    player.targetX = ball.x + TEAMS[player.team].attack * 190;
    player.targetY = clamp(laneY, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    return;
  }

  if (weHaveBall) {
    // Support: hold a spot upfield of the ball, spread across the pitch.
    const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.28;
    player.targetX = clamp(spot.x + shift + TEAMS[player.team].attack * 40, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    player.targetY = clamp(spot.y + (ball.y - spot.y) * 0.25, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    return;
  }

  // Defending: the nearest outfield player presses the ball, the rest go goal-side.
  let nearest = null;
  let nearestD = Infinity;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate.role === 'GK') continue;
    const d = distance(mate.x, mate.y, ball.x, ball.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = mate;
    }
  }
  if (nearest === player) {
    player.targetX = ball.x;
    player.targetY = ball.y;
  } else {
    const gx = myGoal;
    player.targetX = clamp(ball.x + (gx - ball.x) * 0.32, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    player.targetY = clamp(ball.y + (goalCenterY() - ball.y) * 0.25, PITCH.y + 30, PITCH.y + PITCH.height - 30);
  }
}

function tryTackle(world) {
  if (world.carrier < 0 || world.phase !== PHASE_PLAY) return;
  const carrier = world.players[world.carrier];
  for (const foe of world.players) {
    if (foe.team === carrier.team || foe.tackleCooldown > 0) continue;
    if (distance(foe.x, foe.y, world.ball.x, world.ball.y) < TUNING.tackleRange) {
      world.carrier = world.players.indexOf(foe);
      foe.tackleCooldown = 1.2;
      carrier.tackleCooldown = 0.6;
      world.events.push(EVENT_TACKLE);
      pickControlled(world);
      return;
    }
  }
}

export function reset(world) {
  world.time = 0;
  world.score = { home: 0, away: 0 };
  world.winner = null;
  world.stats = { home: { shots: 0, passes: 0 }, away: { shots: 0, passes: 0 } };
  resetPositions(world, 'home');
}

/** Advance the world one fixed step. `input` is this frame's human input. */
export function step(world, input, dt) {
  world.events.length = 0;

  if (world.phase === PHASE_KICKOFF) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.phase = PHASE_PLAY;
      world.events.push(EVENT_WHISTLE);
    }
    return;
  }

  if (world.phase === PHASE_GOAL) {
    world.phaseTimer -= dt;
    for (const c of world.confetti) {
      c.life -= dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 420 * dt;
    }
    world.confetti = world.confetti.filter((c) => c.life > 0);
    if (world.phaseTimer <= 0) {
      if (world.time >= MATCH_SECONDS) endMatch(world);
      else resetPositions(world, world.goalInfo && world.goalInfo.team === 'home' ? 'away' : 'home');
    }
    return;
  }

  if (world.phase === PHASE_OVER) return;

  // PHASE_PLAY
  world.time += dt;
  const controlled = world.players[world.controlled];

  // Human input on the controlled player.
  if (controlled) {
    const sprint = input.sprint && (input.move.x !== 0 || input.move.y !== 0);
    const speed = sprint && controlled.stamina > 12 ? TUNING.sprintSpeed : TUNING.walkSpeed;
    const staminaFactor = 0.75 + (controlled.stamina / 100) * 0.25;
    const tx = controlled.x + input.move.x * 60;
    const ty = controlled.y + input.move.y * 60;
    if (input.move.x !== 0 || input.move.y !== 0) {
      controlled.faceX = input.move.x;
      controlled.faceY = input.move.y;
    }
    movePlayer(controlled, tx, ty, dt, sprint);
    if (sprint) controlled.stamina = Math.max(0, controlled.stamina - TUNING.sprintDrain * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + TUNING.staminaRegen * dt);
    if (world.carrier === world.controlled) {
      if (input.pass || input.passTarget) doPass(world, controlled, input.passTarget);
      else if (input.shoot) doShoot(world, controlled);
    } else if (input.passTarget) {
      // Off the ball, a click sends the nearest mate a call for the ball.
      controlled.targetX = input.passTarget.x;
      controlled.targetY = input.passTarget.y;
    }
  }

  // AI for everyone else.
  for (let i = 0; i < world.players.length; i += 1) {
    if (i === world.controlled) continue;
    const player = world.players[i];
    aiThink(world, player, dt);
    const sprint = distance(player.x, player.y, player.targetX, player.targetY) > 160;
    movePlayer(player, player.targetX, player.targetY, dt, sprint);
  }

  for (const player of world.players) integratePlayer(player, dt);
  tryTackle(world);
  updateBall(world, dt);

  if (world.phase === PHASE_PLAY && world.time >= MATCH_SECONDS) {
    // The whistle blows at the next stoppage: here, at once, unless a goal
    // celebration is already running (handled in the goal branch above).
    endMatch(world);
  }
}

export function clockText(world) {
  const total = Math.min(Math.floor(world.time), MATCH_SECONDS);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function phaseLabel(world) {
  if (world.phase === PHASE_OVER) return 'FULL TIME';
  if (world.time < 60) return '1ST HALF';
  return '2ND HALF';
}
