// Core match simulation loop: 2:00 clock, goal detection, kickoffs, set-piece restarts, stats, and FX.

import {
  GOAL,
  GOAL_CELEBRATION_TIME,
  KICKOFF_READY_TIME,
  MATCH_DURATION,
  PITCH,
  RESTART_WAIT_TIME,
  TEAM_AWAY,
  TEAM_HOME,
  TEAMS,
} from './config.js';
import {
  BALL_EVENT_NET,
  BALL_EVENT_POST,
  createBall,
  detectGoalScored,
  kickBall,
  resetBall,
  stepBall,
} from './ball.js';
import {
  attemptTackle,
  createTeams,
  dribbleBall,
  findPassTarget,
  performPass,
  performShot,
  resetFullMatchStamina,
  resetKickoffFormation,
  selectBestDefender,
  separatePlayers,
  stepPlayerControl,
  tryClaimBall,
} from './players.js';
import {
  AI_EVENT_PASS,
  AI_EVENT_SAVE,
  AI_EVENT_SHOT,
  AI_EVENT_TACKLE,
  stepTeamAI,
} from './ai.js';
import { ACT_PASS, ACT_SHOT_RELEASE, ACT_THROUGH } from './input.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAYING = 'playing';
export const PHASE_GOAL = 'goal';
export const PHASE_PAUSED = 'paused';
export const PHASE_FULLTIME = 'fulltime';

export const EVT_KICK = 1;
export const EVT_PASS = 2;
export const EVT_GOAL = 4;
export const EVT_POST = 8;
export const EVT_NET = 16;
export const EVT_TACKLE = 32;
export const EVT_WHISTLE_KICKOFF = 64;
export const EVT_WHISTLE_FULLTIME = 128;

function createEmptyStats() {
  return [
    { shots: 0, onTarget: 0, passes: 0, tackles: 0, possessionFrames: 0 },
    { shots: 0, onTarget: 0, passes: 0, tackles: 0, possessionFrames: 0 },
  ];
}

export function createMatchWorld(random) {
  const players = createTeams();
  const ball = createBall();
  const netState = {
    leftPulse: 0,
    leftHitY: PITCH.cy,
    rightPulse: 0,
    rightHitY: PITCH.cy,
  };

  const state = {
    phase: PHASE_TITLE,
    clock: MATCH_DURATION,
    elapsed: 0,
    score: [0, 0],
    players,
    ball,
    netState,
    controlledId: 4,
    kickoffTeam: TEAM_HOME,
    phaseTimer: 0,
    restartTimer: 0,
    pendingRestart: null,
    stats: createEmptyStats(),
    lastScorer: null,
    lastScoringTeam: -1,
    lastShotKmh: 0,
    calloutText: '',
    calloutTimer: 0,
    crowdExcitement: 0.12,
    screenShake: 0,
    cameraZoom: 1,
    particles: [],
    previewTargetId: -1,
    chargeRatio: 0,
  };

  function spawnParticles(x, y, count, color, speed = 170, life = 0.8) {
    for (let i = 0; i < count; i += 1) {
      const ang = random() * Math.PI * 2;
      const mag = (0.35 + random() * 0.85) * speed;
      state.particles.push({
        x,
        y,
        z: 6 + random() * 24,
        vx: Math.cos(ang) * mag,
        vy: Math.sin(ang) * mag,
        vz: 70 + random() * 170,
        color,
        size: 2.5 + random() * 3.5,
        life: life * (0.65 + random() * 0.55),
        maxLife: life,
      });
    }
  }

  function spawnGoalConfetti(teamIdx) {
    const team = TEAMS[teamIdx];
    const palette = [team.primary, team.trim, '#ffffff', '#fde047'];
    for (let i = 0; i < 64; i += 1) {
      const px = teamIdx === TEAM_HOME ? PITCH.right - 20 : PITCH.left + 20;
      const py = PITCH.cy + (random() - 0.5) * 260;
      const color = palette[Math.floor(random() * palette.length)];
      spawnParticles(px, py, 1, color, 260, 1.8);
    }
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vz -= 420 * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
  }

  function triggerCallout(text, duration = 1.3) {
    state.calloutText = text;
    state.calloutTimer = duration;
  }

  function setupKickoff(teamIdx, toTitle = false) {
    state.kickoffTeam = teamIdx;
    resetBall(ball, PITCH.cx, PITCH.cy);
    resetKickoffFormation(players, teamIdx);
    state.controlledId = 4; // Home striker #9 VERA
    state.pendingRestart = null;
    state.restartTimer = 0;
    state.phase = toTitle ? PHASE_TITLE : PHASE_KICKOFF;
    state.phaseTimer = toTitle ? 0 : KICKOFF_READY_TIME;
  }

  function resetMatch(startImmediately = true) {
    state.score[0] = 0;
    state.score[1] = 0;
    state.clock = MATCH_DURATION;
    state.stats = createEmptyStats();
    state.lastScorer = null;
    state.lastScoringTeam = -1;
    state.lastShotKmh = 0;
    state.calloutText = '';
    state.calloutTimer = 0;
    state.crowdExcitement = 0.14;
    state.screenShake = 0;
    state.cameraZoom = 1;
    state.particles.length = 0;
    netState.leftPulse = 0;
    netState.rightPulse = 0;
    resetFullMatchStamina(players);
    setupKickoff(TEAM_HOME, !startImmediately);
  }

  function checkOutOfBounds() {
    if (state.pendingRestart) return;
    if (ball.x >= PITCH.left && ball.x <= PITCH.right && ball.y >= PITCH.top && ball.y <= PITCH.bottom) {
      return;
    }

    // Inside goal mouth is handled by goal detection, not out-of-bounds.
    const inGoalMouth = ball.y > GOAL.top && ball.y < GOAL.bottom && ball.z <= GOAL.crossbarZ;
    if ((ball.x < PITCH.left || ball.x > PITCH.right) && inGoalMouth) return;

    const restartTeam = ball.lastTouchTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
    let rx = Math.max(PITCH.left + 12, Math.min(PITCH.right - 12, ball.x));
    let ry = Math.max(PITCH.top + 12, Math.min(PITCH.bottom - 12, ball.y));
    let label = 'THROW-IN';

    if (ball.x < PITCH.left) {
      if (ball.lastTouchTeam === TEAM_HOME) {
        rx = PITCH.left + 16;
        ry = ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14;
        label = 'CORNER KICK';
      } else {
        rx = PITCH.left + 44;
        ry = PITCH.cy;
        label = 'GOAL KICK';
      }
    } else if (ball.x > PITCH.right) {
      if (ball.lastTouchTeam === TEAM_AWAY) {
        rx = PITCH.right - 16;
        ry = ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14;
        label = 'CORNER KICK';
      } else {
        rx = PITCH.right - 44;
        ry = PITCH.cy;
        label = 'GOAL KICK';
      }
    }

    state.pendingRestart = { x: rx, y: ry, team: restartTeam };
    state.restartTimer = RESTART_WAIT_TIME;
    triggerCallout(label, 0.95);
  }

  function executePendingRestart() {
    const info = state.pendingRestart;
    state.pendingRestart = null;
    resetBall(ball, info.x, info.y);
    let taker = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== info.team || p.role === 'GK') continue;
      const d = Math.hypot(p.x - info.x, p.y - info.y);
      if (d < bestD) {
        bestD = d;
        taker = p;
      }
    }
    if (taker) {
      taker.x = info.x;
      taker.y = info.y;
      taker.vx = 0;
      taker.vy = 0;
      ball.ownerId = taker.id;
      ball.lastTouchTeam = taker.team;
      ball.lastTouchPlayerId = taker.id;
      if (taker.team === TEAM_HOME) state.controlledId = taker.id;
    }
  }

  function step(dt, inputState, demoAiBoth = false) {
    let events = 0;
    state.elapsed += dt;
    state.crowdExcitement = Math.max(0.12, state.crowdExcitement - dt * 0.24);
    state.screenShake = Math.max(0, state.screenShake - dt * 18);
    netState.leftPulse = Math.max(0, netState.leftPulse - dt * 1.4);
    netState.rightPulse = Math.max(0, netState.rightPulse - dt * 1.4);
    if (state.calloutTimer > 0) state.calloutTimer = Math.max(0, state.calloutTimer - dt);
    stepParticles(dt);

    if (state.phase === PHASE_TITLE || state.phase === PHASE_PAUSED || state.phase === PHASE_FULLTIME) {
      state.cameraZoom += (1 - state.cameraZoom) * Math.min(1, dt * 6);
      return events;
    }

    if (state.phase === PHASE_KICKOFF) {
      state.cameraZoom += (1 - state.cameraZoom) * Math.min(1, dt * 6);
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAYING;
        events |= EVT_WHISTLE_KICKOFF;
        triggerCallout('KICK OFF!', 0.85);
      }
      return events;
    }

    if (state.phase === PHASE_GOAL) {
      state.cameraZoom += (1.035 - state.cameraZoom) * Math.min(1, dt * 5);
      stepBall(ball, dt, netState);
      for (const p of players) {
        if (p.team === state.lastScoringTeam) {
          p.celebrateTimer += dt;
          p.x += Math.cos(p.id * 1.3 + state.elapsed * 3) * 35 * dt;
          p.y += Math.sin(p.id * 2.1 + state.elapsed * 3) * 35 * dt;
        }
      }
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        const nextKickoff = state.lastScoringTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
        setupKickoff(nextKickoff, false);
      }
      return events;
    }

    // Live play (PHASE_PLAYING)
    state.cameraZoom += (1 - state.cameraZoom) * Math.min(1, dt * 6);
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      state.phase = PHASE_FULLTIME;
      events |= EVT_WHISTLE_FULLTIME;
      return events;
    }

    if (state.pendingRestart) {
      stepBall(ball, dt, netState);
      state.restartTimer -= dt;
      if (state.restartTimer <= 0) executePendingRestart();
      return events;
    }

    // Auto-switch active human defender when home doesn't own the ball.
    const ballOwner = ball.ownerId !== -1 ? players[ball.ownerId] : null;
    if (!demoAiBoth) {
      if (ballOwner && ballOwner.team === TEAM_HOME && ballOwner.role !== 'GK') {
        state.controlledId = ballOwner.id;
      } else if (!ballOwner || ballOwner.team === TEAM_AWAY) {
        const closest = selectBestDefender(players, TEAM_HOME, ball, state.controlledId);
        if (closest !== -1) state.controlledId = closest;
      }
    }

    const controlled = players[state.controlledId];
    const pointer = inputState.pointer;
    const aimX = pointer.active ? pointer.x : controlled.x + Math.cos(controlled.facing) * 180;
    const aimY = pointer.active ? pointer.y : controlled.y + Math.sin(controlled.facing) * 180;

    if (!demoAiBoth && controlled.team === TEAM_HOME) {
      const hasBall = ball.ownerId === controlled.id;
      state.chargeRatio = hasBall ? inputState.charging : 0;
      const previewMate = hasBall ? findPassTarget(controlled, players, aimX, aimY) : null;
      state.previewTargetId = previewMate ? previewMate.id : -1;

      stepPlayerControl(controlled, inputState.move, hasBall, dt);

      if (inputState.actions & (ACT_PASS | ACT_THROUGH)) {
        if (hasBall) {
          const mate = findPassTarget(controlled, players, aimX, aimY);
          const lofted = Boolean(inputState.actions & ACT_THROUGH);
          performPass(controlled, mate, ball, lofted);
          state.stats[TEAM_HOME].passes += 1;
          spawnParticles(ball.x, ball.y, 4, '#cbd5e1', 90, 0.35);
          events |= EVT_PASS;
          if (mate && mate.role !== 'GK') state.controlledId = mate.id;
        } else {
          const nextDef = selectBestDefender(players, TEAM_HOME, ball, -1);
          if (nextDef !== -1) state.controlledId = nextDef;
        }
      }

      if (inputState.actions & ACT_SHOT_RELEASE) {
        if (hasBall) {
          const speed = performShot(controlled, ball, aimX, aimY, inputState.shotCharge);
          state.stats[TEAM_HOME].shots += 1;
          if (Math.abs(aimY - PITCH.cy) < GOAL.height * 0.65) {
            state.stats[TEAM_HOME].onTarget += 1;
          }
          state.lastShotKmh = Math.round(speed * 0.145);
          state.screenShake = Math.min(7, 2.5 + inputState.shotCharge * 4.5);
          spawnParticles(ball.x, ball.y, 7, '#fde68a', 140, 0.45);
          events |= EVT_KICK;
        } else if (attemptTackle(controlled, players, ball)) {
          state.stats[TEAM_HOME].tackles += 1;
          spawnParticles(ball.x, ball.y, 6, '#e2e8f0', 130, 0.4);
          events |= EVT_TACKLE;
        }
      }
    } else {
      state.chargeRatio = 0;
      state.previewTargetId = -1;
    }

    // Step AI for all non-human players (or both teams during demo/shot staging).
    const aiEvents = stepTeamAI(players, ball, state.controlledId, dt, random, demoAiBoth);
    if (aiEvents & AI_EVENT_PASS) {
      const team = ball.lastTouchTeam === TEAM_AWAY ? TEAM_AWAY : TEAM_HOME;
      state.stats[team].passes += 1;
      events |= EVT_PASS;
    }
    if (aiEvents & AI_EVENT_SHOT) {
      const team = ball.lastTouchTeam === TEAM_AWAY ? TEAM_AWAY : TEAM_HOME;
      state.stats[team].shots += 1;
      state.stats[team].onTarget += 1;
      state.lastShotKmh = Math.round(Math.hypot(ball.vx, ball.vy) * 0.145);
      state.screenShake = Math.max(state.screenShake, 3.2);
      events |= EVT_KICK;
    }
    if (aiEvents & AI_EVENT_TACKLE) {
      const team = ball.lastTouchTeam === TEAM_AWAY ? TEAM_AWAY : TEAM_HOME;
      state.stats[team].tackles += 1;
      events |= EVT_TACKLE;
    }
    if (aiEvents & AI_EVENT_SAVE) {
      state.crowdExcitement = Math.max(state.crowdExcitement, 0.52);
      triggerCallout('GREAT SAVE!', 1.0);
      events |= EVT_KICK;
    }

    separatePlayers(players);

    if (ball.ownerId !== -1) {
      dribbleBall(players[ball.ownerId], ball);
      state.stats[players[ball.ownerId].team].possessionFrames += 1;
    } else {
      const bEvents = stepBall(ball, dt, netState);
      if (bEvents & BALL_EVENT_POST) {
        state.screenShake = Math.max(state.screenShake, 5.5);
        state.crowdExcitement = Math.max(state.crowdExcitement, 0.65);
        triggerCallout('OFF THE POST!', 1.0);
        events |= EVT_POST;
      }
      if (bEvents & BALL_EVENT_NET) events |= EVT_NET;
      tryClaimBall(players, ball);
    }

    // Check goal before out-of-bounds.
    const scoredBy = detectGoalScored(ball);
    if (scoredBy !== -1) {
      state.score[scoredBy] += 1;
      state.lastScoringTeam = scoredBy;
      const scorer =
        ball.lastTouchPlayerId >= 0 && players[ball.lastTouchPlayerId].team === scoredBy
          ? players[ball.lastTouchPlayerId]
          : players[scoredBy * 5 + 4];
      state.lastScorer = { num: scorer.num, name: scorer.name, team: scoredBy };
      if (state.lastShotKmh === 0) state.lastShotKmh = Math.round(Math.hypot(ball.vx, ball.vy) * 0.145) || 88;
      state.phase = PHASE_GOAL;
      state.phaseTimer = GOAL_CELEBRATION_TIME;
      state.crowdExcitement = 1.0;
      state.screenShake = 8;
      if (scoredBy === TEAM_HOME) netState.rightPulse = 1.3;
      else netState.leftPulse = 1.3;
      spawnGoalConfetti(scoredBy);
      events |= EVT_GOAL;
      return events;
    }

    checkOutOfBounds();
    return events;
  }

  setupKickoff(TEAM_HOME, true);

  return {
    state,
    resetMatch,
    step,
    triggerCallout,
  };
}
