// Midnight Midway — the rules. One job: the game state machine, the score,
// the multiplier, ball save, multiball and the bonus count. The table moves
// the ball; this file decides what a touch is worth.

import { PHYSICS, SCORE } from './config.js';
import { FLIPPER_GEOM, PLUNGER, BUMPERS, ROLLOVERS, DROP_TARGETS, RAMPS, stepBall, serveBall } from './table.js';

export const SCREENS = ['title', 'ready', 'playing', 'bonus', 'gameover'];

function loadHighScore() {
  try {
    return Number(localStorage.getItem('midnight-midway-high')) || 0;
  } catch (err) {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    localStorage.setItem('midnight-midway-high', String(value));
  } catch (err) {
    // A hosted table may not keep storage; the score still counts this game.
  }
}

export function makeFlipper(side) {
  const geom = FLIPPER_GEOM[side];
  return {
    side,
    pivotX: geom.pivotX,
    pivotY: geom.pivotY,
    angle: side === 'left' ? PHYSICS.flipperRestLeft : PHYSICS.flipperRestRight,
    omega: 0,
    pressed: false,
  };
}

export function newGameState(seed) {
  return {
    seed,
    time: 0,
    screen: 'title',
    score: 0,
    highScore: loadHighScore(),
    multiplier: 1,
    ballNumber: 1,
    balls: [],
    flippers: { left: makeFlipper('left'), right: makeFlipper('right') },
    plunger: { charging: false, charge: 0 },
    lit: {
      rollovers: [false, false, false],
      dropTargets: [false, false, false],
      rampLit: [false, false],
    },
    rampsDone: [false, false],
    flash: {
      bumper: [0, 0, 0],
      sling: { left: 0, right: 0 },
      ramp: [0, 0],
    },
    lastBumperAt: -999,
    ballSaveUntil: 0,
    multiballUntil: 0,
    bonus: { total: 0, shown: 0, counting: false, endsAt: 0 },
    message: { text: '', until: 0 },
    sounds: [],
    shake: 0,
  };
}

function showMessage(state, text, seconds) {
  state.message.text = text;
  state.message.until = state.time + seconds;
}

function addScore(state, points) {
  const mult = state.multiplier * (state.time < state.multiballUntil ? 2 : 1);
  state.score += points * mult;
}

function startBall(state) {
  state.lit.rollovers = [false, false, false];
  state.lit.dropTargets = [false, false, false];
  state.lit.rampLit = [false, false];
  state.rampsDone = [false, false];
  state.multiplier = 1;
  state.multiballUntil = 0;
  reserveBall(state);
}

/** Serve a fresh ball without resetting the ball's lit features: a save. */
function reserveBall(state) {
  state.balls = [{
    x: PLUNGER.x, y: PLUNGER.restY, vx: 0, vy: 0,
    r: PHYSICS.ballRadius, ramp: null, rampAngle: 0, rampSpeed: 0, active: false,
  }];
  serveBall(state.balls[0]);
  state.plunger.charge = 0;
  state.plunger.charging = false;
  state.screen = 'ready';
}

function launchBall(state) {
  const ball = state.balls[0];
  const power = 0.35 + 0.65 * state.plunger.charge;
  ball.vy = -PHYSICS.plungerMaxSpeed * power;
  ball.vx = 0;
  state.ballSaveUntil = state.time + PHYSICS.ballSaveSeconds;
  state.screen = 'playing';
  state.sounds.push('launch');
}

function triggerMultiball(state) {
  showMessage(state, 'MULTIBALL!', 2.5);
  state.sounds.push('multiball');
  state.multiballUntil = state.time + 20;
  // Two extra balls drop in from the top lanes and join the one in play.
  for (let i = 0; i < 2; i += 1) {
    const ball = {
      x: 300 + i * 300, y: 260, vx: (i === 0 ? -140 : 140), vy: 60,
      r: PHYSICS.ballRadius, ramp: null, rampAngle: 0, rampSpeed: 0, active: true,
    };
    state.balls.push(ball);
  }
  state.rampsDone = [false, false];
}

function endBall(state) {
  // The end-of-ball bonus: lit lanes, downed targets and ramps this ball.
  const lanes = state.lit.rollovers.filter(Boolean).length;
  const targets = state.lit.dropTargets.filter(Boolean).length;
  const ramps = state.rampsDone.filter(Boolean).length;
  const total = lanes * 500 + targets * 250 + ramps * 1000;
  state.bonus.total = total;
  state.bonus.shown = 0;
  state.bonus.counting = true;
  state.bonus.endsAt = state.time + 2.2;
  state.multiballUntil = 0;
  state.screen = 'bonus';
  state.sounds.push('bonus');
}

function nextBallOrGameOver(state) {
  state.bonus.counting = false;
  state.score += state.bonus.total;
  if (state.ballNumber >= PHYSICS.ballsPerGame) {
    state.screen = 'gameover';
    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.score);
      showMessage(state, 'NEW HIGH SCORE!', 4);
    }
    state.sounds.push('gameover');
  } else {
    state.ballNumber += 1;
    startBall(state);
  }
}

function onDrain(state) {
  const live = state.balls.filter((b) => b.active);
  if (live.length > 0) {
    // Multiball: losing one ball is not losing the ball.
    return;
  }
  if (state.time < state.ballSaveUntil) {
    showMessage(state, 'BALL SAVED!', 1.6);
    state.sounds.push('save');
    reserveBall(state);
    state.ballSaveUntil = state.time + PHYSICS.ballSaveSeconds;
    return;
  }
  state.sounds.push('drain');
  endBall(state);
}

function consumeEvents(state, events) {
  for (const event of events) {
    if (event.type === 'bumper') {
      addScore(state, SCORE.bumper);
      state.flash.bumper[event.id] = state.time + 0.35;
      state.lastBumperAt = state.time;
      state.sounds.push('bumper');
    } else if (event.type === 'sling') {
      addScore(state, SCORE.sling);
      state.flash.sling[event.side] = state.time + 0.3;
      state.sounds.push('sling');
    } else if (event.type === 'rollover') {
      state.lit.rollovers[event.id] = true;
      addScore(state, SCORE.rollover);
      state.sounds.push('rollover');
      if (state.lit.rollovers.every(Boolean)) {
        addScore(state, SCORE.rolloverSet);
        state.multiplier = Math.min(SCORE.maxMultiplier, state.multiplier + 1);
        showMessage(state, 'ALL LANES — MULTIPLIER x' + state.multiplier, 2);
        state.sounds.push('lanes');
        state.lit.rollovers = [false, false, false];
      }
    } else if (event.type === 'drop') {
      state.lit.dropTargets[event.id] = true;
      addScore(state, SCORE.dropTarget);
      state.sounds.push('drop');
      if (state.lit.dropTargets.every(Boolean)) {
        addScore(state, SCORE.dropSet);
        showMessage(state, 'TARGETS DOWN — RAMPS LIT', 2);
        state.sounds.push('targets');
        state.lit.dropTargets = [false, false, false];
        state.lit.rampLit = [true, true];
      }
    } else if (event.type === 'rampEnter') {
      state.sounds.push('ramp');
    } else if (event.type === 'rampComplete') {
      const lit = state.lit.rampLit[event.id];
      addScore(state, lit ? SCORE.rampLit : SCORE.ramp);
      state.lit.rampLit[event.id] = false;
      state.flash.ramp[event.id] = state.time + 1.2;
      state.rampsDone[event.id] = true;
      state.sounds.push('rampDone');
      if (state.time - state.lastBumperAt < 3) {
        addScore(state, SCORE.combo);
        showMessage(state, 'COMBO +' + SCORE.combo, 1.4);
      }
      if (state.rampsDone.every(Boolean) && state.time >= state.multiballUntil) {
        triggerMultiball(state);
      }
    } else if (event.type === 'drain') {
      onDrain(state);
    }
  }
}

function stepFlipper(flipper, pressed, dt) {
  const rest = flipper.side === 'left' ? PHYSICS.flipperRestLeft : PHYSICS.flipperRestRight;
  const up = flipper.side === 'left' ? PHYSICS.flipperUpLeft : PHYSICS.flipperUpRight;
  const target = pressed ? up : rest;
  const speed = pressed ? PHYSICS.flipperUpSpeed : PHYSICS.flipperDownSpeed;
  const old = flipper.angle;
  const diff = target - old;
  const maxMove = speed * dt;
  if (Math.abs(diff) <= maxMove) {
    flipper.angle = target;
  } else {
    flipper.angle = old + Math.sign(diff) * maxMove;
  }
  flipper.omega = (flipper.angle - old) / dt;
  flipper.pressed = pressed;
}

/**
 * Advance the whole game one fixed step.
 * `input` is {left, right, launch, startPressed, launchReleased}.
 * Sounds made this step are left in state.sounds for the caller to play.
 */
export function stepGame(state, input, dt) {
  state.time += dt;

  // Flippers follow the controls on every screen so the table feels alive.
  stepFlipper(state.flippers.left, input.left, dt);
  stepFlipper(state.flippers.right, input.right, dt);

  if (state.screen === 'title') {
    if (input.startPressed) {
      state.ballNumber = 1;
      state.score = 0;
      startBall(state);
      state.sounds.push('start');
    }
    return;
  }

  if (state.screen === 'gameover') {
    if (input.startPressed) {
      state.ballNumber = 1;
      state.score = 0;
      startBall(state);
      state.sounds.push('start');
    }
    return;
  }

  if (state.screen === 'ready') {
    const ball = state.balls[0];
    ball.x = PLUNGER.x;
    ball.y = PLUNGER.restY;
    ball.vx = 0;
    ball.vy = 0;
    if (input.launch) {
      state.plunger.charging = true;
      state.plunger.charge = Math.min(1, state.plunger.charge + dt * 1.5);
    } else if (input.launchReleased && state.plunger.charging) {
      state.plunger.charging = false;
      launchBall(state);
    }
    return;
  }

  if (state.screen === 'bonus') {
    // Count the bonus up over the bonus window, then move on.
    const progress = Math.min(1, 1 - (state.bonus.endsAt - state.time) / 2.2);
    state.bonus.shown = Math.round(state.bonus.total * progress);
    if (state.time >= state.bonus.endsAt) {
      nextBallOrGameOver(state);
    }
    return;
  }

  // Playing: step every live ball through the table and score what it touches.
  const events = [];
  for (const ball of state.balls) {
    stepBall(ball, state.flippers, state.lit, dt, events);
  }
  state.balls = state.balls.filter((b) => b.active || b.ramp !== null);
  consumeEvents(state, events);

  // A weak launch falls back down the lane and rests on the plunger: let
  // the player launch again instead of losing the ball.
  if (state.screen === 'playing' && state.balls.length === 1) {
    const ball = state.balls[0];
    if (
      ball.active &&
      ball.x > PLUNGER.laneLeft &&
      ball.x < PLUNGER.laneRight &&
      ball.y > 1100 &&
      Math.hypot(ball.vx, ball.vy) < 40
    ) {
      reserveBall(state);
    }
  }
}
