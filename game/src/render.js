// Midnight Midway — the look. One job: draw the whole table on the canvas
// from the game state. Everything is drawn in the 900x1200 logical space;
// the boot code scales the canvas to the window. All pulsing is driven by
// the simulation clock, so a fixed seed renders the same frame every time.

import { VIEW, HUD, COLOURS, PHYSICS } from './config.js';
import { WALLS, BUMPERS, ROLLOVERS, DROP_TARGETS, SLINGS, RAMPS, PLUNGER, rampPoint, flipperTip } from './table.js';

const TITLE_FONT = '"Arial Black", Arial, sans-serif';
const BODY_FONT = 'Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, time) {
  const g = ctx.createRadialGradient(450, 480, 60, 450, 600, 780);
  g.addColorStop(0, '#171740');
  g.addColorStop(0.6, '#0e0e26');
  g.addColorStop(1, COLOURS.felt);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // A quiet field of stars above the arch.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const stars = [
    [90, 180, 1.6], [180, 140, 1.2], [300, 130, 1.8], [430, 118, 1.2],
    [560, 130, 1.6], [700, 150, 1.2], [800, 210, 1.8], [120, 260, 1.2],
    [760, 300, 1.2], [60, 420, 1.4], [850, 430, 1.4], [240, 200, 1.1],
    [660, 190, 1.1], [520, 150, 1.3], [380, 160, 1.1],
  ];
  for (const [x, y, r] of stars) {
    const tw = 0.55 + 0.45 * Math.sin(time * 2 + x * 0.05);
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The midway sign: the game's name arched over the top of the table.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 34px ${TITLE_FONT}`;
  ctx.shadowColor = COLOURS.pink;
  ctx.shadowBlur = 18;
  ctx.fillStyle = COLOURS.pink;
  ctx.fillText('MIDNIGHT MIDWAY', 450, 150);
  ctx.shadowBlur = 0;
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.fillStyle = COLOURS.cyan;
  ctx.fillText('★  A HAUNTED CARNIVAL PINBALL  ★', 450, 182);
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.save();
  // A dark band so the score never fights the table art.
  ctx.fillStyle = 'rgba(5,5,16,0.92)';
  ctx.fillRect(0, 0, VIEW.width, HUD.height);
  ctx.strokeStyle = COLOURS.wallGlow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD.height);
  ctx.lineTo(VIEW.width, HUD.height);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLOURS.dimWhite;
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 28, 22);
  ctx.fillStyle = COLOURS.score;
  ctx.font = `900 58px ${TITLE_FONT}`;
  ctx.shadowColor = COLOURS.amber;
  ctx.shadowBlur = 12;
  ctx.fillText(String(state.score).padStart(6, '0'), 24, HUD.scoreY);
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.dimWhite;
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.fillText('HIGH', 450, 22);
  ctx.fillStyle = COLOURS.white;
  ctx.font = `900 30px ${TITLE_FONT}`;
  ctx.fillText(String(Math.max(state.highScore, state.score)).padStart(6, '0'), 450, 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.dimWhite;
  ctx.font = `700 15px ${BODY_FONT}`;
  ctx.fillText('BALL', 872, 22);
  // Ball dots: filled for balls left, hollow for balls spent.
  for (let i = 0; i < PHYSICS.ballsPerGame; i += 1) {
    const x = 800 + i * 30;
    ctx.beginPath();
    ctx.arc(x, 56, 9, 0, Math.PI * 2);
    if (i < PHYSICS.ballsPerGame - state.ballNumber + 1) {
      ctx.fillStyle = COLOURS.pink;
      ctx.fill();
    } else {
      ctx.strokeStyle = COLOURS.dimWhite;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (state.multiplier > 1) {
    ctx.fillStyle = COLOURS.amber;
    ctx.font = `900 26px ${TITLE_FONT}`;
    ctx.fillText('x' + state.multiplier, 872, 88);
  }
  if (state.time < state.multiballUntil) {
    ctx.fillStyle = COLOURS.lime;
    ctx.font = `900 22px ${TITLE_FONT}`;
    ctx.fillText('MULTIBALL x2', 450, 88);
  }
  ctx.restore();
}

function drawWalls(ctx) {
  ctx.save();
  ctx.strokeStyle = COLOURS.wall;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = COLOURS.wallGlow;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (const wall of WALLS) {
    ctx.moveTo(wall.ax, wall.ay);
    ctx.lineTo(wall.bx, wall.by);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBumpers(ctx, state) {
  for (const bumper of BUMPERS) {
    const lit = state.time < state.flash.bumper[bumper.id];
    const pulse = lit ? 1 : 0.55 + 0.2 * Math.sin(state.time * 3 + bumper.id * 2);
    ctx.save();
    ctx.shadowColor = COLOURS.pink;
    ctx.shadowBlur = lit ? 26 : 12;
    // Outer ring.
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? COLOURS.pink : '#3a1040';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = lit ? '#ffd7ef' : COLOURS.pink;
    ctx.globalAlpha = pulse;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Inner cap.
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ffffff' : '#d63384';
    ctx.fill();
    ctx.restore();
  }
}

function drawRollovers(ctx, state) {
  for (const roll of ROLLOVERS) {
    const lit = state.lit.rollovers[roll.id];
    ctx.save();
    ctx.beginPath();
    ctx.arc(roll.x, roll.y, roll.r, 0, Math.PI * 2);
    if (lit) {
      ctx.shadowColor = COLOURS.amber;
      ctx.shadowBlur = 18;
      ctx.fillStyle = COLOURS.amber;
      ctx.fill();
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.arc(roll.x, roll.y, roll.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#241a3d';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLOURS.amber;
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

function drawDropTargets(ctx, state) {
  for (const target of DROP_TARGETS) {
    const down = state.lit.dropTargets[target.id];
    ctx.save();
    if (down) {
      // Dropped: sunk into the wall, dim.
      ctx.fillStyle = '#1a1430';
      roundRect(ctx, target.x, target.y + 4, target.w, target.h - 4, 4);
      ctx.fill();
    } else {
      ctx.shadowColor = COLOURS.cyan;
      ctx.shadowBlur = 12;
      ctx.fillStyle = COLOURS.cyan;
      roundRect(ctx, target.x, target.y, target.w, target.h, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#083344';
      ctx.font = `900 11px ${TITLE_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('T' + (target.id + 1), target.x + target.w / 2, target.y + target.h / 2 + 0.5);
    }
    ctx.restore();
  }
}

function drawSlings(ctx, state) {
  for (const sling of SLINGS) {
    const lit = state.time < state.flash.sling[sling.side];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sling.ax, sling.ay);
    ctx.lineTo(sling.bx, sling.by);
    ctx.lineTo(sling.side === 'left' ? sling.bx - 8 : sling.bx + 8, sling.by + 26);
    ctx.closePath();
    ctx.fillStyle = lit ? COLOURS.lime : '#1d2b12';
    ctx.shadowColor = COLOURS.lime;
    ctx.shadowBlur = lit ? 18 : 6;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLOURS.lime;
    ctx.stroke();
    ctx.restore();
  }
}

function drawRamps(ctx, state) {
  for (const ramp of RAMPS) {
    const lit = state.lit.rampLit[ramp.id] || state.time < state.flash.ramp[ramp.id];
    const done = state.rampsDone[ramp.id];
    ctx.save();
    // The raised tube: two arcs, an outer and an inner edge, with a glow.
    ctx.strokeStyle = lit || done ? COLOURS.violet : '#4c3a86';
    ctx.lineWidth = 16;
    ctx.globalAlpha = 0.85;
    ctx.shadowColor = COLOURS.violet;
    ctx.shadowBlur = lit || done ? 20 : 8;
    ctx.beginPath();
    // From the mouth to the top, in the direction the ball travels.
    ctx.arc(ramp.cx, ramp.cy, ramp.r, ramp.entryAngle, ramp.exitAngle, ramp.dir === -1);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // The centre line the ball rides.
    ctx.strokeStyle = lit || done ? '#ede9fe' : '#8b7cc8';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(ramp.cx, ramp.cy, ramp.r, ramp.entryAngle, ramp.exitAngle, ramp.dir === -1);
    ctx.stroke();
    // The mouth: a bright gate where the ball enters.
    const [ex, ey] = rampPoint(ramp, ramp.entryAngle);
    ctx.beginPath();
    ctx.arc(ex, ey, 12, 0, Math.PI * 2);
    ctx.fillStyle = lit || done ? COLOURS.amber : '#3b2d6e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLOURS.amber;
    ctx.stroke();
    // The ramp's name, written along the top of the arc.
    ctx.fillStyle = lit || done ? COLOURS.amber : COLOURS.dimWhite;
    ctx.font = `900 15px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ramp.name, ramp.cx, ramp.cy - ramp.r - 22);
    ctx.restore();
  }
}

function drawFlippers(ctx, state) {
  for (const side of ['left', 'right']) {
    const flipper = state.flippers[side];
    const [tipX, tipY] = flipperTip(flipper);
    ctx.save();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = PHYSICS.flipperRadius * 2;
    ctx.lineCap = 'round';
    ctx.shadowColor = flipper.pressed ? COLOURS.cyan : '#64748b';
    ctx.shadowBlur = flipper.pressed ? 16 : 6;
    ctx.beginPath();
    ctx.moveTo(flipper.pivotX, flipper.pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Pivot cap.
    ctx.beginPath();
    ctx.arc(flipper.pivotX, flipper.pivotY, 9, 0, Math.PI * 2);
    ctx.fillStyle = COLOURS.cyan;
    ctx.fill();
    ctx.restore();
  }
}

function drawPlunger(ctx, state) {
  ctx.save();
  // The spring: coils that compress as the charge grows.
  const charge = state.plunger.charge;
  const topY = 1152 - charge * 26;
  ctx.strokeStyle = COLOURS.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const y = 1152 - i * 7 - charge * 5;
    ctx.moveTo(PLUNGER.x - 12, y);
    ctx.lineTo(PLUNGER.x + 12, y + 3);
  }
  ctx.stroke();
  // The plunger handle.
  ctx.fillStyle = COLOURS.amber;
  roundRect(ctx, PLUNGER.x - 14, topY - 8, 28, 12, 5);
  ctx.fill();
  // Power meter beside the lane.
  if (state.plunger.charging || charge > 0) {
    ctx.fillStyle = '#1a1430';
    roundRect(ctx, 878, 1000, 14, 140, 6);
    ctx.fill();
    ctx.fillStyle = charge > 0.66 ? COLOURS.red : charge > 0.33 ? COLOURS.amber : COLOURS.lime;
    const h = 140 * charge;
    roundRect(ctx, 878, 1000 + 140 - h, 14, h, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawBalls(ctx, state) {
  for (const ball of state.balls) {
    if (!ball.active) continue;
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(
      ball.x - 4, ball.y - 5, 1, ball.x, ball.y, ball.r + 2,
    );
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#e2e8f0');
    g.addColorStop(1, '#64748b');
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.restore();
  }
}

function drawMessage(ctx, state) {
  if (state.time >= state.message.until || !state.message.text) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 44px ${TITLE_FONT}`;
  ctx.shadowColor = COLOURS.amber;
  ctx.shadowBlur = 22;
  ctx.fillStyle = COLOURS.score;
  ctx.fillText(state.message.text, 450, 620);
  ctx.restore();
}

function drawBallSaveLamp(ctx, state) {
  const saving = state.time < state.ballSaveUntil && state.screen === 'playing';
  if (!saving) return;
  const blink = 0.5 + 0.5 * Math.sin(state.time * 8);
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.5 * blink;
  ctx.fillStyle = COLOURS.lime;
  ctx.font = `900 20px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BALL SAVE', 450, 1080);
  ctx.restore();
}

function drawOverlay(ctx, state) {
  if (state.screen === 'title') {
    ctx.save();
    ctx.fillStyle = 'rgba(5,5,16,0.72)';
    ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.score;
    ctx.font = `900 54px ${TITLE_FONT}`;
    ctx.shadowColor = COLOURS.pink;
    ctx.shadowBlur = 24;
    ctx.fillText('MIDNIGHT', 450, 420);
    ctx.fillText('MIDWAY', 450, 480);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLOURS.white;
    ctx.font = `700 22px ${BODY_FONT}`;
    ctx.fillText('A haunted carnival pinball', 450, 540);
    ctx.fillStyle = COLOURS.cyan;
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillText('Light all 3 lanes to raise the multiplier.', 450, 600);
    ctx.fillText('Drop all 3 targets to light the ramps.', 450, 630);
    ctx.fillText('Ride both ramps to start MULTIBALL.', 450, 660);
    ctx.fillStyle = COLOURS.amber;
    ctx.font = `900 26px ${TITLE_FONT}`;
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', 450, 740);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLOURS.dimWhite;
    ctx.font = `700 18px ${BODY_FONT}`;
    ctx.fillText('Z / ←  left flipper      → / /  right flipper', 450, 800);
    ctx.fillText('Hold SPACE to charge the plunger, release to launch', 450, 828);
    ctx.fillText('Mouse: click a side to flip, hold the right lane to launch', 450, 856);
    ctx.restore();
  } else if (state.screen === 'bonus') {
    ctx.save();
    ctx.fillStyle = 'rgba(5,5,16,0.6)';
    ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.amber;
    ctx.font = `900 40px ${TITLE_FONT}`;
    ctx.fillText('BONUS', 450, 560);
    ctx.fillStyle = COLOURS.score;
    ctx.font = `900 56px ${TITLE_FONT}`;
    ctx.fillText('+' + String(state.bonus.shown), 450, 630);
    ctx.restore();
  } else if (state.screen === 'gameover') {
    ctx.save();
    ctx.fillStyle = 'rgba(5,5,16,0.78)';
    ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.pink;
    ctx.font = `900 52px ${TITLE_FONT}`;
    ctx.shadowColor = COLOURS.pink;
    ctx.shadowBlur = 22;
    ctx.fillText('GAME OVER', 450, 520);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLOURS.score;
    ctx.font = `900 60px ${TITLE_FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), 450, 600);
    ctx.fillStyle = COLOURS.white;
    ctx.font = `700 22px ${BODY_FONT}`;
    ctx.fillText('HIGH  ' + String(state.highScore).padStart(6, '0'), 450, 660);
    ctx.fillStyle = COLOURS.amber;
    ctx.font = `900 26px ${TITLE_FONT}`;
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', 450, 740);
    ctx.restore();
  }
}

/** Draw the whole game for the current state. */
export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackground(ctx, state.time);
  drawWalls(ctx);
  drawRamps(ctx, state);
  drawRollovers(ctx, state);
  drawDropTargets(ctx, state);
  drawBumpers(ctx, state);
  drawSlings(ctx, state);
  drawFlippers(ctx, state);
  drawPlunger(ctx, state);
  drawBalls(ctx, state);
  drawBallSaveLamp(ctx, state);
  drawHud(ctx, state);
  drawMessage(ctx, state);
  drawOverlay(ctx, state);
}
