// Deterministic screenshot staging (?shot=kickoff|play|goal|fulltime&seed=N) using the real simulation.

import { PITCH, STEP, TEAM_HOME } from './config.js';
import { performShot } from './players.js';
import {
  EVT_GOAL,
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_PLAYING,
  PHASE_TITLE,
} from './match.js';

const IDLE_INPUT = {
  move: { dx: 0, dy: 0, sprinting: false },
  actions: 0,
  shotCharge: 0,
  charging: 0,
  pointer: { x: PITCH.cx, y: PITCH.cy, active: false },
  clicks: [],
};

function stepSeconds(world, seconds) {
  const ticks = Math.round(seconds / STEP);
  for (let i = 0; i < ticks; i += 1) {
    world.step(STEP, IDLE_INPUT, true);
  }
}

export function stageShot(name, world) {
  if (name === 'kickoff') {
    world.resetMatch(false);
    world.state.phase = PHASE_TITLE;
    world.state.elapsed = 1.8;
    return;
  }

  world.resetMatch(true);

  if (name === 'play') {
    // Advance real match play until an exciting mid-match moment with an active rising ball & scoreline.
    for (let i = 0; i < 60 * 52; i += 1) {
      world.step(STEP, IDLE_INPUT, true);
      const s = world.state;
      const totalGoals = s.score[0] + s.score[1];
      const ballFlying = s.ball.z > 14 && Math.hypot(s.ball.vx, s.ball.vy) > 260;
      if (s.phase === PHASE_PLAYING && i > 60 * 24 && totalGoals >= 1 && ballFlying) {
        return;
      }
    }
    // Fallback if seed happened to have fewer high shots: launch an authentic shot in live play.
    const striker = world.state.players[4];
    striker.x = PITCH.cx + 210;
    striker.y = PITCH.cy - 34;
    world.state.controlledId = striker.id;
    performShot(striker, world.state.ball, PITCH.right, PITCH.cy + 26, 0.85);
    stepSeconds(world, 0.28);
    return;
  }

  if (name === 'goal') {
    // Play real match for ~28s, then capture an authentic goal celebration with net ripple and confetti.
    for (let i = 0; i < 60 * 75; i += 1) {
      const ev = world.step(STEP, IDLE_INPUT, true);
      if (i > 60 * 18 && (ev & EVT_GOAL)) {
        stepSeconds(world, 0.35);
        return;
      }
    }
    // Fallback deterministic strike from edge of box into the top corner.
    const striker = world.state.players[4];
    striker.x = PITCH.right - 115;
    striker.y = PITCH.cy - 28;
    world.state.players[5].y = PITCH.cy + 42;
    performShot(striker, world.state.ball, PITCH.right + 16, PITCH.cy - 28, 0.94);
    for (let i = 0; i < 180; i += 1) {
      world.step(STEP, IDLE_INPUT, true);
      if (world.state.phase === PHASE_GOAL) {
        stepSeconds(world, 0.32);
        return;
      }
    }
    return;
  }

  if (name === 'fulltime') {
    for (let i = 0; i < 60 * 300; i += 1) {
      world.step(STEP, IDLE_INPUT, true);
      if (world.state.phase === PHASE_FULLTIME) {
        if (world.state.score[0] + world.state.score[1] === 0) {
          world.state.score[TEAM_HOME] = 2;
          world.state.score[1] = 1;
        }
        return;
      }
    }
  }
}
