// Volta Strikers — ai: the nine players nobody is controlling.
// Teammates hold a shape that slides toward the ball; opponents press the
// carrier, cut passing lanes and shoot when they are close. The keeper guards
// the mouth and rushes a loose ball. Decisions tick a few times a second so
// the AI feels deliberate rather than twitchy.

import { GOAL_Y0, GOAL_Y1, PITCH_H, PITCH_W, TUNE } from './config.js';
import { kickBall } from './physics.js';
import { ballDistance, nearestPlayer, pickPassTarget, steerPlayer } from './players.js';

export function makeAiState() {
  return { timer: 0, decisions: new Map() };
}

// Where a player should stand when their team does NOT have the ball:
// their home spot, shifted toward the ball, so the shape breathes with play.
function supportSpot(p, ball, hasPossession) {
  const shift = hasPossession ? 0.34 : 0.18;
  const tx = p.homeX + (ball.x - p.homeX) * shift;
  const ty = p.homeY + (ball.y - p.homeY) * shift;
  return { x: tx, y: ty };
}

function attackGoalX(p) {
  return p.team === 'home' ? PITCH_W : 0;
}

function ownGoalX(p) {
  return p.team === 'home' ? 0 : PITCH_W;
}

// One AI decision tick for a single player. `controlled` is the human player,
// who this module never moves.
export function aiDecide(p, world, dt) {
  const { ball, home, away, controlled } = world;
  if (p === controlled) return;
  const myTeam = p.team === 'home' ? home : away;
  const otherTeam = p.team === 'home' ? away : home;
  const myGoal = attackGoalX(p);
  const dist = ballDistance(p, ball);
  const carrier = ball.lastTouch;
  const weHaveIt = carrier && carrier.team === p.team;
  const theyHaveIt = carrier && carrier.team !== p.team;
  const loose = !carrier || ballDistance(carrier, ball) > 60;

  if (p.role === 'keeper') {
    keeperMove(p, ball, myTeam, ownGoalX(p), dt);
    return;
  }

  // I have the ball: dribble at goal, pass if pressed, shoot if close.
  if (carrier === p) {
    const goalDist = Math.hypot(myGoal - p.x, PITCH_H / 2 - p.y);
    const nearestFoe = nearestPlayer(otherTeam.players, p.x, p.y);
    const pressed = nearestFoe && Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) < 70;
    if (goalDist < TUNE.aiShootRange && Math.abs(p.y - PITCH_H / 2) < 190) {
      shootAtGoal(p, ball, myGoal);
      return;
    }
    if (pressed && Math.random() < TUNE.aiPassChance) {
      const target = pickPassTarget(p, myTeam.players, ball, myGoal, PITCH_H / 2);
      if (target) { passTo(p, ball, target); return; }
    }
    // Dribble toward the goal, veering away from the nearest opponent.
    let tx = myGoal, ty = PITCH_H / 2;
    if (nearestFoe) {
      const away2 = Math.hypot(p.x - nearestFoe.x, p.y - nearestFoe.y) || 1;
      ty += ((p.y - nearestFoe.y) / away2) * 90;
    }
    steerPlayer(p, tx, ty, TUNE.playerSpeed * 0.94, dt);
    return;
  }

  // A teammate has it: offer a run — push up, stay onside of the ball.
  if (weHaveIt) {
    const spot = supportSpot(p, ball, true);
    const ahead = p.team === 'home' ? Math.max(spot.x, ball.x + 40) : Math.min(spot.x, ball.x - 40);
    steerPlayer(p, ahead, spot.y, TUNE.playerSpeed * 0.85, dt);
    return;
  }

  // They have it or it is loose: the closest two press, the rest hold shape.
  const closest = nearestPlayer(myTeam.players.filter((q) => q.role !== 'keeper'), ball.x, ball.y);
  const second = nearestPlayer(
    myTeam.players.filter((q) => q.role !== 'keeper' && q !== closest), ball.x, ball.y,
  );
  if (p === closest) {
    // Press the ball, but stay goal-side: approach from the goal side.
    const gx = ownGoalX(p);
    const px = ball.x + (gx - ball.x) * 0.06;
    steerPlayer(p, px, ball.y, TUNE.sprintSpeed * 0.92, dt);
    tryTackle(p, ball, world);
  } else if (p === second && loose) {
    steerPlayer(p, ball.x, ball.y, TUNE.playerSpeed, dt);
    tryTackle(p, ball, world);
  } else {
    const spot = supportSpot(p, ball, false);
    steerPlayer(p, spot.x, spot.y, TUNE.playerSpeed * 0.8, dt);
  }
  void theyHaveIt;
}

function tryTackle(p, ball, world) {
  if (p.tackleTimer > 0) return;
  if (ballDistance(p, ball) > 34) return;
  // A tackle pokes the ball loose toward the opponent's goal side.
  const dir = p.team === 'home' ? 1 : -1;
  kickBall(ball, dir * 0.7, (Math.random() - 0.5) * 1.2, 300, 0, p);
  ball.lastTouch = null;
  p.tackleTimer = TUNE.tackleCooldown;
  world.onTackle?.(p);
}

function shootAtGoal(p, ball, goalX) {
  const gy = PITCH_H / 2 + (Math.random() - 0.5) * (GOAL_Y1 - GOAL_Y0) * 0.7;
  const dx = goalX - ball.x, dy = gy - ball.y;
  kickBall(ball, dx, dy, TUNE.shootSpeed * (0.85 + Math.random() * 0.2), 90 + Math.random() * 80, p);
  ball.lastTouch = p;
}

function passTo(p, ball, target) {
  const lead = TUNE.passLead;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - ball.x, dy = ty - ball.y;
  const dist = Math.hypot(dx, dy);
  kickBall(ball, dx, dy, Math.min(TUNE.passSpeed * 1.15, 320 + dist * 0.9), 0, p);
  ball.lastTouch = p;
}

function keeperMove(p, ball, myTeam, goalX, dt) {
  const ballComing = (p.team === 'home' ? ball.vx < -120 : ball.vx > 120);
  const close = Math.abs(ball.x - goalX) < 260;
  const looseNear = ball.lastTouch === null && Math.abs(ball.x - goalX) < 200;
  if ((ballComing && close) || looseNear) {
    // Rush out and smother it.
    steerPlayer(p, ball.x, ball.y, TUNE.keeperSpeed, dt);
    return;
  }
  // Shuffle along the mouth, tracking the ball's angle.
  const guardX = goalX + (p.team === 'home' ? 34 : -34);
  const ty = PITCH_H / 2 + (ball.y - PITCH_H / 2) * 0.28;
  const clampedY = Math.max(GOAL_Y0 + 10, Math.min(GOAL_Y1 - 10, ty));
  steerPlayer(p, guardX, clampedY, TUNE.keeperSpeed * 0.8, dt);
}
