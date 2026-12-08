// Midnight Midway — the table itself. One job: the playfield geometry and
// what happens when the ball touches it (walls, bumpers, slingshots, ramps,
// targets, lanes, the plunger and the drain). Rules and scoring live in
// state.js; this file only moves the ball and reports events.

import { PHYSICS } from './config.js';
import { collideSegment, collideCircle, collideMovingSegment, clampSpeed, closestOnSegment } from './physics.js';

export const DRAIN_Y = 1195;

// The outer boundary: left wall, the arched top, right wall. The arch is a
// polyline so a circle-vs-segment test is all the ball ever needs.
export const WALLS = [
  // Left wall, top to bottom.
  { ax: 30, ay: 330, bx: 30, by: 1100 },
  // Arched top, left to right.
  { ax: 30, ay: 330, bx: 42, by: 235 },
  { ax: 42, ay: 235, bx: 78, by: 168 },
  { ax: 78, ay: 168, bx: 145, by: 125 },
  { ax: 145, ay: 125, bx: 245, by: 108 },
  { ax: 245, ay: 108, bx: 360, by: 102 },
  { ax: 360, ay: 102, bx: 540, by: 102 },
  { ax: 540, ay: 102, bx: 655, by: 108 },
  { ax: 655, ay: 108, bx: 755, by: 125 },
  { ax: 755, ay: 125, bx: 822, by: 168 },
  { ax: 822, ay: 168, bx: 858, by: 235 },
  { ax: 858, ay: 235, bx: 870, by: 330 },
  // Right wall, top to bottom.
  { ax: 870, ay: 330, bx: 870, by: 1150 },
  // Plunger lane divider: separates the launch lane from the playfield.
  // It stops short of the arch so a launched ball can cross over the top.
  { ax: 812, ay: 250, bx: 812, by: 1150 },
  // The lane floor: a weak launch falls back here and rests on the plunger
  // instead of draining, so the player can launch again.
  { ax: 812, ay: 1150, bx: 870, by: 1150 },
  // Left outlane divider: the lane left of it drains, right of it feeds the
  // left flipper. The outlane is narrow on purpose — most balls should land
  // in the inlane and reach the flipper, not drain for free.
  { ax: 95, ay: 940, bx: 95, by: 1110 },
  // A short guide that funnels a ball out of the left inlane onto the flipper.
  { ax: 95, ay: 940, bx: 205, by: 1005 },
  // A short guide that funnels a ball out of the right inlane onto the flipper.
  { ax: 812, ay: 940, bx: 695, by: 1005 },
  // Orbit guide: a ball coming around the top arch hugs the left wall and
  // would fall straight into the left outlane. This steep rail catches it
  // and sends it down toward the bumpers instead of letting it rest.
  { ax: 80, ay: 290, bx: 200, by: 480 },
];

export const BUMPERS = [
  { id: 0, x: 330, y: 390, r: 34 },
  { id: 1, x: 570, y: 390, r: 34 },
  { id: 2, x: 450, y: 512, r: 34 },
];

export const ROLLOVERS = [
  { id: 0, x: 300, y: 300, r: 17 },
  { id: 1, x: 450, y: 288, r: 17 },
  { id: 2, x: 600, y: 300, r: 17 },
];

// A bank of three drop targets on the left wall. The ball knocks each one
// down; the set resets once all three are down.
export const DROP_TARGETS = [
  { id: 0, x: 48, y: 636, w: 26, h: 15 },
  { id: 1, x: 48, y: 696, w: 26, h: 15 },
  { id: 2, x: 48, y: 756, w: 26, h: 15 },
];

// Slingshot rails above the flippers. A hit kicks the ball away hard.
export const SLINGS = [
  { side: 'left', ax: 205, ay: 1005, bx: 295, by: 1080 },
  { side: 'right', ax: 695, ay: 1005, bx: 605, by: 1080 },
];

// Ramps are raised arc tracks. The ball enters at the mouth, rides the arc
// while it keeps enough speed, and exits at the top. Angles are canvas
// radians (0 = east, PI/2 = south, PI = west, 3PI/2 = north).
export const RAMPS = [
  {
    id: 0,
    name: 'GHOST RAMP',
    cx: 320, cy: 640, r: 150,
    entryAngle: (100 * Math.PI) / 180,
    exitAngle: (250 * Math.PI) / 180,
    dir: 1, // travels with increasing angle
  },
  {
    id: 1,
    name: 'CARNIVAL RAMP',
    cx: 580, cy: 640, r: 150,
    entryAngle: (80 * Math.PI) / 180,
    // -70 degrees: the same point as 290, written so the angle can fall
    // from the 80 degree entry down to it without wrapping.
    exitAngle: (-70 * Math.PI) / 180,
    dir: -1, // travels with decreasing angle
  },
];

export const PLUNGER = {
  x: 840,
  restY: 1139,
  laneLeft: 812,
  laneRight: 870,
};

export const FLIPPER_GEOM = {
  left: { pivotX: 300, pivotY: 1140 },
  right: { pivotX: 600, pivotY: 1140 },
};

/** Point on a ramp arc at angle a. */
export function rampPoint(ramp, a) {
  return [ramp.cx + ramp.r * Math.cos(a), ramp.cy + ramp.r * Math.sin(a)];
}

/** Unit tangent of a ramp at angle a, in the direction the ball travels. */
export function rampTangent(ramp, a) {
  // d/da (cos a, sin a) is (-sin a, cos a); multiply by the travel direction.
  return [ramp.dir * -Math.sin(a), ramp.dir * Math.cos(a)];
}

/** Where a flipper's tip sits at angle a. */
export function flipperTip(flipper) {
  return [
    flipper.pivotX + PHYSICS.flipperLength * Math.cos(flipper.angle),
    flipper.pivotY + PHYSICS.flipperLength * Math.sin(flipper.angle),
  ];
}

function circleHitsRect(ball, rect) {
  const cx = Math.max(rect.x, Math.min(ball.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(ball.y, rect.y + rect.h));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < ball.r * ball.r;
}

/**
 * Move one ball one fixed step and report what it touched.
 * `flippers` is {left, right} with {pivotX, pivotY, angle, omega}.
 * `lit` is the live feature state (which rollovers / drop targets are lit)
 * so sensors only fire on a change. Events are pushed into `events`.
 */
export function stepBall(ball, flippers, lit, dt, events) {
  if (!ball.active) return;

  // --- Riding a ramp: the ball is constrained to the arc. ---
  if (ball.ramp !== null && ball.ramp !== undefined) {
    const ramp = RAMPS[ball.ramp];
    const [tx, ty] = rampTangent(ramp, ball.rampAngle);
    // Gravity along the tangent speeds the climb or the fall.
    ball.rampSpeed += PHYSICS.gravity * ty * dt;
    ball.rampAngle += ramp.dir * (ball.rampSpeed / ramp.r) * dt;
    const [px, py] = rampPoint(ramp, ball.rampAngle);
    ball.x = px;
    ball.y = py;
    ball.vx = tx * ball.rampSpeed;
    ball.vy = ty * ball.rampSpeed;
    const done = ramp.dir === 1
      ? ball.rampAngle >= ramp.exitAngle
      : ball.rampAngle <= ramp.exitAngle;
    if (done) {
      // Out the top: keep the tangential speed and rejoin normal physics.
      ball.ramp = null;
      ball.vx = tx * Math.max(300, ball.rampSpeed);
      ball.vy = ty * Math.max(300, ball.rampSpeed);
      events.push({ type: 'rampComplete', id: ramp.id });
    } else if (ball.rampSpeed <= 60) {
      // Ran out of steam mid-ramp: drop off and fall back down.
      ball.ramp = null;
      ball.vx = tx * 60;
      ball.vy = 120;
    }
    return;
  }

  // --- Normal flight. ---
  ball.vy += PHYSICS.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // A little air drag: the ball gradually loses steam, so it cannot bounce
  // in the top of the table forever and must eventually come down to play.
  const drag = 1 - 0.05 * dt;
  ball.vx *= drag;
  ball.vy *= drag;
  clampSpeed(ball, PHYSICS.maxBallSpeed);

  for (const wall of WALLS) {
    collideSegment(ball, wall.ax, wall.ay, wall.bx, wall.by, PHYSICS.ballRestitution);
  }

  for (const bumper of BUMPERS) {
    if (collideCircle(ball, bumper.x, bumper.y, bumper.r, PHYSICS.ballRestitution)) {
      // A pop bumper throws the ball back out, harder than it came in.
      const nx = (ball.x - bumper.x) / Math.max(1, Math.hypot(ball.x - bumper.x, ball.y - bumper.y));
      const ny = (ball.y - bumper.y) / Math.max(1, Math.hypot(ball.x - bumper.x, ball.y - bumper.y));
      ball.vx += nx * PHYSICS.bumperKick;
      ball.vy += ny * PHYSICS.bumperKick;
      clampSpeed(ball, PHYSICS.maxBallSpeed);
      events.push({ type: 'bumper', id: bumper.id });
    }
  }

  for (const sling of SLINGS) {
    if (collideSegment(ball, sling.ax, sling.ay, sling.bx, sling.by, PHYSICS.ballRestitution)) {
      const [cx, cy] = closestOnSegment(ball.x, ball.y, sling.ax, sling.ay, sling.bx, sling.by);
      let nx = ball.x - cx;
      let ny = ball.y - cy;
      const d = Math.hypot(nx, ny) || 1;
      nx /= d;
      ny /= d;
      ball.vx += nx * PHYSICS.slingKick;
      ball.vy += ny * PHYSICS.slingKick;
      clampSpeed(ball, PHYSICS.maxBallSpeed);
      events.push({ type: 'sling', side: sling.side });
    }
  }

  for (const side of ['left', 'right']) {
    const flipper = flippers[side];
    const [tipX, tipY] = flipperTip(flipper);
    collideMovingSegment(
      ball,
      flipper.pivotX, flipper.pivotY, tipX, tipY,
      flipper.omega, PHYSICS.flipperRadius, PHYSICS.ballRestitution,
    );
  }
  // A flipper can throw the ball faster than the cap; bring it back in line.
  clampSpeed(ball, PHYSICS.maxBallSpeed);

  // --- Sensors: no physical push, only a state change. ---
  for (const roll of ROLLOVERS) {
    if (!lit.rollovers[roll.id]) {
      const dx = ball.x - roll.x;
      const dy = ball.y - roll.y;
      if (dx * dx + dy * dy < (roll.r + ball.r) * (roll.r + ball.r)) {
        events.push({ type: 'rollover', id: roll.id });
      }
    }
  }

  for (const target of DROP_TARGETS) {
    if (!lit.dropTargets[target.id] && circleHitsRect(ball, target)) {
      events.push({ type: 'drop', id: target.id });
      // The target eats the ball's speed a little as it falls.
      ball.vx *= 0.55;
      ball.vy *= 0.55;
    }
  }

  // --- Ramp mouths: capture a ball that arrives with speed and direction. ---
  for (const ramp of RAMPS) {
    const [ex, ey] = rampPoint(ramp, ramp.entryAngle);
    const dx = ball.x - ex;
    const dy = ball.y - ey;
    if (dx * dx + dy * dy < 34 * 34) {
      const [tx, ty] = rampTangent(ramp, ramp.entryAngle);
      const along = ball.vx * tx + ball.vy * ty;
      if (along > 260) {
        ball.ramp = ramp.id;
        ball.rampAngle = ramp.entryAngle;
        // The ramp catches the ball and carries it: the shot is getting the
        // ball into the mouth, so the ramp guarantees enough speed to climb.
        ball.rampSpeed = Math.max(along, 1000);
        events.push({ type: 'rampEnter', id: ramp.id });
      }
    }
  }

  // --- The drain. ---
  if (ball.y > DRAIN_Y) {
    ball.active = false;
    events.push({ type: 'drain' });
  }
}

/** Park a ball on the plunger, ready to launch. */
export function serveBall(ball) {
  ball.x = PLUNGER.x;
  ball.y = PLUNGER.restY;
  ball.vx = 0;
  ball.vy = 0;
  ball.r = PHYSICS.ballRadius;
  ball.ramp = null;
  ball.rampAngle = 0;
  ball.rampSpeed = 0;
  ball.active = true;
}
