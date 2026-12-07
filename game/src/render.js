// Canvas renderer: players, rising ball with trail, particles, scoreboard HUD, and clickable overlays.

import {
  BALL_CFG,
  COLORS,
  FONT_MONO,
  FONT_UI,
  PITCH,
  PLAYER_CFG,
  STAMINA_CFG,
  STAGE,
  TEAM_AWAY,
  TEAM_HOME,
  TEAMS,
} from './config.js';
import {
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_KICKOFF,
  PHASE_PAUSED,
  PHASE_PLAYING,
  PHASE_TITLE,
} from './match.js';
import { createStadiumRenderer } from './stadium.js';

function formatClock(seconds) {
  const ceilSec = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(ceilSec / 60);
  const secs = ceilSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stadium = createStadiumRenderer();
  const view = { scale: 1, x: 0, y: 0 };
  let buttons = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / STAGE.width, height / STAGE.height);
    view.x = (width - STAGE.width * view.scale) / 2;
    view.y = (height - STAGE.height * view.scale) / 2;
  }

  function clientToStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const canvasX = (clientX - rect.left) * ratio;
    const canvasY = (clientY - rect.top) * ratio;
    return {
      x: (canvasX - view.x) / view.scale,
      y: (canvasY - view.y) / view.scale,
    };
  }

  function hitButton(stageX, stageY) {
    for (let i = buttons.length - 1; i >= 0; i -= 1) {
      const b = buttons[i];
      if (stageX >= b.x && stageX <= b.x + b.w && stageY >= b.y && stageY <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  }

  function registerButton(id, x, y, w, h) {
    buttons.push({ id, x, y, w, h });
  }

  function drawPlayer(p, isControlled, isPreviewReceiver, hasBall, chargeRatio, elapsed) {
    const team = TEAMS[p.team];
    const kitPrimary = p.role === 'GK' ? team.gkPrimary : team.primary;
    const kitTrim = p.role === 'GK' ? team.gkTrim : team.trim;

    const bounce =
      p.celebrateTimer > 0
        ? Math.abs(Math.sin(elapsed * 12 + p.id)) * 7
        : p.diveTimer > 0
          ? 3
          : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active human selection ring + aim pointer
    if (isControlled) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, 17, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const ax = p.x + Math.cos(p.facing) * 23;
      const ay = p.y + Math.sin(p.facing) * 23;
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Stamina arc around active player
      const stamFrac = Math.max(0, Math.min(1, p.stamina / STAMINA_CFG.max));
      ctx.strokeStyle = p.exhausted ? '#ef4444' : stamFrac > 0.35 ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 7, 21, Math.PI * 0.65, Math.PI * 0.65 + Math.PI * 0.7 * stamFrac);
      ctx.stroke();
    } else if (isPreviewReceiver) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, 17, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Animated legs / cleats
    const stride = Math.sin(p.stridePhase) * (Math.hypot(p.vx, p.vy) > 18 ? 4.2 : 0.4);
    const perpX = -Math.sin(p.facing);
    const perpY = Math.cos(p.facing);
    const fwdX = Math.cos(p.facing);
    const fwdY = Math.sin(p.facing);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(p.x + perpX * 4 + fwdX * stride, p.y + 6 + perpY * 3 + fwdY * stride - bounce, 3.2, 0, Math.PI * 2);
    ctx.arc(p.x - perpX * 4 - fwdX * stride, p.y + 6 - perpY * 3 - fwdY * stride - bounce, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Jersey torso
    ctx.fillStyle = kitPrimary;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3 - bounce, PLAYER_CFG.radius * 0.86, 0, Math.PI * 2);
    ctx.fill();

    // Shoulder/collar stripe
    ctx.strokeStyle = kitTrim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3 - bounce, PLAYER_CFG.radius * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Jersey number
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 9.5px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y - 1.5 - bounce);

    // Head + hair cap
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14 - bounce, 5.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 15.6 - bounce, 5.5, Math.PI, Math.PI * 2);
    ctx.fill();

    // Tackle lunge sparks or stun indicator
    if (p.stunTimer > 0) {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 23 - bounce, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shot charge meter bar above active dribbler
    if (isControlled && hasBall && chargeRatio > 0.04) {
      const bw = 36;
      const bh = 6;
      const bx = p.x - bw / 2;
      const by = p.y - 31 - bounce;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      const fillGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      fillGrad.addColorStop(0, '#22c55e');
      fillGrad.addColorStop(0.6, '#facc15');
      fillGrad.addColorStop(1, '#ef4444');
      ctx.fillStyle = fillGrad;
      ctx.fillRect(bx, by, bw * Math.min(1, chargeRatio), bh);
    }

    // Name tag for active player
    if (isControlled) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      drawRoundedRect(ctx, p.x - 24, p.y + 16, 48, 13, 4);
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      ctx.font = `700 8.5px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.name, p.x, p.y + 22.8);
    }
  }

  function drawBall(ball) {
    // Trail ribbon for high-speed passes & rising shots
    for (let i = 0; i < ball.trail.length; i += 1) {
      const sample = ball.trail[i];
      const frac = (i + 1) / ball.trail.length;
      const sy = sample.y - sample.z * 0.92;
      const r = BALL_CFG.radius * (0.35 + frac * 0.55);
      ctx.fillStyle = sample.isShot
        ? `rgba(251, 191, 36, ${frac * 0.36})`
        : `rgba(226, 232, 240, ${frac * 0.24})`;
      ctx.beginPath();
      ctx.arc(sample.x, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground shadow shrinks and softens as the ball rises
    const shadowScale = Math.max(0.42, 1 - ball.z / 220);
    ctx.fillStyle = `rgba(2, 6, 23, ${0.46 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(
      ball.x,
      ball.y + 3,
      BALL_CFG.radius * 1.15 * shadowScale,
      BALL_CFG.radius * 0.62 * shadowScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Elevated sphere
    const screenY = ball.y - ball.z * 0.92;
    const radius = BALL_CFG.radius * (1 + Math.min(0.45, ball.z * 0.0075));

    ctx.save();
    ctx.translate(ball.x, screenY);

    // Outer glow when rising or struck hard
    if (ball.isShot || ball.z > 14) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, radius + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating classic panel pattern
    ctx.rotate(ball.rollAngle);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 5; k += 1) {
      const a = (k * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(-radius * 0.32, -radius * 0.32, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.z * 0.9 - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboardHUD(state, muted) {
    const hudW = 474;
    const hudH = 54;
    const hx = (STAGE.width - hudW) / 2;
    const hy = 12;

    // Outer broadcast bar
    ctx.fillStyle = COLORS.hudBg;
    drawRoundedRect(ctx, hx, hy, hudW, hudH, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Home team block (SOLARIS FC)
    ctx.fillStyle = TEAMS[0].primary;
    drawRoundedRect(ctx, hx + 8, hy + 8, 128, hudH - 16, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 18px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEAMS[0].code, hx + 20, hy + hudH / 2 + 1);
    ctx.font = `900 26px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(state.score[0]), hx + 125, hy + hudH / 2 + 1);

    // Away team block (NEBULA UTD)
    ctx.fillStyle = TEAMS[1].primary;
    drawRoundedRect(ctx, hx + hudW - 136, hy + 8, 128, hudH - 16, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 26px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(state.score[1]), hx + hudW - 125, hy + hudH / 2 + 1);
    ctx.font = `900 18px ${FONT_UI}`;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[1].code, hx + hudW - 20, hy + hudH / 2 + 1);

    // Center clock
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 27px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatClock(state.clock), STAGE.width / 2, hy + 22);

    const statusLabel =
      state.phase === PHASE_FULLTIME
        ? 'FULL TIME'
        : state.phase === PHASE_GOAL
          ? 'GOAL!'
          : state.phase === PHASE_PAUSED
            ? 'PAUSED'
            : state.phase === PHASE_TITLE
              ? 'KICKOFF'
              : 'LIVE 5V5';
    ctx.fillStyle = state.phase === PHASE_GOAL ? COLORS.gold : COLORS.cyan;
    ctx.font = `800 9.5px ${FONT_UI}`;
    ctx.fillText(statusLabel, STAGE.width / 2, hy + 43);

    // Corner utility buttons (Mute & Pause)
    const muteX = STAGE.width - 148;
    const pauseX = STAGE.width - 78;
    const btnY = 16;
    const btnW = 62;
    const btnH = 30;

    ctx.fillStyle = COLORS.hudBg;
    drawRoundedRect(ctx, muteX, btnY, btnW, btnH, 7);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.stroke();
    ctx.fillStyle = muted ? '#f87171' : COLORS.textLight;
    ctx.font = `700 11px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(muted ? 'MUTE' : 'SFX [M]', muteX + btnW / 2, btnY + btnH / 2 + 0.5);
    registerButton('mute', muteX, btnY, btnW, btnH);

    ctx.fillStyle = COLORS.hudBg;
    drawRoundedRect(ctx, pauseX, btnY, btnW, btnH, 7);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.stroke();
    ctx.fillStyle = COLORS.textLight;
    ctx.fillText(state.phase === PHASE_PAUSED ? 'GO [P]' : 'PAUSE', pauseX + btnW / 2, btnY + btnH / 2 + 0.5);
    registerButton('pause', pauseX, btnY, btnW, btnH);

    // Top-left active player stamina pill during live play
    if (state.phase === PHASE_PLAYING || state.phase === PHASE_KICKOFF) {
      const p = state.players[state.controlledId];
      const pillX = 16;
      const pillY = 16;
      ctx.fillStyle = COLORS.hudBg;
      drawRoundedRect(ctx, pillX, pillY, 206, 36, 8);
      ctx.fill();
      ctx.strokeStyle = COLORS.hudBorder;
      ctx.stroke();

      ctx.fillStyle = TEAMS[p.team].primary;
      ctx.beginPath();
      ctx.arc(pillX + 18, pillY + 18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 9.5px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(p.num), pillX + 18, pillY + 18.5);

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.textLight;
      ctx.font = `700 11.5px ${FONT_UI}`;
      ctx.fillText(`${p.name}  •  SPRINT`, pillX + 34, pillY + 12);

      const barW = 152;
      const barH = 6;
      const bx = pillX + 34;
      const by = pillY + 23;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(bx, by, barW, barH);
      const frac = Math.max(0, Math.min(1, p.stamina / STAMINA_CFG.max));
      ctx.fillStyle = p.exhausted ? '#ef4444' : frac > 0.35 ? '#22c55e' : '#f59e0b';
      ctx.fillRect(bx, by, barW * frac, barH);
    }
  }

  function drawTitleOverlay() {
    // Upper match title pill (cleanly framed in upper midfield, leaving LED boards and center circle clear)
    const bannerW = 430;
    const bannerH = 48;
    const bx = (STAGE.width - bannerW) / 2;
    const by = 136;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
    drawRoundedRect(ctx, bx, by, bannerW, bannerH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.68)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = COLORS.gold;
    ctx.font = `900 22px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLOODLIGHT FIVE', STAGE.width / 2, by + 18);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `700 10.5px ${FONT_UI}`;
    ctx.fillText('SOLARIS FC  vs  NEBULA UTD  •  2:00 NIGHT CUP', STAGE.width / 2, by + 36);

    // Bottom-center Kick Off action dock (never hides teams, goals, or center ball)
    const dockW = 660;
    const dockH = 86;
    const dx = (STAGE.width - dockW) / 2;
    const dy = STAGE.height - 104;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.90)';
    drawRoundedRect(ctx, dx, dy, dockW, dockH, 14);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Primary KICK OFF button
    const btnW = 190;
    const btnH = 48;
    const btnX = dx + 20;
    const btnY = dy + (dockH - btnH) / 2;
    ctx.fillStyle = COLORS.gold;
    drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
    ctx.fill();

    ctx.fillStyle = '#090d16';
    ctx.font = `900 19px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF', btnX + btnW / 2, btnY + btnH / 2 + 1);
    registerButton('start', btnX, btnY, btnW, btnH);

    // Compact controls summary beside button
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textLight;
    ctx.font = `700 13px ${FONT_UI}`;
    ctx.fillText('MOVE: WASD / Arrows    SPRINT: Shift', btnX + btnW + 24, dy + 29);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `600 12.5px ${FONT_UI}`;
    ctx.fillText('PASS / SWITCH: X, S, or Click    SHOOT / TACKLE: Hold Space or Click', btnX + btnW + 24, dy + 56);
  }

  function drawGoalOverlay(state) {
    const teamIdx = state.lastScoringTeam === TEAM_AWAY ? TEAM_AWAY : TEAM_HOME;
    const team = TEAMS[teamIdx];
    const scorer = state.lastScorer ?? { num: 9, name: 'VERA' };

    const cardW = 580;
    const cardH = 86;
    const cx = (STAGE.width - cardW) / 2;
    const cy = STAGE.height - 114;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    drawRoundedRect(ctx, cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Team accent badge
    ctx.fillStyle = team.primary;
    drawRoundedRect(ctx, cx + 12, cy + 12, 165, cardH - 24, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', cx + 94.5, cy + cardH / 2 + 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = team.trim;
    ctx.font = `800 13px ${FONT_UI}`;
    ctx.fillText(team.name, cx + 196, cy + 27);

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT_UI}`;
    ctx.fillText(`#${scorer.num} ${scorer.name}`, cx + 196, cy + 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `800 16px ${FONT_MONO}`;
    ctx.fillText(`${state.lastShotKmh} km/h`, cx + cardW - 22, cy + 56);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `700 11px ${FONT_UI}`;
    ctx.fillText(`${state.score[0]} - ${state.score[1]}`, cx + cardW - 22, cy + 27);
  }

  function drawPausedOverlay() {
    const pw = 360;
    const ph = 210;
    const px = (STAGE.width - pw) / 2;
    const py = (STAGE.height - ph) / 2;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    drawRoundedRect(ctx, px, py, pw, ph, 14);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 30px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MATCH PAUSED', STAGE.width / 2, py + 44);

    const btnW = 240;
    const btnH = 44;
    const bx = (STAGE.width - btnW) / 2;

    ctx.fillStyle = COLORS.gold;
    drawRoundedRect(ctx, bx, py + 84, btnW, btnH, 9);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.font = `900 16px ${FONT_UI}`;
    ctx.fillText('RESUME MATCH', STAGE.width / 2, py + 106);
    registerButton('resume', bx, py + 84, btnW, btnH);

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, bx, py + 140, btnW, btnH, 9);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 15px ${FONT_UI}`;
    ctx.fillText('RESTART MATCH', STAGE.width / 2, py + 162);
    registerButton('restart', bx, py + 140, btnW, btnH);
  }

  function drawFullTimeOverlay(state) {
    const pw = 580;
    const ph = 376;
    const px = (STAGE.width - pw) / 2;
    const py = (STAGE.height - ph) / 2 + 12;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.94)';
    drawRoundedRect(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const s0 = state.score[0];
    const s1 = state.score[1];
    const headline =
      s0 > s1 ? 'SOLARIS FC WINS!' : s1 > s0 ? 'NEBULA UTD WINS!' : 'FULL TIME DRAW!';
    const headColor = s0 > s1 ? TEAMS[0].primary : s1 > s0 ? TEAMS[1].primary : COLORS.gold;

    ctx.fillStyle = headColor;
    drawRoundedRect(ctx, px + 18, py + 16, pw - 36, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 24px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headline, STAGE.width / 2, py + 39);

    // Big scoreline
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 42px ${FONT_MONO}`;
    ctx.fillText(`${s0} - ${s1}`, STAGE.width / 2, py + 98);

    ctx.fillStyle = TEAMS[0].trim;
    ctx.font = `800 15px ${FONT_UI}`;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].name, STAGE.width / 2 - 108, py + 98);
    ctx.fillStyle = TEAMS[1].trim;
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].name, STAGE.width / 2 + 108, py + 98);

    // Match statistics rows
    const totalPoss = Math.max(1, state.stats[0].possessionFrames + state.stats[1].possessionFrames);
    const poss0 = Math.round((state.stats[0].possessionFrames / totalPoss) * 100);
    const poss1 = 100 - poss0;

    const rows = [
      ['SHOTS', state.stats[0].shots, state.stats[1].shots],
      ['ON TARGET', state.stats[0].onTarget, state.stats[1].onTarget],
      ['PASSES', state.stats[0].passes, state.stats[1].passes],
      ['POSSESSION', `${poss0}%`, `${poss1}%`],
      ['TACKLES', state.stats[0].tackles, state.stats[1].tackles],
    ];

    let rowY = py + 146;
    for (const [label, v0, v1] of rows) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
      drawRoundedRect(ctx, px + 32, rowY - 12, pw - 64, 24, 5);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 13.5px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(v0), px + 48, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(String(v1), px + pw - 48, rowY);

      ctx.fillStyle = COLORS.textMuted;
      ctx.font = `700 11.5px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, STAGE.width / 2, rowY);
      rowY += 30;
    }

    // Play Again button
    const btnW = 240;
    const btnH = 48;
    const btnX = (STAGE.width - btnW) / 2;
    const btnY = py + ph - 64;
    ctx.fillStyle = COLORS.gold;
    drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.font = `900 19px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText('PLAY AGAIN', STAGE.width / 2, btnY + btnH / 2 + 1);
    registerButton('playAgain', btnX, btnY, btnW, btnH);
  }

  function drawCallout(state) {
    if (state.calloutTimer <= 0 || !state.calloutText) return;
    const alpha = Math.min(1, state.calloutTimer * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = 230;
    const h = 34;
    const x = (STAGE.width - w) / 2;
    const y = 80;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    drawRoundedRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.font = `900 15px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.calloutText, STAGE.width / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  function draw(state, muted) {
    buttons = [];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Apply subtle goal zoom and kick shake only to world layers, keeping HUD crisp.
    ctx.save();
    if (state.cameraZoom !== 1 || state.screenShake > 0.1) {
      const shakeX = state.screenShake > 0.1 ? Math.sin(state.elapsed * 55) * state.screenShake : 0;
      const shakeY = state.screenShake > 0.1 ? Math.cos(state.elapsed * 47) * state.screenShake : 0;
      const focusX = state.phase === PHASE_GOAL ? state.ball.x : PITCH.cx;
      const focusY = state.phase === PHASE_GOAL ? state.ball.y : PITCH.cy;
      ctx.translate(STAGE.width / 2 + shakeX, STAGE.height / 2 + shakeY);
      ctx.scale(state.cameraZoom, state.cameraZoom);
      ctx.translate(
        -STAGE.width / 2 - (focusX - STAGE.width / 2) * (state.cameraZoom - 1) * 1.8,
        -STAGE.height / 2 - (focusY - STAGE.height / 2) * (state.cameraZoom - 1) * 1.8,
      );
    }

    stadium.drawBase(ctx);
    stadium.drawCrowd(ctx, state.elapsed, state.crowdExcitement, state.lastScoringTeam);
    stadium.drawCornerFlags(ctx, state.elapsed);

    // Sort players top-to-bottom for clean depth overlap.
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      drawPlayer(
        p,
        p.id === state.controlledId && state.phase !== PHASE_TITLE && state.phase !== PHASE_FULLTIME,
        p.id === state.previewTargetId && state.phase === PHASE_PLAYING,
        state.ball.ownerId === p.id,
        state.chargeRatio,
        state.elapsed,
      );
    }

    drawBall(state.ball);
    stadium.drawGoals(ctx, state.netState, state.elapsed);
    drawParticles(state.particles);
    stadium.drawFloodlights(ctx, state.crowdExcitement, state.elapsed);
    ctx.restore();

    // Broadcast Scoreboard & active stamina HUD
    drawScoreboardHUD(state, muted);

    if (state.phase === PHASE_PLAYING || state.phase === PHASE_KICKOFF) {
      drawCallout(state);
    }

    if (state.phase === PHASE_TITLE) {
      drawTitleOverlay();
    } else if (state.phase === PHASE_GOAL) {
      drawGoalOverlay(state);
    } else if (state.phase === PHASE_PAUSED) {
      drawPausedOverlay();
    } else if (state.phase === PHASE_FULLTIME) {
      drawFullTimeOverlay(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    clientToStage,
    hitButton,
  };
}
