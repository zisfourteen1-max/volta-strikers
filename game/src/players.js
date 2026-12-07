// Volta Strikers — players: the ten footballers, their stamina and their feet.
// A player is a body with a role, a home spot, and a stamina bar that makes
// sprinting a choice: sprint too long and you jog while the other team runs.

import { FORMATION, PITCH_H, PITCH_W, SHIRT_NUMBERS, TEAMS, TUNE } from './config.js';
import { clampPlayerToPitch } from './physics.js';

export function makeTeam(teamKey) {
  const team = TEAMS[teamKey];
  const players = FORMATION.map((spot, i) => {
    const x = team.attacksRight ? spot.x * PITCH_W : (1 - spot.x) * PITCH_W;
    return {
      team: teamKey,
      index: i,
      role: spot.role,
      number: SHIRT_NUMBERS[i],
      homeX: x,
      homeY: spot.y * PITCH_H,
      x, y: spot.y * PITCH_H,
      vx: 0, vy: 0,
      faceX: team.attacksRight ? 1 : -1, faceY: 0,
      stamina: 100,
      sprinting: false,
      tackleTimer: 0,
      hasBall: false,
      speedBoost: 1,
    };
  });
  return { key: teamKey, team, players };
}

export function resetTeamPositions(team, kickoffTeam) {
  for (const p of team.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0; p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.tackleTimer = 0;
  }
  // The kickoff team's striker starts beside the ball.
  if (kickoffTeam === team.key) {
    const striker = team.players[4];
    striker.x = PITCH_W / 2 + (team.team.attacksRight ? -26 : 26);
    striker.y = PITCH_H / 2;
  }
}

// Steer a player toward a target point at up to `speed`, with acceleration.
export function steerPlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx *= Math.exp(-TUNE.friction * dt * 3);
    p.vy *= Math.exp(-TUNE.friction * dt * 3);
    return;
  }
  const want = Math.min(speed, dist * 6);
  const nx = dx / dist, ny = dy / dist;
  p.vx += (nx * want - p.vx) * Math.min(1, TUNE.accel * dt / want);
  p.vy += (ny * want - p.vy) * Math.min(1, TUNE.accel * dt / want);
  if (Math.hypot(p.vx, p.vy) > 30) {
    p.faceX = p.vx / Math.hypot(p.vx, p.vy);
    p.faceY = p.vy / Math.hypot(p.vx, p.vy);
  }
}

// Direct velocity control for the human player: the stick maps to velocity.
export function drivePlayer(p, mx, my, sprint, dt) {
  const wantSprint = sprint && p.stamina > TUNE.staminaMinToSprint;
  const top = (wantSprint ? TUNE.sprintSpeed : TUNE.playerSpeed) * p.speedBoost;
  p.sprinting = wantSprint && (mx !== 0 || my !== 0);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - TUNE.sprintDrain * dt);
  else p.stamina = Math.min(100, p.stamina + TUNE.staminaRegen * dt);
  const k = 1 - Math.exp(-14 * dt);
  p.vx += (mx * top - p.vx) * k;
  p.vy += (my * top - p.vy) * k;
  if (mx !== 0 || my !== 0) { p.faceX = mx; p.faceY = my; }
}

export function stepPlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.exp(-TUNE.friction * dt);
  p.vy *= Math.exp(-TUNE.friction * dt);
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
  clampPlayerToPitch(p);
}

// Distance from a player to the ball, and whether they own it right now.
export function ballDistance(p, ball) {
  return Math.hypot(ball.x - p.x, ball.y - p.y);
}

export function nearestPlayer(players, x, y, exclude) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p === exclude) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Pick the best pass target: a teammate ahead of the passer, in the direction
// the passer is facing or the mouse points, weighted by openness.
export function pickPassTarget(passer, teammates, ball, aimX, aimY) {
  const ax = aimX - passer.x, ay = aimY - passer.y;
  const aimLen = Math.hypot(ax, ay) || 1;
  const axn = ax / aimLen, ayn = ay / aimLen;
  let best = null, bestScore = -Infinity;
  for (const t of teammates) {
    if (t === passer || t.role === 'keeper') continue;
    const dx = t.x - passer.x, dy = t.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const dot = (dx * axn + dy * ayn) / dist; // 1 = straight at the aim
    const score = dot * 2 - dist / 500 + (t.role === 'striker' ? 0.15 : 0);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}
