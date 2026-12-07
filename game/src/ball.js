// 3D ball physics: loft, Magnus curve, turf bounce, goal-post rebounds, net ripple, and motion trail.

import { BALL_CFG, GOAL, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';

export const BALL_EVENT_NONE = 0;
export const BALL_EVENT_POST = 1;
export const BALL_EVENT_NET = 2;

export function createBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rollAngle: 0,
    ownerId: -1,
    lastTouchTeam: -1,
    lastTouchPlayerId: -1,
    isShot: false,
    trail: [],
  };
}

export function resetBall(ball, x = PITCH.cx, y = PITCH.cy) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = -1;
  ball.isShot = false;
  ball.trail.length = 0;
}

export function kickBall(ball, vx, vy, vz, spin, kicker, isShot = false) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spin = spin;
  ball.ownerId = -1;
  ball.isShot = isShot;
  if (kicker) {
    ball.lastTouchTeam = kicker.team;
    ball.lastTouchPlayerId = kicker.id;
  }
}

function collidePost(ball, px, py) {
  if (ball.z > GOAL.crossbarZ + BALL_CFG.radius) return false;
  const dx = ball.x - px;
  const dy = ball.y - py;
  const dist = Math.hypot(dx, dy);
  const minDist = BALL_CFG.radius + GOAL.postRadius;
  if (dist >= minDist || dist === 0) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = px + nx * minDist;
  ball.y = py + ny * minDist;

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.72 * vn * nx;
    ball.vy -= 1.72 * vn * ny;
    ball.vx *= 0.85;
    ball.vy *= 0.85;
    return true;
  }
  return false;
}

function insideGoalMouthY(y) {
  return y > GOAL.top + BALL_CFG.radius * 0.45 && y < GOAL.bottom - BALL_CFG.radius * 0.45;
}

export function stepBall(ball, dt, netState) {
  let events = BALL_EVENT_NONE;

  if (Math.abs(ball.spin) > 0.05 && (ball.vx !== 0 || ball.vy !== 0)) {
    const curveX = -ball.vy * ball.spin * BALL_CFG.spinCurve;
    const curveY = ball.vx * ball.spin * BALL_CFG.spinCurve;
    ball.vx += curveX * dt * 60;
    ball.vy += curveY * dt * 60;
    ball.spin *= Math.pow(0.985, dt * 60);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_CFG.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 48) {
        ball.vz = -ball.vz * BALL_CFG.bounce;
      } else {
        ball.vz = 0;
      }
      ball.vx *= 0.94;
      ball.vy *= 0.94;
    }
    const airFactor = Math.pow(BALL_CFG.airDrag, dt * 60);
    ball.vx *= airFactor;
    ball.vy *= airFactor;
  } else {
    const groundFactor = Math.pow(BALL_CFG.groundFriction, dt * 60);
    ball.vx *= groundFactor;
    ball.vy *= groundFactor;
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 5 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
    ball.isShot = false;
  } else {
    ball.rollAngle += (speed * dt) / BALL_CFG.radius;
  }

  // Goal posts (four corners on the goal lines).
  const posts = [
    [PITCH.left, GOAL.top],
    [PITCH.left, GOAL.bottom],
    [PITCH.right, GOAL.top],
    [PITCH.right, GOAL.bottom],
  ];
  for (const [px, py] of posts) {
    if (collidePost(ball, px, py)) {
      events |= BALL_EVENT_POST;
    }
  }

  // Crossbar rebound if crossing goal line above crossbar height.
  if (insideGoalMouthY(ball.y)) {
    const nearLeftLine = Math.abs(ball.x - PITCH.left) < BALL_CFG.radius + 3;
    const nearRightLine = Math.abs(ball.x - PITCH.right) < BALL_CFG.radius + 3;
    if ((nearLeftLine || nearRightLine) && Math.abs(ball.z - GOAL.crossbarZ) < BALL_CFG.radius + 3) {
      ball.vx = -ball.vx * 0.65;
      ball.vz = Math.abs(ball.vz) * 0.55 + 90;
      events |= BALL_EVENT_POST;
    }
  }

  // Back and side net spring containment when the ball is inside a goal pocket.
  if (ball.x < PITCH.left && insideGoalMouthY(ball.y) && ball.z <= GOAL.crossbarZ + 4) {
    const backX = PITCH.left - GOAL.depth + BALL_CFG.radius;
    if (ball.x < backX) {
      ball.x = backX;
      ball.vx = -ball.vx * 0.22;
      ball.vy *= 0.45;
      netState.leftPulse = Math.min(1.4, netState.leftPulse + 0.9);
      netState.leftHitY = ball.y;
      events |= BALL_EVENT_NET;
    }
    if (ball.y < GOAL.top + BALL_CFG.radius) {
      ball.y = GOAL.top + BALL_CFG.radius;
      ball.vy = Math.abs(ball.vy) * 0.3;
    } else if (ball.y > GOAL.bottom - BALL_CFG.radius) {
      ball.y = GOAL.bottom - BALL_CFG.radius;
      ball.vy = -Math.abs(ball.vy) * 0.3;
    }
  } else if (ball.x > PITCH.right && insideGoalMouthY(ball.y) && ball.z <= GOAL.crossbarZ + 4) {
    const backX = PITCH.right + GOAL.depth - BALL_CFG.radius;
    if (ball.x > backX) {
      ball.x = backX;
      ball.vx = -ball.vx * 0.22;
      ball.vy *= 0.45;
      netState.rightPulse = Math.min(1.4, netState.rightPulse + 0.9);
      netState.rightHitY = ball.y;
      events |= BALL_EVENT_NET;
    }
    if (ball.y < GOAL.top + BALL_CFG.radius) {
      ball.y = GOAL.top + BALL_CFG.radius;
      ball.vy = Math.abs(ball.vy) * 0.3;
    } else if (ball.y > GOAL.bottom - BALL_CFG.radius) {
      ball.y = GOAL.bottom - BALL_CFG.radius;
      ball.vy = -Math.abs(ball.vy) * 0.3;
    }
  }

  // Record trail sample for fast or lofted ball readability.
  if (speed > 130 || ball.z > 8) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, speed, isShot: ball.isShot });
    if (ball.trail.length > BALL_CFG.trailMax) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  return events;
}

export function detectGoalScored(ball) {
  if (!insideGoalMouthY(ball.y) || ball.z > GOAL.crossbarZ) return -1;
  if (ball.x < PITCH.left - BALL_CFG.radius * 0.7) return TEAM_AWAY;
  if (ball.x > PITCH.right + BALL_CFG.radius * 0.7) return TEAM_HOME;
  return -1;
}
