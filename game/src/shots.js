// Volta Strikers — shots: deterministic staged scenes for the screenshots.
// Each ?shot= mode poses the match so the screenshot shows the game at its
// best: pitch, goals, both teams, ball, scoreboard and clock, a match that
// can end. Nothing here is random, so every render is identical.

import { PHASE } from './match.js';
import { PITCH_H, PITCH_W } from './config.js';

// Pose the players in a midfield battle: home building an attack on the right.
function posePlay(m) {
  const set = (team, i, fx, fy) => {
    const p = m[team].players[i];
    p.x = fx * PITCH_W; p.y = fy * PITCH_H;
    p.vx = 0; p.vy = 0;
  };
  set('home', 0, 0.06, 0.5); // keeper
  set('home', 1, 0.3, 0.24);
  set('home', 2, 0.32, 0.76);
  set('home', 3, 0.55, 0.42);
  set('home', 4, 0.72, 0.55); // controlled striker, on the ball
  set('away', 0, 0.94, 0.5);
  set('away', 1, 0.68, 0.3);
  set('away', 2, 0.7, 0.74);
  set('away', 3, 0.5, 0.62);
  set('away', 4, 0.4, 0.4);
  m.ball.x = 0.72 * PITCH_W + 18;
  m.ball.y = 0.55 * PITCH_H;
  m.ball.vx = 260; m.ball.vy = -40;
  m.ball.z = 0; m.ball.vz = 0;
  m.ball.lastTouch = m.home.players[4];
  m.controlled = m.home.players[4];
  m.controlled.faceX = 1; m.controlled.faceY = 0;
  m.controlled.stamina = 72;
}

// Pose a goal: the ball inside the right net, scorers jumping, crowd up.
function poseGoal(m) {
  posePlay(m);
  m.ball.x = PITCH_W - 16;
  m.ball.y = PITCH_H / 2 + 12;
  m.ball.vx = 0; m.ball.vy = 0;
  m.ball.z = 0;
  m.home.players[4].x = PITCH_W * 0.82;
  m.home.players[4].y = PITCH_H / 2 - 40;
  m.home.players[3].x = PITCH_W * 0.78;
  m.home.players[3].y = PITCH_H / 2 + 70;
  m.away.players[0].x = PITCH_W * 0.97;
  m.away.players[0].y = PITCH_H / 2 + 60;
}

// Pose the final whistle: players spread out, clock at zero.
function poseEnd(m) {
  posePlay(m);
  m.ball.x = PITCH_W * 0.45;
  m.ball.y = PITCH_H * 0.6;
  m.ball.vx = 0; m.ball.vy = 0;
  m.clock = 0;
}

// Apply a shot mode to a fresh match. Returns true when the mode exists.
export function applyShotMode(m, mode) {
  if (mode === 'start') {
    m.phase = PHASE.TITLE;
    m.phaseTime = 1.2;
    m.scoreHome = 0; m.scoreAway = 0;
    m.clock = 180;
    return true;
  }
  if (mode === 'play') {
    m.phase = PHASE.PLAY;
    m.phaseTime = 40;
    m.scoreHome = 1; m.scoreAway = 0;
    m.clock = 107; // 01:47 on the clock
    posePlay(m);
    return true;
  }
  if (mode === 'goal') {
    m.phase = PHASE.GOAL;
    m.phaseTime = 1.1;
    m.scoreHome = 2; m.scoreAway = 1;
    m.clock = 64; // 01:04
    m.lastScorer = 'home';
    m.goalFlash = 1;
    m.crowdExcite = 1;
    poseGoal(m);
    return true;
  }
  if (mode === 'end') {
    m.phase = PHASE.FULLTIME;
    m.phaseTime = 1.5;
    m.scoreHome = 3; m.scoreAway = 2;
    m.clock = 0;
    m.stats = { passes: 14, shots: 9, tackles: 6, goals: 5 };
    poseEnd(m);
    return true;
  }
  return false;
}
