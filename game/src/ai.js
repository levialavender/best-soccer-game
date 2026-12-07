// Tactical 5v5 AI: spacing, triangle support runs, pressing, passing, shooting, and goalkeeper saves.

import { GOAL, PITCH, PLAYER_CFG, TEAM_AWAY, TEAM_HOME } from './config.js';
import {
  attemptTackle,
  findPassTarget,
  movePlayerToward,
  performPass,
  performShot,
  stepStamina,
} from './players.js';

export const AI_EVENT_NONE = 0;
export const AI_EVENT_PASS = 1;
export const AI_EVENT_SHOT = 2;
export const AI_EVENT_TACKLE = 4;
export const AI_EVENT_SAVE = 8;

function getAnchorPosition(player, ball, possessionTeam) {
  const dir = player.team === TEAM_HOME ? 1 : -1;
  const ballProgress = ((ball.x - PITCH.cx) * dir) / (PITCH.width * 0.5);
  const inPossession = possessionTeam === player.team;
  const shiftX = (inPossession ? 120 : -55) + ballProgress * 155;

  const baseOffsets = {
    DEF: { x: -245, y: (ball.y - PITCH.cy) * 0.35 },
    LM: { x: 25, y: -148 + (ball.y - PITCH.cy) * 0.2 },
    RM: { x: 25, y: 148 + (ball.y - PITCH.cy) * 0.2 },
    FWD: { x: 215, y: -(ball.y - PITCH.cy) * 0.25 },
  };

  const offset = baseOffsets[player.role] ?? { x: 0, y: 0 };
  const targetX = PITCH.cx + (offset.x + shiftX) * dir;
  const targetY = PITCH.cy + offset.y;

  return {
    x: Math.max(PITCH.left + 72, Math.min(PITCH.right - 72, targetX)),
    y: Math.max(PITCH.top + 48, Math.min(PITCH.bottom - 48, targetY)),
  };
}

function nearestTeammatesToBall(players, team, ball) {
  const list = [];
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    list.push({ player: p, dist: Math.hypot(p.x - ball.x, p.y - ball.y) });
  }
  list.sort((a, b) => a.dist - b.dist);
  return list.map((entry) => entry.player.id);
}

function hasClearShotLane(shooter, players, goalX, goalY) {
  const dx = goalX - shooter.x;
  const dy = goalY - shooter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 375) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  for (const opp of players) {
    if (opp.team === shooter.team || opp.role === 'GK') continue;
    const ox = opp.x - shooter.x;
    const oy = opp.y - shooter.y;
    const proj = ox * nx + oy * ny;
    if (proj <= 10 || proj >= dist) continue;
    const perp = Math.abs(ox * -ny + oy * nx);
    if (perp < 28) return false;
  }
  return true;
}

function stepGoalkeeper(gk, ball, players, dt) {
  let events = AI_EVENT_NONE;
  if (gk.kickCooldown > 0) gk.kickCooldown = Math.max(0, gk.kickCooldown - dt);
  if (gk.diveTimer > 0) gk.diveTimer = Math.max(0, gk.diveTimer - dt);

  const ownGoalX = gk.team === TEAM_HOME ? PITCH.left + 26 : PITCH.right - 26;
  const attackDir = gk.team === TEAM_HOME ? 1 : -1;

  if (ball.ownerId === gk.id) {
    const forwardTarget = findPassTarget(
      gk,
      players,
      gk.x + attackDir * 240,
      gk.y + (gk.y < PITCH.cy ? 65 : -65),
    );
    performPass(gk, forwardTarget, ball, false);
    return AI_EVENT_PASS;
  }

  // Anticipate incoming ball trajectory along goal line.
  let desiredY = PITCH.cy;
  const ballHeadingHome =
    (gk.team === TEAM_HOME && ball.vx < -140) || (gk.team === TEAM_AWAY && ball.vx > 140);
  if (ballHeadingHome && Math.abs(ball.vx) > 20) {
    const tToLine = Math.max(0, (ownGoalX - ball.x) / ball.vx);
    desiredY = ball.y + ball.vy * Math.min(0.65, tToLine);
  } else {
    desiredY = PITCH.cy + (ball.y - PITCH.cy) * 0.42;
  }
  desiredY = Math.max(GOAL.top + 16, Math.min(GOAL.bottom - 16, desiredY));

  const ballNearBox = Math.abs(ball.x - ownGoalX) < 120 && Math.abs(ball.y - PITCH.cy) < 115;
  const desiredX = ballNearBox && ball.ownerId === -1 ? ball.x : ownGoalX;

  const dx = desiredX - gk.x;
  const dy = desiredY - gk.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 4) {
    const speed = ballHeadingHome ? PLAYER_CFG.gkSpeed * 1.18 : PLAYER_CFG.gkSpeed * 0.92;
    movePlayerToward(gk, (dx / dist) * speed, (dy / dist) * speed, dt);
  } else {
    movePlayerToward(gk, 0, 0, dt);
  }

  // Active shot parry / catch when diving in front of goal mouth.
  const ballDist = Math.hypot(ball.x - gk.x, ball.y - gk.y);
  if (ball.ownerId === -1 && ballDist < PLAYER_CFG.radius + 23 && ball.z < 66 && gk.kickCooldown === 0) {
    if (ball.isShot && Math.hypot(ball.vx, ball.vy) > 320) {
      gk.diveTimer = 0.34;
      gk.kickCooldown = 0.28;
      ball.vx = attackDir * 310;
      ball.vy = (gk.y < PITCH.cy ? -1 : 1) * 210;
      ball.vz = 105;
      ball.isShot = false;
      ball.lastTouchTeam = gk.team;
      ball.lastTouchPlayerId = gk.id;
      events |= AI_EVENT_SAVE;
    } else {
      ball.ownerId = gk.id;
      ball.lastTouchTeam = gk.team;
      ball.lastTouchPlayerId = gk.id;
    }
  }

  gk.facing = gk.team === TEAM_HOME ? 0 : Math.PI;
  return events;
}

export function stepTeamAI(players, ball, controlledId, dt, random, aiControlBoth = false) {
  let events = AI_EVENT_NONE;
  const possessionTeam = ball.ownerId !== -1 ? players[ball.ownerId].team : -1;

  const homePressOrder = nearestTeammatesToBall(players, TEAM_HOME, ball);
  const awayPressOrder = nearestTeammatesToBall(players, TEAM_AWAY, ball);

  for (const p of players) {
    if (!aiControlBoth && p.id === controlledId) continue;

    if (p.role === 'GK') {
      events |= stepGoalkeeper(p, ball, players, dt);
      continue;
    }

    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);

    if (p.tackleTimer > 0) {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      continue;
    }

    if (p.stunTimer > 0) {
      movePlayerToward(p, 0, 0, dt);
      continue;
    }

    const attackDir = p.team === TEAM_HOME ? 1 : -1;
    const oppGoalX = p.team === TEAM_HOME ? PITCH.right : PITCH.left;
    const oppGoalY = PITCH.cy + (p.y < PITCH.cy ? 34 : -34);

    if (ball.ownerId === p.id) {
      const distToGoal = Math.hypot(oppGoalX - p.x, oppGoalY - p.y);
      const clearShot = hasClearShotLane(p, players, oppGoalX, oppGoalY);

      // Check opponent pressure near carrier.
      let nearestOppDist = Infinity;
      for (const opp of players) {
        if (opp.team === p.team) continue;
        const d = Math.hypot(opp.x - p.x, opp.y - p.y);
        if (d < nearestOppDist) nearestOppDist = d;
      }

      if (distToGoal < 230 || (clearShot && distToGoal < 310 && random() < 0.06)) {
        const charge = Math.min(0.95, 0.52 + random() * 0.4);
        const aimOffsetY = (random() - 0.5) * 120;
        performShot(p, ball, oppGoalX, PITCH.cy + aimOffsetY, charge);
        events |= AI_EVENT_SHOT;
        continue;
      }

      const passCandidate = findPassTarget(p, players, p.x + attackDir * 240, PITCH.cy);
      const forwardPass =
        passCandidate && (passCandidate.x - p.x) * attackDir > 55 && passCandidate.role !== 'GK';

      if ((nearestOppDist < 66 && forwardPass && random() < 0.24) || (forwardPass && random() < 0.035)) {
        performPass(p, passCandidate, ball, false);
        events |= AI_EVENT_PASS;
        continue;
      }

      // Dribble toward open space in front of opponent goal.
      const goalDx = oppGoalX - p.x;
      const goalDy = PITCH.cy + Math.sin(p.id * 1.7) * 55 - p.y;
      const d = Math.max(1, Math.hypot(goalDx, goalDy));
      const wantsSprint = distToGoal > 180 && p.stamina > 34;
      stepStamina(p, wantsSprint, true, dt);
      let spd = p.sprinting ? PLAYER_CFG.sprintSpeed : PLAYER_CFG.baseSpeed;
      if (p.exhausted) spd *= 0.8;
      spd *= PLAYER_CFG.dribbleSpeedFactor;
      movePlayerToward(p, (goalDx / d) * spd, (goalDy / d) * spd, dt);
      continue;
    }

    // Off-ball behavior: nearest team presser chases ball; others hold tactical shape.
    const pressOrder = p.team === TEAM_HOME ? homePressOrder : awayPressOrder;
    const isPrimaryPresser = pressOrder[0] === p.id;
    const isSecondaryRunner = pressOrder[1] === p.id && possessionTeam === -1;

    if (isPrimaryPresser || isSecondaryRunner) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const dist = Math.hypot(dx, dy);

      if (
        possessionTeam !== -1 &&
        possessionTeam !== p.team &&
        dist < 42 &&
        p.tackleCooldown === 0 &&
        random() < 0.18
      ) {
        p.facing = Math.atan2(dy, dx);
        if (attemptTackle(p, players, ball)) events |= AI_EVENT_TACKLE;
        continue;
      }

      const wantsSprint = dist > 75 && p.stamina > 28;
      stepStamina(p, wantsSprint, true, dt);
      let spd = p.sprinting ? PLAYER_CFG.sprintSpeed * 0.94 : PLAYER_CFG.baseSpeed * 0.96;
      if (p.exhausted) spd *= 0.8;
      movePlayerToward(p, (dx / Math.max(1, dist)) * spd, (dy / Math.max(1, dist)) * spd, dt);
    } else {
      const anchor = getAnchorPosition(p, ball, possessionTeam);
      const dx = anchor.x - p.x;
      const dy = anchor.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        stepStamina(p, false, true, dt);
        const spd = Math.min(PLAYER_CFG.baseSpeed * 0.9, dist * 2.4);
        movePlayerToward(p, (dx / dist) * spd, (dy / dist) * spd, dt);
      } else {
        stepStamina(p, false, false, dt);
        movePlayerToward(p, 0, 0, dt);
        p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
      }
    }
  }

  return events;
}
