// Night stadium renderer: stands, reactive crowd, floodlights, striped pitch, markings, LED boards, and rippling nets.

import { COLORS, FONT_UI, GOAL, PITCH, STAGE, TEAMS } from './config.js';
import { createRandom } from './random.js';

function buildSpectators() {
  const rng = createRandom(20261207);
  const seats = [];

  function addTier(x0, x1, y0, y1, rows, cols, homeBias) {
    for (let r = 0; r < rows; r += 1) {
      const y = y0 + ((r + 0.5) / rows) * (y1 - y0);
      for (let c = 0; c < cols; c += 1) {
        if (rng() < 0.08) continue;
        const x = x0 + ((c + 0.5) / cols) * (x1 - x0) + (rng() - 0.5) * 4;
        const pick = rng();
        let shirt = '#64748b';
        let teamAffinity = -1;
        if (pick < homeBias) {
          shirt = pick < homeBias * 0.72 ? TEAMS[0].primary : TEAMS[0].trim;
          teamAffinity = 0;
        } else if (pick < homeBias + 0.34) {
          shirt = pick < homeBias + 0.25 ? TEAMS[1].primary : TEAMS[1].trim;
          teamAffinity = 1;
        } else if (rng() < 0.35) {
          shirt = '#cbd5e1';
        }
        seats.push({
          x,
          y,
          shirt,
          teamAffinity,
          phase: rng() * Math.PI * 2,
          flashPhase: rng() * 40,
        });
      }
    }
  }

  // North stands (split home left, away right)
  addTier(92, 620, 14, 72, 3, 44, 0.56);
  addTier(660, 1188, 14, 72, 3, 44, 0.14);
  // South stands
  addTier(92, 620, 668, 712, 2, 42, 0.55);
  addTier(660, 1188, 668, 712, 2, 42, 0.16);
  // West end (Home supporters)
  addTier(12, 62, 110, 632, 22, 3, 0.72);
  // East end (Away supporters)
  addTier(1218, 1268, 110, 632, 22, 3, 0.08);

  return seats;
}

function drawStaticStadium(canvas) {
  const ctx = canvas.getContext('2d');

  // Deep stadium night bowl
  ctx.fillStyle = COLORS.stadiumBowl;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  // Tiered stands base
  ctx.fillStyle = COLORS.standsDark;
  ctx.fillRect(8, 8, STAGE.width - 16, STAGE.height - 16);

  // Subtle concrete tier lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = 1;
  for (let y = 18; y <= 76; y += 14) {
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }
  for (let y = 666; y <= 712; y += 14) {
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }

  // Technical apron around turf
  ctx.fillStyle = COLORS.turfBorder;
  ctx.fillRect(PITCH.left - 44, PITCH.top - 22, PITCH.width + 88, PITCH.height + 44);

  // LED Advertising Perimeter Boards
  const boards = [
    { text: 'FLOODLIGHT FIVE', bg: '#111827', fg: '#fbbf24' },
    { text: 'SOLARIS FC', bg: '#7f1d1d', fg: '#fef2f2' },
    { text: 'VELO TURF', bg: '#064e3b', fg: '#a7f3d0' },
    { text: 'NEBULA UTD', bg: '#1e3a8a', fg: '#dbeafe' },
    { text: 'NIGHT CUP', bg: '#1f2937', fg: '#38bdf8' },
  ];
  const boardCount = 10;
  const boardW = (PITCH.width + 44) / boardCount;
  for (let i = 0; i < boardCount; i += 1) {
    const b = boards[i % boards.length];
    const bx = PITCH.left - 22 + i * boardW;
    ctx.fillStyle = b.bg;
    ctx.fillRect(bx + 1, PITCH.top - 20, boardW - 2, 13);
    ctx.fillRect(bx + 1, PITCH.bottom + 7, boardW - 2, 13);
    ctx.fillStyle = b.fg;
    ctx.font = `bold 9px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, bx + boardW / 2, PITCH.top - 13.5);
    ctx.fillText(b.text, bx + boardW / 2, PITCH.bottom + 13.5);
  }

  // Alternating mowed emerald grass stripes
  const stripeCount = 14;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.turfDark : COLORS.turfLight;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.6, PITCH.height);
  }

  // Soft stadium floodlight vignette across the grass
  const pitchGlow = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 80, PITCH.cx, PITCH.cy, 620);
  pitchGlow.addColorStop(0, 'rgba(255, 255, 240, 0.11)');
  pitchGlow.addColorStop(0.65, 'rgba(255, 255, 255, 0.02)');
  pitchGlow.addColorStop(1, 'rgba(3, 7, 18, 0.34)');
  ctx.fillStyle = pitchGlow;
  ctx.fillRect(PITCH.left - 44, PITCH.top - 22, PITCH.width + 88, PITCH.height + 44);

  // Crisp regulation pitch markings
  ctx.strokeStyle = COLORS.lineWhite;
  ctx.lineWidth = 2.4;

  // Outer touchline & goal lines
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = COLORS.lineWhite;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, 6-yard boxes, penalty spots, and arcs
  const penTop = PITCH.cy - PITCH.penaltyHeight / 2;
  const goalBoxTop = PITCH.cy - PITCH.goalBoxHeight / 2;

  ctx.strokeRect(PITCH.left, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
  ctx.strokeRect(PITCH.left, goalBoxTop, PITCH.goalBoxWidth, PITCH.goalBoxHeight);
  ctx.beginPath();
  ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.cy, 58, -0.68, 0.68);
  ctx.stroke();

  ctx.strokeRect(PITCH.right - PITCH.penaltyWidth, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
  ctx.strokeRect(PITCH.right - PITCH.goalBoxWidth, goalBoxTop, PITCH.goalBoxWidth, PITCH.goalBoxHeight);
  ctx.beginPath();
  ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.cy, 58, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cr = PITCH.cornerRadius;
  const corners = [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, a0, a1);
    ctx.stroke();
  }

  // Four corner floodlight towers
  const towers = [
    [34, 42],
    [STAGE.width - 34, 42],
    [34, STAGE.height - 34],
    [STAGE.width - 34, STAGE.height - 34],
  ];
  for (const [tx, ty] of towers) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx - 16, ty - 12, 32, 24);
    ctx.fillStyle = '#fef9c3';
    for (let r = -1; r <= 1; r += 2) {
      for (let c = -2; c <= 2; c += 1) {
        ctx.fillRect(tx + c * 5 - 1.5, ty + r * 4 - 1.5, 3, 3);
      }
    }
  }
}

export function createStadiumRenderer() {
  const staticCanvas = document.createElement('canvas');
  staticCanvas.width = STAGE.width;
  staticCanvas.height = STAGE.height;
  drawStaticStadium(staticCanvas);

  const spectators = buildSpectators();

  function drawBase(ctx) {
    ctx.drawImage(staticCanvas, 0, 0);
  }

  function drawCrowd(ctx, time, excitement, scoringTeam) {
    for (let i = 0; i < spectators.length; i += 1) {
      const s = spectators[i];
      const isCelebrating = scoringTeam !== -1 && s.teamAffinity === scoringTeam;
      const bounceSpeed = isCelebrating ? 13 : 3.6 + excitement * 6;
      const bounceAmp = isCelebrating ? 4.5 : 0.7 + excitement * 2.5;
      const dy = Math.sin(time * bounceSpeed + s.phase) * bounceAmp;

      // Body
      ctx.fillStyle = s.shirt;
      ctx.fillRect(s.x - 3.2, s.y - 2 + dy, 6.4, 5.5);

      // Head
      ctx.fillStyle = '#e2c4a8';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 4 + dy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Raised scarf/arms when excited
      if (excitement > 0.45 && (isCelebrating || i % 3 === 0)) {
        ctx.strokeStyle = s.shirt;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x - 3, s.y - 1 + dy);
        ctx.lineTo(s.x - 5.5, s.y - 6.5 + dy);
        ctx.moveTo(s.x + 3, s.y - 1 + dy);
        ctx.lineTo(s.x + 5.5, s.y - 6.5 + dy);
        ctx.stroke();
      }

      // Twinkling stadium camera flashes
      const flashVal = Math.sin(time * 2.7 + s.flashPhase);
      if (flashVal > 0.996 - excitement * 0.012) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 5, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCornerFlags(ctx, time) {
    const corners = [
      [PITCH.left, PITCH.top, 1],
      [PITCH.right, PITCH.top, -1],
      [PITCH.left, PITCH.bottom, 1],
      [PITCH.right, PITCH.bottom, -1],
    ];
    for (const [cx, cy, dir] of corners) {
      const wave = Math.sin(time * 5.2 + cx) * 2.5;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 16);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 10 * dir, cy - 13 + wave);
      ctx.lineTo(cx, cy - 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSingleGoal(ctx, isLeft, pulse, hitY, time) {
    const frontX = isLeft ? PITCH.left : PITCH.right;
    const backX = isLeft ? PITCH.left - GOAL.depth : PITCH.right + GOAL.depth;
    const topY = GOAL.top;
    const botY = GOAL.bottom;
    const bulgeDir = isLeft ? -1 : 1;

    // Goal floor shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    ctx.fillRect(Math.min(frontX, backX), topY, GOAL.depth, GOAL.height);

    // Rippling mesh lines
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 1;
    const rows = 9;
    const cols = 4;
    for (let r = 0; r <= rows; r += 1) {
      const y = topY + (r / rows) * GOAL.height;
      const distFactor = Math.max(0, 1 - Math.abs(y - hitY) / (GOAL.height * 0.65));
      const bulge = pulse * 14 * distFactor * (0.7 + 0.3 * Math.sin(time * 24));
      ctx.beginPath();
      ctx.moveTo(frontX, y);
      ctx.quadraticCurveTo((frontX + backX) / 2 + bulgeDir * bulge * 0.5, y, backX + bulgeDir * bulge, y);
      ctx.stroke();
    }
    for (let c = 1; c <= cols; c += 1) {
      const frac = c / cols;
      const xBase = frontX + (backX - frontX) * frac;
      ctx.beginPath();
      for (let r = 0; r <= rows; r += 1) {
        const y = topY + (r / rows) * GOAL.height;
        const distFactor = Math.max(0, 1 - Math.abs(y - hitY) / (GOAL.height * 0.65));
        const bulge = pulse * 14 * frac * distFactor * (0.7 + 0.3 * Math.sin(time * 24));
        const px = xBase + bulgeDir * bulge;
        if (r === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    }

    // Rear support stanchions
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(frontX, topY);
    ctx.lineTo(backX, topY + 6);
    ctx.lineTo(backX, botY - 6);
    ctx.lineTo(frontX, botY);
    ctx.stroke();

    // Elevated crossbar & goalposts
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(frontX, topY);
    ctx.lineTo(frontX, botY);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(frontX, topY, GOAL.postRadius, 0, Math.PI * 2);
    ctx.arc(frontX, botY, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGoals(ctx, netState, time) {
    drawSingleGoal(ctx, true, netState.leftPulse, netState.leftHitY, time);
    drawSingleGoal(ctx, false, netState.rightPulse, netState.rightHitY, time);
  }

  function drawFloodlights(ctx, excitement, time) {
    const beamAlpha = 0.055 + excitement * 0.055 * (0.6 + 0.4 * Math.sin(time * 12));
    const towers = [
      [34, 42, 340, 260],
      [STAGE.width - 34, 42, STAGE.width - 340, 260],
      [34, STAGE.height - 34, 340, STAGE.height - 240],
      [STAGE.width - 34, STAGE.height - 34, STAGE.width - 340, STAGE.height - 240],
    ];
    ctx.save();
    for (const [sx, sy, tx, ty] of towers) {
      const grad = ctx.createLinearGradient(sx, sy, tx, ty);
      grad.addColorStop(0, `rgba(254, 249, 195, ${beamAlpha * 1.9})`);
      grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx - 95, ty + 85);
      ctx.lineTo(tx + 95, ty - 85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    drawBase,
    drawCrowd,
    drawCornerFlags,
    drawGoals,
    drawFloodlights,
  };
}
