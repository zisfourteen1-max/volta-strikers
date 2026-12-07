// Volta Strikers — match: the state machine of one game.
// title → countdown → play → (goal → countdown) → fulltime. It owns the
// clock, the score, kickoffs and the human player's pass / shoot / sprint.

import {
  GOAL_CELEBRATION_SECONDS, KICKOFF_COUNTDOWN_SECONDS, MATCH_SECONDS,
  PITCH_H, PITCH_W, TUNE,
} from './config.js';
import { playGoal, playKick, playShoot, playWhistle } from './audio.js';
import { aiDecide, makeAiState } from './ai.js';
import { endFrameInput, mousePos, moveVector, mutePressed, passPressed, pausePressed, restartPressed, confirmPressed, shootHeld, sprintHeld } from './input.js';
import { dribbleBall, kickBall, makeBall, resetBall, stepBall } from './physics.js';
import { ballDistance, drivePlayer, makeTeam, nearestPlayer, pickPassTarget, resetTeamPositions, stepPlayer } from './players.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function makeMatch() {
  const home = makeTeam('home');
  const away = makeTeam('away');
  return {
    phase: PHASE.TITLE,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    home, away,
    ball: makeBall(),
    controlled: home.players[4],
    ai: makeAiState(),
    aiTimer: 0,
    lastScorer: null, // 'home' | 'away' | null
    goalFlash: 0,
    crowdExcite: 0,
    shotCharge: 0,
    shotCharging: false,
    kickoffTeam: 'home',
    pausedFrom: PHASE.PLAY,
    message: '',
    messageTime: 0,
    stats: { passes: 0, shots: 0, tackles: 0, goals: 0 },
    onTackle: null,
  };
}

export function resetMatch(m) {
  m.phase = PHASE.TITLE;
  m.phaseTime = 0;
  m.clock = MATCH_SECONDS;
  m.scoreHome = 0;
  m.scoreAway = 0;
  m.lastScorer = null;
  m.goalFlash = 0;
  m.crowdExcite = 0;
  m.shotCharge = 0;
  m.shotCharging = false;
  m.kickoffTeam = 'home';
  resetTeamPositions(m.home, 'home');
  resetTeamPositions(m.away, 'home');
  resetBall(m.ball);
  m.controlled = m.home.players[4];
  m.stats = { passes: 0, shots: 0, tackles: 0, goals: 0 };
}

function startKickoff(m, team) {
  m.kickoffTeam = team;
  resetTeamPositions(m.home, team);
  resetTeamPositions(m.away, team);
  resetBall(m.ball);
  m.controlled = m.home.players[4];
  m.phase = PHASE.COUNTDOWN;
  m.phaseTime = 0;
  m.shotCharge = 0;
  m.shotCharging = false;
}

function startMatch(m) {
  m.scoreHome = 0;
  m.scoreAway = 0;
  m.clock = MATCH_SECONDS;
  m.stats = { passes: 0, shots: 0, tackles: 0, goals: 0 };
  startKickoff(m, 'home');
  playWhistle(false);
}

function endMatch(m) {
  m.phase = PHASE.FULLTIME;
  m.phaseTime = 0;
  playWhistle(true);
  m.crowdExcite = 1;
}

function onGoal(m, team) {
  if (team === 'home') m.scoreHome += 1;
  else m.scoreAway += 1;
  m.lastScorer = team;
  m.stats.goals += 1;
  m.phase = PHASE.GOAL;
  m.phaseTime = 0;
  m.goalFlash = 1;
  m.crowdExcite = 1;
  playGoal();
}

function clockText(m) {
  const t = Math.max(0, m.clock);
  const mm = Math.floor(t / 60);
  const ss = Math.floor(t % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function matchClock(m) {
  return clockText(m);
}

// The human's controlled player: the home outfield player nearest the ball,
// re-picked whenever the ball changes hands.
function refreshControlled(m) {
  const outfield = m.home.players.filter((p) => p.role !== 'keeper');
  const near = nearestPlayer(outfield, m.ball.x, m.ball.y);
  if (near && near !== m.controlled) m.controlled = near;
}

function humanPass(m) {
  const p = m.controlled;
  const ball = m.ball;
  if (ballDistance(p, ball) > 46) return;
  const mouse = mousePos();
  // Mouse aim is in screen space; convert through the pitch offset.
  const aimX = mouse.x - 80;
  const aimY = mouse.y - 100;
  const hasAim = mouse.x > 80 && mouse.x < 1200 && mouse.y > 100 && mouse.y < 668;
  const target = pickPassTarget(
    p, m.home.players, ball,
    hasAim ? aimX : p.x + p.faceX * 300,
    hasAim ? aimY : p.y + p.faceY * 300,
  );
  if (!target) return;
  const lead = TUNE.passLead;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - ball.x, dy = ty - ball.y;
  const dist = Math.hypot(dx, dy);
  kickBall(ball, dx, dy, Math.min(TUNE.passSpeed * 1.15, 320 + dist * 0.9), 0, p);
  ball.lastTouch = p;
  m.stats.passes += 1;
  playKick(0.4);
}

function humanShoot(m, power) {
  const p = m.controlled;
  const ball = m.ball;
  if (ballDistance(p, ball) > 46) return;
  const goalX = PITCH_W;
  const spread = (1 - power) * 60;
  const gy = PITCH_H / 2 + (Math.random() - 0.5) * spread;
  const dx = goalX - ball.x, dy = gy - ball.y;
  const speed = TUNE.shootSpeed * (0.55 + power * 0.55);
  kickBall(ball, dx, dy, speed, TUNE.shotRise * power, p);
  ball.lastTouch = p;
  m.stats.shots += 1;
  playShoot();
}

// One fixed step of the match. Input is read here, AI and physics run here.
export function stepMatch(m, dt) {
  m.phaseTime += dt;
  if (m.goalFlash > 0) m.goalFlash = Math.max(0, m.goalFlash - dt * 0.7);
  if (m.crowdExcite > 0) m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.25);
  if (m.messageTime > 0) m.messageTime -= dt;

  if (mutePressed()) {
    // Handled by main.js through the audio module; kept here so the key is consumed.
  }

  switch (m.phase) {
    case PHASE.TITLE: {
      if (confirmPressed()) startMatch(m);
      idleDrift(m, dt);
      break;
    }
    case PHASE.COUNTDOWN: {
      if (m.phaseTime >= KICKOFF_COUNTDOWN_SECONDS) {
        m.phase = PHASE.PLAY;
        m.phaseTime = 0;
      }
      break;
    }
    case PHASE.PLAY: {
      if (pausePressed()) {
        m.pausedFrom = PHASE.PLAY;
        m.phase = PHASE.PAUSED;
        m.phaseTime = 0;
        break;
      }
      m.clock -= dt;
      if (m.clock <= 0) {
        m.clock = 0;
        endMatch(m);
        break;
      }
      playPhase(m, dt);
      break;
    }
    case PHASE.GOAL: {
      // Players jog back; the ball stays in the net, then kickoff.
      if (m.phaseTime >= GOAL_CELEBRATION_SECONDS) {
        startKickoff(m, m.lastScorer === 'home' ? 'away' : 'home');
      }
      driftPlayers(m, dt);
      break;
    }
    case PHASE.FULLTIME: {
      if (restartPressed()) startMatch(m);
      driftPlayers(m, dt);
      break;
    }
    case PHASE.PAUSED: {
      if (pausePressed() || confirmPressed()) {
        m.phase = m.pausedFrom;
        m.phaseTime = 0;
      }
      break;
    }
  }
  endFrameInput();
}

// Players idle on the title screen: a slow warm-up shuffle.
function idleDrift(m, dt) {
  for (const p of [...m.home.players, ...m.away.players]) {
    const t = m.phaseTime + p.index * 1.7;
    p.x = p.homeX + Math.sin(t * 0.7) * 12;
    p.y = p.homeY + Math.cos(t * 0.9) * 9;
  }
}

function driftPlayers(m, dt) {
  for (const p of [...m.home.players, ...m.away.players]) {
    stepPlayer(p, dt);
    if (m.phase === PHASE.GOAL && p.team === m.lastScorer) {
      // Scorers jump for joy; the rest walk back to their spots.
      p.y += Math.sin(m.phaseTime * 10 + p.index) * 14 * dt;
    }
  }
  stepBall(m.ball, dt);
}

function playPhase(m, dt) {
  const ball = m.ball;
  const world = {
    ball, home: m.home, away: m.away, controlled: m.controlled,
    onTackle: () => { m.stats.tackles += 1; },
  };

  // Human input.
  const p = m.controlled;
  const mv = moveVector();
  drivePlayer(p, mv.x, mv.y, sprintHeld(), dt);
  if (passPressed()) humanPass(m);
  if (shootHeld()) {
    m.shotCharging = true;
    m.shotCharge = Math.min(TUNE.shootChargeMax, m.shotCharge + dt);
  } else if (m.shotCharging) {
    humanShoot(m, m.shotCharge / TUNE.shootChargeMax);
    m.shotCharging = false;
    m.shotCharge = 0;
  }

  // AI ticks a few times a second for every uncontrolled player.
  m.aiTimer -= dt;
  if (m.aiTimer <= 0) {
    m.aiTimer = TUNE.aiReaction;
    for (const q of [...m.home.players, ...m.away.players]) aiDecide(q, world, TUNE.aiReaction);
  }
  // AI steering is continuous: re-apply the last decision each frame by
  // re-running decisions at the frame rate for the ball carrier only.
  for (const q of [...m.home.players, ...m.away.players]) {
    if (q !== m.controlled && ball.lastTouch === q) aiDecide(q, world, dt);
  }

  // Physics.
  for (const q of [...m.home.players, ...m.away.players]) stepPlayer(q, dt);
  separateAll(m);
  dribbleBall(ball, p, dt);
  for (const q of [...m.home.players, ...m.away.players]) {
    if (q !== p) dribbleBall(ball, q, dt);
  }
  const goal = stepBall(ball, dt);
  if (goal === 'home' || goal === 'away') {
    onGoal(m, goal);
    return;
  }
  if (goal === 'wall') playKick(0.15);

  // The ball is loose and slow: whoever is closest owns the next touch.
  if (ball.lastTouch && ballDistance(ball.lastTouch, ball) > 70) ball.lastTouch = null;
  refreshControlled(m);
}

function separateAll(m) {
  const all = [...m.home.players, ...m.away.players];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      // Keep players out of each other's space (physics module's helper).
      const a = all[i], b = all[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 24;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist, ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
