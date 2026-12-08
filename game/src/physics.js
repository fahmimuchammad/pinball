// Pure collision math. One job: move a ball and bounce it off segments and
// circles. No game rules here — the table owns what a hit means.

/**
 * Closest point on the segment (ax,ay)-(bx,by) to (px,py).
 * Returns [x, y, t] where t is how far along the segment the point sits.
 */
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  return [ax + dx * t, ay + dy * t, t];
}

/**
 * Push a ball out of a solid segment and bounce it.
 * The ball is {x, y, vx, vy, r}. The segment is a wall with a restitution.
 * Returns true when a collision happened.
 */
export function collideSegment(ball, ax, ay, bx, by, restitution) {
  const [cx, cy] = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.hypot(nx, ny);
  if (dist >= ball.r || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  // Push the ball out so it rests exactly on the wall.
  ball.x = cx + nx * ball.r;
  ball.y = cy + ny * ball.r;
  // Reflect the part of the velocity that points into the wall.
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= (1 + restitution) * into * nx;
    ball.vy -= (1 + restitution) * into * ny;
  }
  return true;
}

/**
 * Push a ball out of a solid circle and bounce it.
 * Returns true when a collision happened.
 */
export function collideCircle(ball, cx, cy, radius, restitution) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const minDist = ball.r + radius;
  let dist = Math.hypot(nx, ny);
  if (dist >= minDist || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= (1 + restitution) * into * nx;
    ball.vy -= (1 + restitution) * into * ny;
  }
  return true;
}

/**
 * Bounce a ball off a moving segment (a flipper). The segment runs from the
 * pivot (ax,ay) to (bx,by), has a thickness of `radius` on each side of its
 * centreline, and spins with angular velocity omega (radians per second,
 * positive when the tip sweeps counter-clockwise in the canvas plane where
 * y grows downward). The contact point's surface velocity is added to the
 * bounce, which is what makes a flipper launch the ball.
 * Returns true when a collision happened.
 */
export function collideMovingSegment(ball, ax, ay, bx, by, omega, radius, restitution) {
  const [cx, cy, t] = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const minDist = ball.r + radius;
  let dist = Math.hypot(nx, ny);
  if (dist >= minDist || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  // Surface velocity at the contact point: omega cross r, where
  // r = contact - pivot. In canvas coords (y down) that is
  // (-omega * ry, omega * rx).
  const rx = cx - ax;
  const ry = cy - ay;
  const svx = -omega * ry;
  const svy = omega * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const into = rvx * nx + rvy * ny;
  if (into < 0) {
    ball.vx -= (1 + restitution) * into * nx;
    ball.vy -= (1 + restitution) * into * ny;
  }
  return true;
}

/** Clamp a ball's speed so a freak bounce can never tunnel through a wall. */
export function clampSpeed(ball, maxSpeed) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > maxSpeed) {
    const k = maxSpeed / speed;
    ball.vx *= k;
    ball.vy *= k;
  }
}
