// Volta Strikers — shared constants: pitch geometry, teams, rules, tuning.
// Every number the rest of the game uses lives here, so a balance tweak is one edit.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// HUD strip at the top, then stands, then the pitch, then stands at the bottom.
export const HUD_H = 58;
export const STAND_TOP = 100;
export const STAND_BOTTOM = 668;
export const PITCH_X = 80;
export const PITCH_Y = STAND_TOP;
export const PITCH_W = 1120;
export const PITCH_H = STAND_BOTTOM - STAND_TOP; // 568

// World coordinates run 0..PITCH_W by 0..PITCH_H, same as the pitch on screen.
export const GOAL_MOUTH = 150; // goal mouth height
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const GOAL_Y0 = (PITCH_H - GOAL_MOUTH) / 2;
export const GOAL_Y1 = (PITCH_H + GOAL_MOUTH) / 2;

export const PLAYER_R = 13;
export const BALL_R = 8;

export const MATCH_SECONDS = 180; // 3:00 match clock
export const GOAL_CELEBRATION_SECONDS = 3.2;
export const KICKOFF_COUNTDOWN_SECONDS = 1.6;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'VOLTA',
    short: 'VOL',
    shirt: '#ff5a1f', // ember orange
    shorts: '#1c2733',
    socks: '#ff5a1f',
    trim: '#ffd166',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'AZURE',
    short: 'AZU',
    shirt: '#1f7ae0', // deep blue
    shorts: '#0d1b2e',
    socks: '#1f7ae0',
    trim: '#7dd3fc',
    attacksRight: false,
  },
};

// Formation spots (fractions of the pitch, from the team's own goal) for the 5:
// [goalkeeper, left back, right back, midfielder, striker]
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'keeper' },
  { x: 0.28, y: 0.22, role: 'defender' },
  { x: 0.28, y: 0.78, role: 'defender' },
  { x: 0.52, y: 0.5, role: 'midfielder' },
  { x: 0.74, y: 0.5, role: 'striker' },
];

// Player numbers, in shirt order.
export const SHIRT_NUMBERS = [1, 4, 3, 8, 9];

// Tuning: movement, ball, stamina, shooting.
export const TUNE = {
  playerSpeed: 235,
  sprintSpeed: 325,
  sprintDrain: 34, // stamina per second while sprinting
  staminaRegen: 22, // per second while not sprinting
  staminaMinToSprint: 12,
  accel: 2400,
  friction: 3.2, // player velocity damping
  ballFriction: 1.15, // per second, exponential
  ballStopSpeed: 6,
  passSpeed: 560,
  passLead: 0.35, // seconds of the receiver's motion led by a pass
  shootSpeed: 880,
  shootChargeMax: 0.9, // seconds of hold for a full-power shot
  shotRise: 150, // peak height velocity of a charged shot
  tackleRange: 30,
  tackleCooldown: 0.9,
  keeperSpeed: 250,
  aiReaction: 0.12, // seconds between AI decisions
  aiPassChance: 0.55,
  aiShootRange: 300,
  goalKickSpeed: 420,
};
