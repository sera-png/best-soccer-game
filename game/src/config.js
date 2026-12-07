// Tuning and layout for Aurora Strikers: one place for every number the
// world and the renderer share, so a balance change never drifts apart.
export const VIEW = { width: 1280, height: 800 };
export const HUD_HEIGHT = 64;
export const PITCH = { x: 48, y: 92, width: 1184, height: 668 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;
export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;
export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;

// Teams: Aurora (teal) attacks right, Ember (orange) attacks left.
export const TEAMS = {
  home: {
    name: 'AURORA', short: 'AUR',
    shirt: '#14b8a6', trim: '#ffffff', shorts: '#0b3d3a', socks: '#e8f6f3',
    attack: 1,
  },
  away: {
    name: 'EMBER', short: 'EMB',
    shirt: '#f2542d', trim: '#ffe9a8', shorts: '#3a0d05', socks: '#ffd9c9',
    attack: -1,
  },
};

// Formation spots, as fractions of the pitch, from each team's own goal.
// [x, y] per role: goalkeeper, two defenders, midfielder, forward.
export const FORMATION = [
  [0.05, 0.50],
  [0.24, 0.26],
  [0.24, 0.74],
  [0.46, 0.50],
  [0.66, 0.50],
];

export const PLAYER_NAMES = {
  home: ['A. Vale', 'B. Kaur', 'C. Osei', 'D. Lind', 'E. Maro'],
  away: ['F. Dube', 'G. Sato', 'H. Novak', 'I. Costa', 'J. Reid'],
};

export const TUNING = {
  walkSpeed: 175,
  sprintSpeed: 258,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 15, // stamina per second while not sprinting
  accel: 1400,
  passSpeed: 540,
  passLead: 0.35, // seconds the receiver's run is led by
  shootSpeed: 820,
  shootRise: 260, // vertical speed: a shot climbs, then drops (under the 70px crossbar)
  shotGravity: 950,
  ballRollDrag: 1.35, // per second, exponential
  ballStopSpeed: 12,
  dribbleDistance: 26, // ball sits this far ahead of its carrier
  tackleRange: 30, // a defender this close steals a loose dribble
  gkRange: 190, // goalkeeper reacts to shots inside this range
  shootRange: 340, // AI shoots inside this range of the goal
  passRange: 560,
  celebrationSeconds: 2.4,
  kickoffSeconds: 1.2,
};
