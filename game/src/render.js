// Canvas painting: the pitch, the crowd, the players, the ball and the
// scoreboard. The renderer only reads world state, so a staged scene paints
// exactly what a real match looks like at that moment.
import { GOAL_DEPTH, GOAL_MOUTH, HUD_HEIGHT, PITCH, PLAYER_RADIUS, BALL_RADIUS, TEAMS, VIEW } from './config.js';
import { createRandom, range } from './random.js';
import { PHASE_GOAL, PHASE_KICKOFF, PHASE_OVER, PHASE_PLAY, clockText, phaseLabel } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f4d35e', '#ee964b', '#f95738', '#8ecae6', '#e07a5f', '#90be6d', '#f9c74f', '#ffffff'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  const crowdRandom = createRandom(20261207);
  for (let i = 0; i < 420; i += 1) {
    const side = Math.floor(crowdRandom() * 4);
    let x;
    let y;
    if (side === 0) {
      x = range(crowdRandom, 8, VIEW.width - 8);
      y = range(crowdRandom, HUD_HEIGHT + 4, PITCH.y - 8);
    } else if (side === 1) {
      x = range(crowdRandom, 8, VIEW.width - 8);
      y = range(crowdRandom, PITCH.y + PITCH.height + 8, VIEW.height - 10);
    } else if (side === 2) {
      x = range(crowdRandom, 8, PITCH.x - 8);
      y = range(crowdRandom, PITCH.y, PITCH.y + PITCH.height);
    } else {
      x = range(crowdRandom, PITCH.x + PITCH.width + 8, VIEW.width - 8);
      y = range(crowdRandom, PITCH.y, PITCH.y + PITCH.height);
    }
    crowd.push({
      x, y,
      color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)],
      phase: crowdRandom() * Math.PI * 2,
      size: range(crowdRandom, 2.5, 4.5),
    });
  }

  function drawCrowd(world, now) {
    const excited = world.phase === PHASE_GOAL;
    for (const person of crowd) {
      const jump = excited ? Math.abs(Math.sin(now * 6 + person.phase)) * 7 : Math.sin(now * 1.4 + person.phase) * 0.8;
      ctx.fillStyle = person.color;
      ctx.beginPath();
      ctx.arc(person.x, person.y - jump, person.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    ctx.fillStyle = '#1e7d32';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 12, PITCH.y, PITCH.width / 12, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 168), PITCH.y + 118, 168, PITCH.height - 236);
      ctx.strokeRect(Math.min(x0, x0 + dir * 66), PITCH.y + 224, 66, PITCH.height - 448);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x0 + dir * 118, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x0, cy - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0, cy - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      // Net mesh.
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0 + (GOAL_DEPTH * i) / 4, cy - GOAL_MOUTH / 2);
        ctx.lineTo(x0 + (GOAL_DEPTH * i) / 4, cy + GOAL_MOUTH / 2);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0, cy - GOAL_MOUTH / 2 + (GOAL_MOUTH * i) / 6);
        ctx.lineTo(x0 + GOAL_DEPTH, cy - GOAL_MOUTH / 2 + (GOAL_MOUTH * i) / 6);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(player, world, isControlled) {
    const team = TEAMS[player.team];
    const tired = player.stamina < 30;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_RADIUS * 0.85, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 22);
      ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 12);
      ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 12);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt circle with trim ring, head dot, direction tick.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 4, PLAYER_RADIUS * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(player.x, player.y - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * (PLAYER_RADIUS + 5), player.y + player.faceY * (PLAYER_RADIUS + 5));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 1);
    // Tired players get a small puff marker.
    if (tired) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('…', player.x, player.y - PLAYER_RADIUS - 8);
    }
  }

  function drawBall(world) {
    const ball = world.ball;
    const heightScale = 1 - Math.min(0.45, ball.z / 500);
    // Ground shadow stays where the ball will land.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS * 0.8, BALL_RADIUS * (1 + ball.z / 300), BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS * heightScale + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(ball.x - 2, by - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
    ctx.fill();
    // Motion streak when the ball is flying.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 34, by - (ball.vy / speed) * 34);
      ctx.lineTo(ball.x - (ball.vx / speed) * 8, by - (ball.vy / speed) * 8);
      ctx.stroke();
    }
  }

  function drawScoreboard(world) {
    const w = 560;
    const x = (VIEW.width - w) / 2;
    ctx.fillStyle = 'rgba(10,18,24,0.92)';
    roundRect(ctx, x, 8, w, 48, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, 8, w, 48, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('AURORA', x + 150, 33);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('EMBER', x + w - 150, 33);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${world.score.home}  –  ${world.score.away}`, x + w / 2, 33);
    // Clock chip on the right of the board.
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, x + w + 10, 8, 92, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 24px system-ui, monospace';
    ctx.fillText(clockText(world), x + w + 56, 33);
    // Half label on the left.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(phaseLabel(world), x - 12, 33);
  }

  function drawHud(world, screen) {
    // Bottom hint bar.
    ctx.fillStyle = 'rgba(10,18,24,0.75)';
    ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const controlled = world.players[world.controlled];
    const stamina = controlled ? Math.round(controlled.stamina) : 100;
    ctx.fillText('WASD / arrows move   •   SPACE pass   •   K shoot   •   SHIFT sprint   •   click to pass   •   P pause', 16, VIEW.height - 15);
    // Stamina bar, bottom right.
    ctx.textAlign = 'right';
    ctx.fillText(`STAMINA ${stamina}%`, VIEW.width - 190, VIEW.height - 15);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, VIEW.width - 176, VIEW.height - 22, 160, 12, 6);
    ctx.fill();
    ctx.fillStyle = stamina > 30 ? '#06d6a0' : '#ffd166';
    roundRect(ctx, VIEW.width - 176, VIEW.height - 22, 160 * (stamina / 100), 12, 6);
    ctx.fill();
    if (screen === SCREEN_PLAY && world.phase === PHASE_KICKOFF) {
      banner('KICK OFF', 'Aurora to start — first to the final whistle wins the derby', '#ffffff');
    }
  }

  function banner(big, small, color) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,18,24,0.72)';
    const w = 640;
    roundRect(ctx, (VIEW.width - w) / 2, 300, w, 120, 16);
    ctx.fill();
    ctx.fillStyle = color || '#ffd166';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(big, VIEW.width / 2, 342);
    if (small) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(small, VIEW.width / 2, 388);
    }
  }

  function drawConfetti(world) {
    for (const c of world.confetti) {
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(6,14,18,0.48)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('AURORA STRIKERS', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('A five-a-side derby under the lights — Aurora vs Ember', VIEW.width / 2, 312);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('First to the final whistle. Pass, sprint, shoot — and mind your stamina.', VIEW.width / 2, 348);
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, VIEW.width / 2 - 150, 400, 300, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#06281f';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 429);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD move  •  SPACE pass  •  K shoot  •  SHIFT sprint  •  click pitch to pass', VIEW.width / 2, 492);
  }

  function drawFullTime(world) {
    ctx.fillStyle = 'rgba(6,14,18,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const result = world.winner
      ? `${TEAMS[world.winner].name} WIN${world.winner === 'home' ? '' : 'S'} THE DERBY`
      : 'A DERBY DRAW';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`AURORA ${world.score.home} – ${world.score.away} EMBER`, VIEW.width / 2, 330);
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText(result, VIEW.width / 2, 384);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(
      `Shots ${world.stats.home.shots} – ${world.stats.away.shots}   •   Passes ${world.stats.home.passes} – ${world.stats.away.passes}`,
      VIEW.width / 2, 428,
    );
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, VIEW.width / 2 - 170, 470, 340, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#06281f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW.width / 2, 497);
  }

  /** Paint one frame. `now` is seconds, for the crowd's idle motion. */
  function draw(world, screen, now) {
    ctx.fillStyle = '#0d1b12';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawCrowd(world, now);
    drawPitch();
    drawGoals();
    // Players sorted by y so nearer ones overlap correctly.
    const order = [...world.players].sort((a, b) => a.y - b.y);
    for (const player of order) {
      drawPlayer(player, world, world.players.indexOf(player) === world.controlled && screen === SCREEN_PLAY);
    }
    drawBall(world);
    drawConfetti(world);
    drawScoreboard(world);
    if (world.phase === PHASE_GOAL && world.goalInfo) {
      const team = TEAMS[world.goalInfo.team];
      banner('GOAL!', `${world.goalInfo.scorer} scores for ${team.name} — ${world.score.home}–${world.score.away}`, '#ffd166');
    }
    if (screen === SCREEN_TITLE) drawTitle(world);
    if (screen === SCREEN_OVER || world.phase === PHASE_OVER) drawFullTime(world);
    if (screen === SCREEN_PAUSED) banner('PAUSED', 'Press P to resume', '#ffffff');
    drawHud(world, screen);
  }

  return { draw };
}
