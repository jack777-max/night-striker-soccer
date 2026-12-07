// Everything the eye sees: the night stadium, the striped pitch, the crowd, the players,
// the ball with its shadow and trail, the scoreboard, and the title, goal, pause and
// full-time overlays. The renderer only reads state; it never changes it.

import { FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStadium(state, now) {
    // Night sky around the ground.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#05081a');
    sky.addColorStop(0.5, PALETTE.night);
    sky.addColorStop(1, '#04060f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Floodlight glow from the four corners.
    for (const [lx, ly] of [[40, 20], [1240, 20], [40, 700], [1240, 700]]) {
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 260);
      glow.addColorStop(0, 'rgba(255,246,200,0.34)');
      glow.addColorStop(0.35, 'rgba(255,246,200,0.10)');
      glow.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 260, ly - 260, 520, 520);
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(lx, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stands, top and bottom, with the crowd in them.
    ctx.fillStyle = PALETTE.standTop;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.standBottom;
    ctx.fillRect(0, 656, FIELD.width, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 60, FIELD.width, 4);
    ctx.fillRect(0, 656, FIELD.width, 4);
    const excitement = state.excitement;
    for (const dot of state.crowd) {
      const jump = excitement > 0.02
        ? -Math.abs(Math.sin(dot.phase + now * 7)) * 13 * excitement
        : Math.sin(dot.phase + now * 1.2) * 0.8;
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.55 + excitement * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + jump, dot.size * (excitement > 0.4 ? 1.25 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0a0f26';
    ctx.fillRect(0, 64, FIELD.width, 8);
    ctx.fillRect(0, 648, FIELD.width, 10);
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText('PASS WITH X  •  SHOOT WITH SPACE  •  SPRINT WITH SHIFT', FIELD.width / 2, 653);
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(
        PITCH.x + (i * PITCH.width) / stripes, PITCH.y,
        PITCH.width / stripes, PITCH.height,
      );
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeStyle = PALETTE.line;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        dir === 1 ? x0 : x0 - 168, CENTRE.y - 158, 168, 316,
      );
      ctx.strokeRect(
        dir === 1 ? x0 : x0 - 62, CENTRE.y - 92, 62, 184,
      );
      ctx.fillStyle = PALETTE.line;
      ctx.beginPath();
      ctx.arc(x0 + dir * 116, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc.
      ctx.beginPath();
      ctx.arc(x0 + dir * 116, CENTRE.y, 74, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
    // Corner arcs.
    ctx.strokeStyle = PALETTE.lineSoft;
    ctx.lineWidth = 2;
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      const netX = lineX + dir * GOAL.depth;
      // Net: pale box with a mesh.
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(
        Math.min(lineX, netX), CENTRE.y - GOAL.halfHeight,
        GOAL.depth, GOAL.halfHeight * 2,
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const y = CENTRE.y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.min(lineX, netX), y);
        ctx.lineTo(Math.max(lineX, netX), y);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i += 1) {
        const x = Math.min(lineX, netX) + (i * GOAL.depth) / 3;
        ctx.beginPath();
        ctx.moveTo(x, CENTRE.y - GOAL.halfHeight);
        ctx.lineTo(x, CENTRE.y + GOAL.halfHeight);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lineX, CENTRE.y - GOAL.halfHeight);
      ctx.lineTo(netX, CENTRE.y - GOAL.halfHeight);
      ctx.moveTo(lineX, CENTRE.y + GOAL.halfHeight);
      ctx.lineTo(netX, CENTRE.y + GOAL.halfHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineX, CENTRE.y - GOAL.halfHeight - 3);
      ctx.lineTo(lineX, CENTRE.y + GOAL.halfHeight + 3);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  function drawPlayer(player, now) {
    const team = TEAMS[player.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER.radius * 0.75, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: gold ring and marker.
    if (player.controlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(now * 5) * 2;
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 14 + bob);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 24 + bob);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 24 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Kit: shaded circle, trim ring, shirt number.
    const grad = ctx.createRadialGradient(
      player.x - 4, player.y - 5, 2, player.x, player.y, PLAYER.radius + 2,
    );
    grad.addColorStop(0, team.colour);
    grad.addColorStop(1, team.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.fx * (PLAYER.radius + 3), player.y + player.fy * (PLAYER.radius + 3));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Stamina bar under the controlled player.
    if (player.controlled) {
      const w = 40;
      const x = player.x - w / 2;
      const y = player.y + PLAYER.radius + 7;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(x - 1, y - 1, w + 2, 7, 3);
      ctx.fill();
      ctx.fillStyle = player.stamina > 30 ? '#8dff6a' : '#ff5a3c';
      roundRect(x, y, w * (player.stamina / 100), 5, 2);
      ctx.fill();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Trail of a fast ball.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5 + i, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the ground, shrinking as the ball rises.
    const height = ball.z;
    const shadowScale = Math.max(0.45, 1 - height / 320);
    ctx.fillStyle = `rgba(0,0,0,${0.4 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, bigger in the air.
    const r = 7 * (1 + height / 260);
    const bx = ball.x;
    const by = ball.y - height * 0.55;
    const grad = ctx.createRadialGradient(bx - 2, by - 3, 1, bx, by, r + 1);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#c9cede');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22242e';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#22242e';
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - r * 0.55, by - r * 0.45, r * 0.16, 0, Math.PI * 2);
    ctx.arc(bx + r * 0.55, by + r * 0.4, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.fillStyle = piece.colour;
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function clockText(state) {
    const totalSeconds = Math.round((state.time / 120) * 5400);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 470;
    const h = 62;
    const x = (FIELD.width - w) / 2;
    const y = 2;
    ctx.fillStyle = 'rgba(6,10,28,0.94)';
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Top row: teams and the score.
    ctx.fillStyle = TEAMS.ember.colour;
    roundRect(x + 10, y + 8, 30, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('EMBER', x + 48, y + 21);
    ctx.font = `bold 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score.ember} - ${state.score.azure}`, FIELD.width / 2, y + 22);
    ctx.fillStyle = TEAMS.azure.colour;
    roundRect(x + w - 40, y + 8, 30, 26, 6);
    ctx.fill();
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('AZURE', x + w - 48, y + 21);
    // Bottom row: half, clock, title. Each in its own third, nothing overlaps.
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    const half = state.mode === 'over' ? 'FULL TIME' : (state.time / 120) * 90 < 45 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(half, x + 12, y + 50);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(clockText(state), FIELD.width / 2, y + 50);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('NIGHT STRIKER', x + w - 12, y + 50);
  }

  function drawHud(state, ui) {
    // Bottom-left: who you control, and the keys.
    const controlled = state.players.find((p) => p.controlled);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(6,10,28,0.78)';
    roundRect(12, FIELD.height - 46, 330, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    const label = controlled
      ? `YOU: #${controlled.number} ${controlled.name.toUpperCase()}  •  STAMINA ${Math.round(controlled.stamina)}%`
      : 'YOU: EMBER FC';
    ctx.fillText(label, 24, FIELD.height - 28);
    // Shot power meter, bottom-right, while charging.
    if (ui.charge !== null && ui.charge !== undefined) {
      const w = 220;
      const h = 20;
      const x = FIELD.width - w - 16;
      const y = FIELD.height - 44;
      ctx.fillStyle = 'rgba(6,10,28,0.85)';
      roundRect(x - 8, y - 18, w + 16, h + 28, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('SHOT POWER', x, y - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(x, y, w, h, 6);
      ctx.fill();
      const powerColour = ui.charge < 0.5 ? '#8dff6a' : ui.charge < 0.8 ? '#ffb020' : '#ff5a3c';
      ctx.fillStyle = powerColour;
      roundRect(x, y, w * ui.charge, h, 6);
      ctx.fill();
    }
  }

  function drawTitle(state, now) {
    ctx.fillStyle = 'rgba(4,7,20,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const pulse = 0.72 + Math.sin(now * 3) * 0.28;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('UNDER THE LIGHTS  •  5 v 5  •  90 MINUTES', FIELD.width / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillText('NIGHT STRIKER', FIELD.width / 2, 252);
    ctx.fillStyle = '#ffb020';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('EMBER FC  vs  AZURE FC', FIELD.width / 2, 322);
    ctx.fillStyle = '#dfe6ff';
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Dribble, pass and shoot your way to a win before the full-time whistle.', FIELD.width / 2, 372);
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillStyle = '#9aa5c7';
    ctx.fillText('WASD / ARROWS move   •   X pass   •   SPACE hold to shoot, release to strike', FIELD.width / 2, 420);
    ctx.fillText('SHIFT sprint (drains stamina)   •   CLICK shoot at the cursor   •   P pause', FIELD.width / 2, 448);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', FIELD.width / 2, 516);
    ctx.globalAlpha = 1;
  }

  function drawGoalBanner(state) {
    // The band sits high so the ball in the net shows below it.
    ctx.fillStyle = 'rgba(4,7,20,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(255,176,32,0.95)';
    ctx.fillRect(0, 150, FIELD.width, 150);
    ctx.fillStyle = '#14100a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, 210);
    const scorer = state.goalScorer;
    const team = state.goalTeam ? TEAMS[state.goalTeam] : null;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(
      scorer && team ? `${scorer.name.toUpperCase()}  •  ${team.name}  •  ${state.score.ember} - ${state.score.azure}` : '',
      FIELD.width / 2, 270,
    );
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,7,20,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = '#9aa5c7';
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Press P or Enter to play on.', FIELD.width / 2, 392);
  }

  function drawFullTime(state, now) {
    ctx.fillStyle = 'rgba(4,7,20,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 660;
    const h = 430;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(10,15,38,0.97)';
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, y + 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText(`${state.score.ember}  -  ${state.score.azure}`, FIELD.width / 2, y + 122);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText('EMBER FC  vs  AZURE FC', FIELD.width / 2, y + 178);
    const winner = state.score.ember > state.score.azure
      ? 'EMBER FC WIN THE NIGHT'
      : state.score.azure > state.score.ember
        ? 'AZURE FC WIN THE NIGHT'
        : 'HONOURS EVEN UNDER THE LIGHTS';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(winner, FIELD.width / 2, y + 214);
    ctx.fillStyle = '#9aa5c7';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('GOALSCORERS', FIELD.width / 2, y + 252);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    if (state.scorers.length === 0) {
      ctx.fillText('No goals. A night for the goalkeepers.', FIELD.width / 2, y + 286);
    } else {
      state.scorers.forEach((goal, i) => {
        const team = TEAMS[goal.team];
        ctx.fillStyle = team.colour;
        ctx.beginPath();
        ctx.arc(FIELD.width / 2 - 168, y + 284 + i * 28, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(`${goal.name}  ${goal.minute}`, FIELD.width / 2 - 152, y + 284 + i * 28);
      });
    }
    const pulse = 0.72 + Math.sin(now * 3) * 0.28;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, y + h - 40);
    ctx.globalAlpha = 1;
  }

  function drawKickoffNote(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('KICK-OFF', FIELD.width / 2, PITCH.y + PITCH.height + 26);
  }

  /** Paint one frame. `ui` carries the shot charge (0..1 or null). */
  function draw(state, screen, ui) {
    const now = performance.now() / 1000;
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawStadium(state, now);
    drawPitch();
    drawGoals();
    for (const player of state.players) drawPlayer(player, now);
    drawBall(state);
    drawConfetti(state);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, ui || {});
    if (state.mode === 'kickoff' && screen === SCREEN_PLAY) drawKickoffNote(state);
    if (state.mode === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, now);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state, now);
  }

  return { draw };
}
