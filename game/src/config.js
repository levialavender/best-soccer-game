// Tuning constants, dimensions, original team identities, and palette for Floodlight Five.

export const STAGE = { width: 1280, height: 720 };

export const PITCH = {
  left: 118,
  right: 1162,
  top: 116,
  bottom: 626,
  width: 1044,
  height: 510,
  cx: 640,
  cy: 371,
  centerRadius: 72,
  penaltyWidth: 138,
  penaltyHeight: 274,
  goalBoxWidth: 52,
  goalBoxHeight: 170,
  penaltySpotOffset: 98,
  cornerRadius: 16,
};

export const GOAL = {
  depth: 42,
  height: 140,
  top: 371 - 70,
  bottom: 371 + 70,
  crossbarZ: 70,
  postRadius: 5,
};

export const STEP = 1 / 60;
export const MATCH_DURATION = 120;
export const GOAL_CELEBRATION_TIME = 2.4;
export const KICKOFF_READY_TIME = 0.65;
export const RESTART_WAIT_TIME = 0.55;

export const BALL_CFG = {
  radius: 8.5,
  gravity: 650,
  bounce: 0.56,
  groundFriction: 0.985,
  airDrag: 0.996,
  spinCurve: 0.0022,
  passSpeed: 540,
  throughPassSpeed: 620,
  shotMinSpeed: 560,
  shotMaxSpeed: 880,
  shotMinLoft: 145,
  shotMaxLoft: 325,
  trailMax: 18,
};

export const PLAYER_CFG = {
  radius: 13.5,
  baseSpeed: 215,
  sprintSpeed: 318,
  gkSpeed: 272,
  dribbleSpeedFactor: 0.92,
  accel: 1450,
  tackleSpeed: 410,
  tackleDuration: 0.22,
  tackleCooldown: 0.72,
  stunDuration: 0.42,
  controlReach: 24,
};

export const STAMINA_CFG = {
  max: 100,
  sprintDrain: 30,
  tackleCost: 18,
  regenIdle: 28,
  regenJog: 15,
  exhaustedThreshold: 12,
  exhaustedSpeedScale: 0.78,
};

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

export const TEAMS = [
  {
    id: 0,
    code: 'SOL',
    name: 'SOLARIS FC',
    primary: '#e63946',
    secondary: '#9b1c26',
    trim: '#fbbf24',
    gkPrimary: '#84cc16',
    gkTrim: '#1e293b',
    bannerText: '#fff7ed',
    roster: [
      { num: 1, name: 'RUIZ', role: 'GK', skin: '#d99b72', hair: '#1e1b18' },
      { num: 4, name: 'KOVA', role: 'DEF', skin: '#f1c29b', hair: '#4a3222' },
      { num: 7, name: 'SATO', role: 'LM', skin: '#e8b490', hair: '#18181b' },
      { num: 10, name: 'LIMA', role: 'RM', skin: '#a96c45', hair: '#141414' },
      { num: 9, name: 'VERA', role: 'FWD', skin: '#e0a97f', hair: '#6b3a1e' },
    ],
  },
  {
    id: 1,
    code: 'NEB',
    name: 'NEBULA UTD',
    primary: '#2563eb',
    secondary: '#1d4ed8',
    trim: '#38bdf8',
    gkPrimary: '#f59e0b',
    gkTrim: '#0f172a',
    bannerText: '#eff6ff',
    roster: [
      { num: 1, name: 'VANCE', role: 'GK', skin: '#eab892', hair: '#2c221e' },
      { num: 5, name: 'OKAFOR', role: 'DEF', skin: '#7d4a2d', hair: '#111111' },
      { num: 8, name: 'BREN', role: 'LM', skin: '#f0c4a0', hair: '#8b5a2b' },
      { num: 11, name: 'TARIQ', role: 'RM', skin: '#c6885b', hair: '#1a1a1a' },
      { num: 9, name: 'NILS', role: 'FWD', skin: '#f5cfb3', hair: '#c99b49' },
    ],
  },
];

export const COLORS = {
  backdrop: '#070b14',
  stadiumBowl: '#0e1526',
  standsDark: '#131d33',
  turfDark: '#166534',
  turfLight: '#1b7a40',
  turfBorder: '#124e28',
  lineWhite: 'rgba(248, 250, 252, 0.88)',
  hudBg: 'rgba(9, 14, 28, 0.88)',
  hudBorder: 'rgba(148, 163, 184, 0.28)',
  gold: '#fbbf24',
  cyan: '#38bdf8',
  textLight: '#f8fafc',
  textMuted: '#94a3b8',
};

export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO = '"Cascadia Mono", ui-monospace, SFMono-Regular, Consolas, monospace';
