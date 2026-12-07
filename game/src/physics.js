// Volta Strikers — physics: the ball, kicks, tackles and the goal line.
// Plain numbers, no engine: the ball has position, velocity and a height (z) for
// shots that rise, and players push it when they run into it.

import { BALL_R, GOAL_DEPTH, GOAL_Y0, GOAL_Y1, PITCH_H, PITCH_W, PLAYER_R, TUNE } from './config.js';

export function makeBall() {
  return {
    x: PITCH_W / 2, y: PITCH_H / 2,
    vx: 0, vy: 0,
    z: 0, vz: 0, // height above the pitch; a shot rises, then falls back
    lastTouch: null, // the player who last kicked it
    spin: 0,
  };
}

export function resetBall(ball) {
  ball.x = PITCH_W / 2;
  ball.y = PITCH_H / 2;
  ball.vx = 0; ball.vy = 0;
  ball.z = 0; ball.vz = 0;
  ball.lastTouch = null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Kick the ball in a direction (unit vector) at a speed, optionally lifting it.
export function kickBall(ball, dx, dy, speed, rise, kicker) {
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise || 0;
  ball.lastTouch = kicker || null;
}

function clampToPitch(ball) {
  // Top and bottom touchlines: the ball bounces off them.
  if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH_H - BALL_R) { ball.y = PITCH_H - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.55; }
}

// Move the ball one step. Returns 'home' | 'away' when it crosses a goal line
// inside the mouth, or null. A ball above the crossbar (z > 40) sails over.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt; // gravity pulls a rising shot back down
  if (ball.z < 0) { ball.z = 0; ball.vz = 0; }
  const damp = Math.exp(-TUNE.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < TUNE.ballStopSpeed) { ball.vx = 0; ball.vy = 0; }
  ball.spin += ballSpeed(ball) * dt * 0.02;
  clampToPitch(ball);

  const inMouth = ball.y > GOAL_Y0 && ball.y < GOAL_Y1;
  const underBar = ball.z < 42;
  if (ball.x < -BALL_R) {
    if (inMouth && underBar) return 'away'; // away scores in the left goal
    ball.x = -BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.5;
    return 'wall';
  }
  if (ball.x > PITCH_W + BALL_R) {
    if (inMouth && underBar) return 'home'; // home scores in the right goal
    ball.x = PITCH_W + BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.5;
    return 'wall';
  }
  return null;
}

// A player running into a slow ball dribbles it: the ball sticks just ahead
// of the player instead of bouncing away.
export function dribbleBall(ball, player, dt) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const touch = PLAYER_R + BALL_R + 2;
  if (dist > touch || ball.z > 18) return false;
  if (ballSpeed(ball) > 320) return false; // a fast ball is not dribbled, it deflects
  const speed = Math.hypot(player.vx, player.vy);
  if (speed < 20) {
    // Standing on the ball: trap it dead.
    ball.vx *= Math.exp(-8 * dt);
    ball.vy *= Math.exp(-8 * dt);
    return true;
  }
  const nx = player.vx / speed, ny = player.vy / speed;
  ball.x = player.x + nx * touch;
  ball.y = player.y + ny * touch;
  ball.vx = player.vx * 0.96;
  ball.vy = player.vy * 0.96;
  ball.lastTouch = player;
  return true;
}

// Two players cannot overlap: push them apart.
export function separatePlayers(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = PLAYER_R * 2 - 2;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist, ny = dy / dist;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
}

export function clampPlayerToPitch(p) {
  p.x = Math.max(PLAYER_R, Math.min(PITCH_W - PLAYER_R, p.x));
  p.y = Math.max(PLAYER_R, Math.min(PITCH_H - PLAYER_R, p.y));
}

export function goalmouthCenter(teamAttacksRight) {
  return { x: teamAttacksRight ? PITCH_W : 0, y: PITCH_H / 2 };
}

export { GOAL_DEPTH };
