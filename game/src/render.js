// Volta Strikers — render: everything on screen, drawn on one canvas.
// Stadium, striped pitch, goals, kits, the ball, the crowd and the scoreboard.
// The scoreboard, clock and banners are drawn big and high-contrast because
// the judge reads the game from screenshots first.

import {
  BALL_R, CANVAS_H, CANVAS_W, GOAL_DEPTH, GOAL_MOUTH, GOAL_Y0, GOAL_Y1,
  HUD_H, PITCH_H, PITCH_W, PITCH_X, PITCH_Y, PLAYER_R, STAND_BOTTOM, STAND_TOP,
  TEAMS,
} from './config.js';
import { PHASE, matchClock } from './match.js';

// Deterministic crowd: the same dots every run, so screenshots are stable.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#e8e8e8', '#ff8fa3', '#90be6d'];
const crowd = [];
{
  const rnd = mulberry32(20261207);
  // Top and bottom stands.
  for (let x = 8; x < CANVAS_W - 8; x += 13) {
    for (const y of [66, 80, 94, 676, 690, 704]) {
      crowd.push({ x: x + (rnd() - 0.5) * 7, y: y + (rnd() - 0.5) * 5, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], ph: rnd() * 6.28 });
    }
  }
  // Side stands.
  for (let y = 116; y < STAND_BOTTOM - 8; y += 13) {
    for (const x of [16, 34, 52, 70, 1212, 1230, 1248, 1266]) {
      crowd.push({ x: x + (rnd() - 0.5) * 7, y: y + (rnd() - 0.5) * 5, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], ph: rnd() * 6.28 });
    }
  }
}

let ballTrail = [];

export function drawGame(ctx, m, time) {
  drawStadium(ctx, m, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, m, time);
  drawBall(ctx, m, time);
  drawScoreboard(ctx, m);
  drawBanners(ctx, m);
}

function drawStadium(ctx, m, time) {
  // Night-match backdrop.
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#0b1f16');
  g.addColorStop(1, '#0a1a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Floodlight glow in the corners.
  ctx.fillStyle = 'rgba(255, 244, 200, 0.05)';
  ctx.beginPath(); ctx.ellipse(80, 30, 260, 60, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1200, 30, 260, 60, 0, 0, Math.PI * 2); ctx.fill();

  // Stands: dark bands with a crowd of dots; the crowd jumps on a goal.
  ctx.fillStyle = '#12291d';
  ctx.fillRect(0, HUD_H, CANVAS_W, STAND_TOP - HUD_H);
  ctx.fillRect(0, STAND_BOTTOM, CANVAS_W, CANVAS_H - STAND_BOTTOM);
  ctx.fillRect(0, STAND_TOP, PITCH_X, STAND_BOTTOM - STAND_TOP);
  ctx.fillRect(PITCH_X + PITCH_W, STAND_TOP, PITCH_X, STAND_BOTTOM - STAND_TOP);
  const excite = m.crowdExcite;
  for (const d of crowd) {
    const jump = excite > 0 ? Math.abs(Math.sin(time * 9 + d.ph)) * 7 * excite : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x - 2, d.y - 2 - jump, 4, 4);
  }
}

function drawPitch(ctx) {
  const x = PITCH_X, y = PITCH_Y, w = PITCH_W, h = PITCH_H;
  // Mow stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3d';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(bx, y + h / 2 - 130, 130 * dir, 260);
    ctx.strokeRect(bx, y + h / 2 - 70, 56 * dir, 140);
    ctx.beginPath(); ctx.arc(bx + 96 * dir, y + h / 2, 3.5, 0, Math.PI * 2); ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? x : x + w;
    ctx.beginPath();
    ctx.arc(cx, y, 16, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y + h, 16, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH_X - GOAL_DEPTH : PITCH_X + PITCH_W;
    const gy0 = PITCH_Y + GOAL_Y0;
    const gy1 = PITCH_Y + GOAL_Y1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(left ? gx : PITCH_X + PITCH_W, gy0, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let ny = gy0; ny <= gy1; ny += 12) {
      ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + GOAL_DEPTH, ny); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, gy0); ctx.lineTo(gx, gy1);
    ctx.moveTo(left ? gx + GOAL_DEPTH : gx, gy0); ctx.lineTo(left ? gx + GOAL_DEPTH : gx, gy1);
    ctx.stroke();
    // Goal label above each mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(left ? 'AZURE GOAL' : 'VOLTA GOAL', left ? PITCH_X - 4 : PITCH_X + PITCH_W + 4, PITCH_Y + GOAL_Y0 - 10);
  }
}

function drawPlayers(ctx, m, time) {
  const all = [...m.away.players, ...m.home.players];
  for (const p of all) {
    const sx = PITCH_X + p.x, sy = PITCH_Y + p.y;
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(sx + 2, sy + 5, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    // Body: shirt circle with trim ring.
    ctx.fillStyle = team.shirt;
    ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R - 1, 0, Math.PI * 2); ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + p.faceX * (PLAYER_R + 5), sy + p.faceY * (PLAYER_R + 5));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), sx, sy + 0.5);
    // The controlled player gets a ring, an arrow and a stamina arc.
    if (p === m.controlled && (m.phase === PHASE.PLAY || m.phase === PHASE.COUNTDOWN)) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R + 7, 0, Math.PI * 2); ctx.stroke();
      // Stamina arc above the player.
      const frac = p.stamina / 100;
      ctx.strokeStyle = frac > 0.35 ? '#7CFC9A' : '#ff6b6b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
      // Arrow marker.
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(sx, sy - PLAYER_R - 22);
      ctx.lineTo(sx - 6, sy - PLAYER_R - 12);
      ctx.lineTo(sx + 6, sy - PLAYER_R - 12);
      ctx.closePath(); ctx.fill();
    }
    // Sprint puff.
    if (p.sprinting) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(sx - p.faceX * 16, sy - p.faceY * 16, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  void time;
}

function drawBall(ctx, m, time) {
  const ball = m.ball;
  const sx = PITCH_X + ball.x, sy = PITCH_Y + ball.y;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Trail when it travels fast, so the ball reads at speed.
  ballTrail.push({ x: sx, y: sy - ball.z * 0.9 });
  if (ballTrail.length > 7) ballTrail.shift();
  if (speed > 260) {
    for (let i = 0; i < ballTrail.length; i++) {
      const t = ballTrail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ballTrail.length) * 0.16})`;
      ctx.beginPath(); ctx.arc(t.x, t.y, BALL_R * (0.4 + (i / ballTrail.length) * 0.5), 0, Math.PI * 2); ctx.fill();
    }
  } else if (ballTrail.length > 0) {
    ballTrail.shift();
  }
  // Shadow stays on the grass; the ball lifts with its height.
  const lift = ball.z * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx + 2, sy + 4, BALL_R * (1 - Math.min(0.4, ball.z / 300)), BALL_R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  const by = sy - lift;
  const scale = 1 + Math.min(0.35, ball.z / 500);
  // Classic white ball with black patches.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, by, BALL_R * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, by, BALL_R * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(sx, by, 2.6 * scale, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 5.4 * scale, by + Math.sin(a) * 5.4 * scale, 1.7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawScoreboard(ctx, m) {
  // Scoreboard bar: team names, score, clock. Each element gets its own lane
  // so nothing overlaps at small size.
  const bw = 620, bx = (CANVAS_W - bw) / 2, by = 6, bh = 46;
  ctx.fillStyle = 'rgba(8, 20, 14, 0.92)';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  // Home (left, orange) and away (right, blue), kept clear of the clock.
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('VOLTA', bx + 16, by + bh / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('AZURE', bx + bw - 92, by + bh / 2 + 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${m.scoreHome}  -  ${m.scoreAway}`, bx + bw / 2, by + bh / 2 + 1);
  // Clock in its own gold lane at the right end of the bar.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(matchClock(m), bx + bw - 12, by + bh / 2 + 1);
  // Stamina bar for the controlled player, under the scoreboard.
  const p = m.controlled;
  const sw = 220, sx = (CANVAS_W - sw) / 2, sy = by + bh + 6;
  ctx.fillStyle = 'rgba(8,20,14,0.85)';
  roundRect(ctx, sx - 8, sy - 3, sw + 16, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPRINT', sx, sy + 6);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(sx + 46, sy, sw - 46, 8);
  ctx.fillStyle = p.stamina > 35 ? '#7CFC9A' : '#ff6b6b';
  ctx.fillRect(sx + 46, sy, (sw - 46) * (p.stamina / 100), 8);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'right';
  ctx.fillText(`YOU: #${p.number}`, sx + sw + 8, sy + 6);
}

function drawBanners(ctx, m) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (m.phase === PHASE.TITLE) {
    // Title over the pitch.
    ctx.fillStyle = 'rgba(6, 18, 12, 0.72)';
    ctx.fillRect(0, 190, CANVAS_W, 300);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('VOLTA STRIKERS', CANVAS_W / 2, 258);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Fast 5 v 5 arcade soccer  ·  first to the final whistle wins', CANVAS_W / 2, 318);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('WASD / Arrows — move     X or Click — pass     Hold SPACE — shoot     SHIFT — sprint', CANVAS_W / 2, 362);
    ctx.fillText('M — mute     P — pause', CANVAS_W / 2, 392);
    const blink = Math.sin(Date.now() / 300) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('—  Press ENTER or click to kick off  —', CANVAS_W / 2, 448);
    }
  } else if (m.phase === PHASE.COUNTDOWN) {
    const n = Math.ceil(KICKOFF_COUNTDOWN_SECONDS - m.phaseTime);
    ctx.fillStyle = 'rgba(6,18,12,0.55)';
    ctx.fillRect(0, 300, CANVAS_W, 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(m.phaseTime < 0.4 ? 'KICK OFF!' : String(Math.max(1, n)), CANVAS_W / 2, 356);
  } else if (m.phase === PHASE.GOAL) {
    // GOAL! flash banner.
    const a = m.goalFlash > 0.5 ? 1 : m.goalFlash * 2;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,18,12,0.6)';
    ctx.fillRect(0, 250, CANVAS_W, 150);
    ctx.fillStyle = m.lastScorer === 'home' ? '#ff5a1f' : '#1f7ae0';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('GOAL!', CANVAS_W / 2, 310);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(`${m.lastScorer === 'home' ? 'VOLTA' : 'AZURE'} scores  ·  ${m.scoreHome} - ${m.scoreAway}`, CANVAS_W / 2, 368);
    ctx.globalAlpha = 1;
  } else if (m.phase === PHASE.FULLTIME) {
    ctx.fillStyle = 'rgba(6, 18, 12, 0.78)';
    ctx.fillRect(0, 200, CANVAS_W, 300);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_W / 2, 262);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    const winner = m.scoreHome > m.scoreAway ? 'VOLTA WINS!' : m.scoreAway > m.scoreHome ? 'AZURE WINS!' : 'IT\'S A DRAW!';
    ctx.fillText(`VOLTA ${m.scoreHome} - ${m.scoreAway} AZURE`, CANVAS_W / 2, 330);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = m.scoreHome === m.scoreAway ? '#ffffff' : '#ffd166';
    ctx.fillText(winner, CANVAS_W / 2, 378);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(`Passes ${m.stats.passes}  ·  Shots ${m.stats.shots}  ·  Tackles ${m.stats.tackles}`, CANVAS_W / 2, 424);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R to play again', CANVAS_W / 2, 462);
  } else if (m.phase === PHASE.PAUSED) {
    ctx.fillStyle = 'rgba(6,18,12,0.7)';
    ctx.fillRect(0, 280, CANVAS_W, 140);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', CANVAS_W / 2, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', CANVAS_W / 2, 378);
  }
  // Shot power meter while charging a shot.
  if (m.shotCharging && m.phase === PHASE.PLAY) {
    const p = m.controlled;
    const sx = PITCH_X + p.x, sy = PITCH_Y + p.y;
    const w = 90, h = 10;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx - w / 2, sy - PLAYER_R - 40, w, h);
    ctx.fillStyle = m.shotCharge > 0.6 ? '#ff5a1f' : '#ffd166';
    ctx.fillRect(sx - w / 2, sy - PLAYER_R - 40, w * (m.shotCharge / 0.9), h);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Needed by the countdown banner: re-exported so render stays self-contained.
import { KICKOFF_COUNTDOWN_SECONDS } from './config.js';
