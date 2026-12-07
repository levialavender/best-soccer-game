// 5v5 player entities, kickoff formations, stamina, dribbling, pass targeting, and tackles.

import {
  BALL_CFG,
  PITCH,
  PLAYER_CFG,
  STAMINA_CFG,
  TEAM_AWAY,
  TEAM_HOME,
  TEAMS,
} from './config.js';
import { kickBall } from './ball.js';

const HOME_KICKOFF_POS = [
  { x: PITCH.left + 32, y: PITCH.cy },
  { x: PITCH.left + 215, y: PITCH.cy },
  { x: PITCH.left + 355, y: PITCH.cy - 135 },
  { x: PITCH.left + 355, y: PITCH.cy + 135 },
  { x: PITCH.cx - 46, y: PITCH.cy },
];

const HOME_DEFEND_POS = [
  { x: PITCH.left + 32, y: PITCH.cy },
  { x: PITCH.left + 215, y: PITCH.cy },
  { x: PITCH.left + 335, y: PITCH.cy - 135 },
  { x: PITCH.left + 335, y: PITCH.cy + 135 },
  { x: PITCH.cx - 108, y: PITCH.cy },
];

export function createTeams() {
  const players = [];
  let nextId = 0;

  for (let teamIdx = 0; teamIdx < 2; teamIdx += 1) {
    const teamDef = TEAMS[teamIdx];
    for (let slot = 0; slot < teamDef.roster.length; slot += 1) {
      const info = teamDef.roster[slot];
      players.push({
        id: nextId,
        team: teamIdx,
        slot,
        role: info.role,
        num: info.num,
        name: info.name,
        skin: info.skin,
        hair: info.hair,
        x: PITCH.cx,
        y: PITCH.cy,
        vx: 0,
        vy: 0,
        facing: teamIdx === TEAM_HOME ? 0 : Math.PI,
        stamina: STAMINA_CFG.max,
        exhausted: false,
        sprinting: false,
        tackleTimer: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        kickCooldown: 0,
        stridePhase: slot * 1.1,
        celebrateTimer: 0,
        diveTimer: 0,
      });
      nextId += 1;
    }
  }
  return players;
}

export function resetKickoffFormation(players, kickoffTeam) {
  for (const p of players) {
    const isKickerTeam = p.team === kickoffTeam;
    const base = (isKickerTeam ? HOME_KICKOFF_POS : HOME_DEFEND_POS)[p.slot];
    const x = p.team === TEAM_HOME ? base.x : PITCH.left + PITCH.right - base.x;
    p.x = x;
    p.y = base.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === TEAM_HOME ? 0 : Math.PI;
    p.stamina = Math.min(STAMINA_CFG.max, Math.max(p.stamina, 75));
    p.exhausted = false;
    p.sprinting = false;
    p.tackleTimer = 0;
    p.tackleCooldown = 0;
    p.stunTimer = 0;
    p.kickCooldown = 0;
    p.celebrateTimer = 0;
    p.diveTimer = 0;
  }
}

export function resetFullMatchStamina(players) {
  for (const p of players) {
    p.stamina = STAMINA_CFG.max;
    p.exhausted = false;
  }
}

export function stepStamina(player, wantsSprint, moving, dt) {
  if (wantsSprint && moving && !player.exhausted && player.stamina > 0) {
    player.sprinting = true;
    player.stamina = Math.max(0, player.stamina - STAMINA_CFG.sprintDrain * dt);
    if (player.stamina === 0) player.exhausted = true;
  } else {
    player.sprinting = false;
    const rate = moving ? STAMINA_CFG.regenJog : STAMINA_CFG.regenIdle;
    player.stamina = Math.min(STAMINA_CFG.max, player.stamina + rate * dt);
    if (player.exhausted && player.stamina >= STAMINA_CFG.exhaustedThreshold * 2) {
      player.exhausted = false;
    }
  }
}

export function movePlayerToward(player, vxTarget, vyTarget, dt) {
  const maxStep = PLAYER_CFG.accel * dt;
  const dvx = vxTarget - player.vx;
  const dvy = vyTarget - player.vy;
  const dv = Math.hypot(dvx, dvy);
  if (dv <= maxStep) {
    player.vx = vxTarget;
    player.vy = vyTarget;
  } else if (dv > 0) {
    player.vx += (dvx / dv) * maxStep;
    player.vy += (dvy / dv) * maxStep;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const pad = 16;
  player.x = Math.max(PITCH.left - pad, Math.min(PITCH.right + pad, player.x));
  player.y = Math.max(PITCH.top - pad, Math.min(PITCH.bottom + pad, player.y));

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 14) {
    player.facing = Math.atan2(player.vy, player.vx);
    player.stridePhase += (speed * dt) / 14;
  }
}

export function stepPlayerControl(player, inputMove, hasBall, dt) {
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
  if (player.kickCooldown > 0) player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  if (player.diveTimer > 0) player.diveTimer = Math.max(0, player.diveTimer - dt);

  if (player.tackleTimer > 0) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= 0.94;
    player.vy *= 0.94;
    return;
  }

  if (player.stunTimer > 0) {
    movePlayerToward(player, 0, 0, dt);
    return;
  }

  const moving = inputMove.dx !== 0 || inputMove.dy !== 0;
  stepStamina(player, inputMove.sprinting, moving, dt);

  let topSpeed = player.sprinting ? PLAYER_CFG.sprintSpeed : PLAYER_CFG.baseSpeed;
  if (player.exhausted) topSpeed *= STAMINA_CFG.exhaustedSpeedScale;
  if (hasBall) topSpeed *= PLAYER_CFG.dribbleSpeedFactor;

  movePlayerToward(player, inputMove.dx * topSpeed, inputMove.dy * topSpeed, dt);
}

export function separatePlayers(players) {
  const minDist = PLAYER_CFG.radius * 1.95;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < minDist) {
        const push = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function tryClaimBall(players, ball) {
  if (ball.z > 24) return -1;
  if (ball.ownerId !== -1) {
    const owner = players[ball.ownerId];
    const dist = Math.hypot(ball.x - owner.x, ball.y - owner.y);
    if (dist <= PLAYER_CFG.controlReach + 6 && owner.stunTimer === 0) {
      return owner.id;
    }
    ball.ownerId = -1;
  }

  let bestId = -1;
  let bestDist = PLAYER_CFG.controlReach;
  for (const p of players) {
    if (p.stunTimer > 0 || p.kickCooldown > 0) continue;
    const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = p.id;
    }
  }

  if (bestId !== -1) {
    const p = players[bestId];
    const relSpeed = Math.hypot(ball.vx - p.vx, ball.vy - p.vy);
    if (relSpeed > 520 && p.role !== 'GK') {
      // High-velocity shot deflects slightly instead of sticking instantaneously.
      ball.vx *= 0.42;
      ball.vy *= 0.42;
      ball.lastTouchTeam = p.team;
      ball.lastTouchPlayerId = p.id;
      p.kickCooldown = 0.14;
      return -1;
    }
    ball.ownerId = bestId;
    ball.lastTouchTeam = p.team;
    ball.lastTouchPlayerId = bestId;
    ball.isShot = false;
  }
  return bestId;
}

export function dribbleBall(owner, ball) {
  const lead = PLAYER_CFG.radius + BALL_CFG.radius * 0.85;
  const targetX = owner.x + Math.cos(owner.facing) * lead;
  const targetY = owner.y + Math.sin(owner.facing) * lead;
  ball.x += (targetX - ball.x) * 0.58;
  ball.y += (targetY - ball.y) * 0.58;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.vz = 0;
  ball.z = 0;
  ball.rollAngle += Math.hypot(owner.vx, owner.vy) * 0.0022;
}

export function findPassTarget(passer, players, aimX, aimY) {
  let aimDx = aimX - passer.x;
  let aimDy = aimY - passer.y;
  const aimLen = Math.hypot(aimDx, aimDy);
  if (aimLen > 8) {
    aimDx /= aimLen;
    aimDy /= aimLen;
  } else {
    aimDx = Math.cos(passer.facing);
    aimDy = Math.sin(passer.facing);
  }

  let best = null;
  let bestScore = -Infinity;
  const attackDir = passer.team === TEAM_HOME ? 1 : -1;

  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) continue;
    const align = (dx / dist) * aimDx + (dy / dist) * aimDy;
    const forwardBonus = (dx * attackDir) / 600;
    const distPenalty = dist / 900;
    const gkPenalty = mate.role === 'GK' ? 0.55 : 0;
    const score = align * 2.1 + forwardBonus * 0.55 - distPenalty - gkPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function performPass(passer, target, ball, lofted = false) {
  let tx = passer.x + Math.cos(passer.facing) * 180;
  let ty = passer.y + Math.sin(passer.facing) * 180;
  if (target) {
    const leadT = Math.min(0.45, Math.hypot(target.x - passer.x, target.y - passer.y) / 700);
    tx = target.x + target.vx * leadT;
    ty = target.y + target.vy * leadT;
  }
  const dx = tx - passer.x;
  const dy = ty - passer.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const speed = lofted
    ? Math.min(BALL_CFG.throughPassSpeed, Math.max(400, dist * 1.45))
    : Math.min(BALL_CFG.passSpeed, Math.max(350, dist * 1.55));
  const loft = lofted ? Math.min(240, 120 + dist * 0.25) : Math.min(72, 26 + dist * 0.08);
  passer.facing = Math.atan2(dy, dx);
  passer.kickCooldown = 0.24;
  kickBall(ball, (dx / dist) * speed, (dy / dist) * speed, loft, 0, passer, false);
}

export function performShot(shooter, ball, aimX, aimY, charge = 0.65) {
  const targetGoalX = shooter.team === TEAM_HOME ? PITCH.right + 10 : PITCH.left - 10;
  const dxAim = aimX - shooter.x;
  const dyAim = aimY - shooter.y;
  let dirX = dxAim;
  let dirY = dyAim;
  const len = Math.hypot(dirX, dirY);

  // If aiming away or no explicit aim, direct toward the opponent's goal mouth.
  const attackingRight = shooter.team === TEAM_HOME;
  if (len < 10 || (attackingRight && dirX < 40) || (!attackingRight && dirX > -40)) {
    dirX = targetGoalX - shooter.x;
    const cornerOffset = shooter.y < PITCH.cy ? 36 : -36;
    dirY = PITCH.cy + cornerOffset - shooter.y;
  }

  const norm = Math.max(1, Math.hypot(dirX, dirY));
  const clampedCharge = Math.max(0.15, Math.min(1, charge));
  const speed =
    BALL_CFG.shotMinSpeed + (BALL_CFG.shotMaxSpeed - BALL_CFG.shotMinSpeed) * clampedCharge;
  const loft =
    BALL_CFG.shotMinLoft + (BALL_CFG.shotMaxLoft - BALL_CFG.shotMinLoft) * clampedCharge;
  const spin = ((shooter.y - PITCH.cy) / 240) * -2.8 * (attackingRight ? 1 : -1);

  shooter.facing = Math.atan2(dirY, dirX);
  shooter.kickCooldown = 0.28;
  kickBall(ball, (dirX / norm) * speed, (dirY / norm) * speed, loft, spin, shooter, true);
  return speed;
}

export function attemptTackle(tackler, players, ball) {
  if (tackler.tackleCooldown > 0 || tackler.stunTimer > 0) return false;
  tackler.tackleTimer = PLAYER_CFG.tackleDuration;
  tackler.tackleCooldown = PLAYER_CFG.tackleCooldown;
  tackler.stamina = Math.max(0, tackler.stamina - STAMINA_CFG.tackleCost);

  const angle = tackler.facing;
  tackler.vx = Math.cos(angle) * PLAYER_CFG.tackleSpeed;
  tackler.vy = Math.sin(angle) * PLAYER_CFG.tackleSpeed;

  const reach = PLAYER_CFG.radius * 2.4;
  const ballDist = Math.hypot(ball.x - tackler.x, ball.y - tackler.y);
  if (ballDist < reach && ball.z < 26) {
    if (ball.ownerId !== -1 && ball.ownerId !== tackler.id) {
      const victim = players[ball.ownerId];
      if (victim.team !== tackler.team) {
        victim.stunTimer = PLAYER_CFG.stunDuration;
      }
    }
    ball.ownerId = tackler.id;
    ball.lastTouchTeam = tackler.team;
    ball.lastTouchPlayerId = tackler.id;
    ball.vx = tackler.vx * 0.65;
    ball.vy = tackler.vy * 0.65;
    ball.isShot = false;
    return true;
  }
  return false;
}

export function selectBestDefender(players, team, ball, currentId) {
  let bestId = currentId;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
    const bias = p.id === currentId ? 24 : 0;
    if (dist - bias < bestDist) {
      bestDist = dist - bias;
      bestId = p.id;
    }
  }
  return bestId;
}

export function teamAttackSign(team) {
  return team === TEAM_HOME ? 1 : -1;
}
