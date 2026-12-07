// Every tuning number, colour and team fact in one place. Night Striker plays on a fixed
// 1280x720 logical pitch; the renderer scales it to the window, so no rule below depends on
// the screen size. A match is 120 real seconds, shown as a 90 minute clock.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the stands. Goals sit just outside its left and right edges. */
export const PITCH = { x: 64, y: 72, width: 1152, height: 576 };

/** Goal mouth half height, net depth outside the pitch, and the crossbar height (ball z). */
export const GOAL = { halfHeight: 48, depth: 26, crossbar: 48 };

/** The goalkeeper: dive speed multiplier, reaction delay before a dive, and how close
 * a hard shot must come to be smothered rather than beaten. */
export const KEEPER = { diveSpeed: 0.55, reaction: 0.1, fastTrapRadius: 16 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in a full match; the clock shows it as 90:00. */
export const MATCH_SECONDS = 120;

/** Seconds of the kick-off freeze and of the goal celebration before the next kick-off. */
export const KICKOFF_FREEZE = 1.4;
export const GOAL_CELEBRATION = 3.0;

export const PLAYER = {
  radius: 13,
  speed: 238,
  sprintMultiplier: 1.45,
  dribbleMultiplier: 0.92,
  acceleration: 2400,
  /** Seconds of shoulder-to-shoulder pressing that pops the ball loose. */
  tackleTime: 0.32,
  /** How close a player must be to take a loose ball. */
  pickupRadius: 21,
  staminaDrain: 30,
  staminaRegen: 15,
  staminaRegenMoving: 8,
};

export const BALL = {
  radius: 7,
  friction: 0.7,
  stopSpeed: 12,
  passSpeed: 560,
  shotMinSpeed: 330,
  shotMaxSpeed: 780,
  shotLift: 130,
  gravity: 920,
  /** A ball above this height cannot be trapped. */
  trapHeight: 16,
};

export const TEAMS = {
  ember: {
    key: 'ember',
    name: 'EMBER FC',
    short: 'EMBER',
    colour: '#e8492f',
    dark: '#a92c16',
    trim: '#ffb020',
    attacksRight: true,
  },
  azure: {
    key: 'azure',
    name: 'AZURE FC',
    short: 'AZURE',
    colour: '#2f7fe8',
    dark: '#174a94',
    trim: '#7fd4ff',
    attacksRight: false,
  },
};

/** Squad lists: name, shirt number, role. Index 0 is always the goalkeeper. */
export const SQUADS = {
  ember: [
    ['Bram', 1, 'GK'],
    ['Kito', 4, 'DF'],
    ['Dara', 5, 'DF'],
    ['Raka', 8, 'MF'],
    ['Elang', 9, 'FW'],
  ],
  azure: [
    ['Sven', 1, 'GK'],
    ['Mats', 3, 'DF'],
    ['Iker', 6, 'DF'],
    ['Nico', 7, 'MF'],
    ['Luka', 10, 'FW'],
  ],
};

/**
 * Home spots as fractions across the pitch, from the team's own goal (0) to the
 * opponent's goal (1), and down the pitch (0 top, 1 bottom). The away team mirrors.
 */
export const FORMATION = [
  { x: 0.04, y: 0.5 },
  { x: 0.24, y: 0.26 },
  { x: 0.24, y: 0.74 },
  { x: 0.46, y: 0.5 },
  { x: 0.64, y: 0.5 },
];

export const PALETTE = {
  night: '#070b1d',
  standTop: '#131a33',
  standBottom: '#10162c',
  grassA: '#2f9e44',
  grassB: '#2a8f3d',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  board: '#0d1330',
  boardEdge: '#ffb020',
  text: '#f4f6ff',
  muted: '#9aa5c7',
  gold: '#ffb020',
  confetti: ['#ffb020', '#ff5a3c', '#7fd4ff', '#ffffff', '#8dff6a'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd dots per stand band, and how many confetti pieces a goal throws. */
export const CROWD_COUNT = 520;
export const CONFETTI_COUNT = 130;
