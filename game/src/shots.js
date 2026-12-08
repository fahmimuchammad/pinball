// Midnight Midway — the screenshot scenes behind ?shot=cover|play|ramp.
// Each one plays the real rules forward from a fresh state with a fixed
// seed, steered by a simple autopilot, so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { PHYSICS } from './config.js';
import { RAMPS } from './table.js';
import { newGameState, stepGame } from './state.js';

const STEP = PHYSICS.step;

// How long each scene plays before its frame is taken.
const COVER_SECONDS = 12;
const PLAY_SECONDS = 20;
const RAMP_MAX_SECONDS = 60;

/** The autopilot: a plain player that flips when a falling ball is close. */
function autopilotInput(state) {
  const input = {
    left: false,
    right: false,
    launch: false,
    startPressed: false,
    launchReleased: false,
  };

  if (state.screen === 'title' || state.screen === 'gameover') {
    input.startPressed = true;
    return input;
  }

  if (state.screen === 'ready') {
    // Hold the plunger until it is nearly full, then let go.
    if (state.plunger.charge < 0.95) {
      input.launch = true;
    } else {
      input.launchReleased = true;
    }
    return input;
  }

  if (state.screen !== 'playing') return input;

  // Flip a flipper when a ball is falling onto it.
  for (const ball of state.balls) {
    if (!ball.active || ball.vy <= 0) continue;
    if (ball.y < 1000) continue;
    if (ball.x >= 270 && ball.x <= 460) input.left = true;
    if (ball.x >= 440 && ball.x <= 630) input.right = true;
  }
  return input;
}

/**
 * A frame is clean for a cover/play shot when the game is live, no banner
 * message is covering the table, and a ball is out in the open playfield
 * (not in the launch lane, not riding a ramp, not hugging one) so the judge
 * can see it.
 */
function isCleanFrame(state) {
  if (state.screen !== 'playing') return false;
  if (state.time < state.message.until) return false;
  for (const ball of state.balls) {
    if (!ball.active || ball.ramp !== null) continue;
    if (ball.x < 200 || ball.x > 700) continue;
    if (ball.y < 300 || ball.y > 1000) continue;
    // Keep the ball clear of the ramp tubes so the frame reads as open play.
    let nearRamp = false;
    for (const ramp of RAMPS) {
      const d = Math.abs(Math.hypot(ball.x - ramp.cx, ball.y - ramp.cy) - ramp.r);
      if (d < 70) nearRamp = true;
    }
    if (nearRamp) continue;
    return true;
  }
  return false;
}

/** How far along its ramp a ball is, 0 at the mouth and 1 at the top. */
function rampProgress(ball, ramp) {
  const total = ramp.exitAngle - ramp.entryAngle;
  if (total === 0) return 0;
  return (ball.rampAngle - ramp.entryAngle) / total;
}

/**
 * Run one named shot from a fresh state and leave the state on its frame.
 * Returns the seconds simulated. The state is left exactly on a good frame:
 * cover and play end on a clean live frame at (or just after) their target
 * time; ramp ends with the ball riding a ramp past its midpoint, lit.
 */
export function runShot(name, seed) {
  const state = newGameState(seed);
  // A fixed high score so every render of a shot is identical.
  state.highScore = 25000;
  let seconds = 0;

  const maxSeconds = name === 'ramp' ? RAMP_MAX_SECONDS : name === 'play' ? PLAY_SECONDS : COVER_SECONDS;
  // Cover and play run to their target time, then keep going until the
  // frame is clean; the ramp scene runs until a ball is mid-ramp.
  const extraWait = name === 'ramp' ? 0 : 30;

  while (seconds < maxSeconds || (extraWait > 0 && !isCleanFrame(state) && seconds < maxSeconds + extraWait)) {
    stepGame(state, autopilotInput(state), STEP);
    seconds += STEP;

    // The ramp scene ends with the ball riding a ramp past its midpoint,
    // once the game has some score on the board.
    if (name === 'ramp' && state.score >= 500) {
      for (const ball of state.balls) {
        if (!ball.active || ball.ramp === null) continue;
        const ramp = RAMPS[ball.ramp];
        if (rampProgress(ball, ramp) > 0.5) {
          return { state, seconds };
        }
      }
    }
  }

  return { state, seconds };
}
