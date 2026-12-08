// Midnight Midway — input. One job: turn keyboard and pointer into the
// four controls the rules read: left flipper, right flipper, plunger and
// start. The game never reads a key or a pointer directly.

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyZ', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'Slash', 'KeyL']);
const LAUNCH_KEYS = new Set(['ArrowDown', 'Space']);
const START_KEYS = new Set(['Enter', 'KeyP']);

export function makeInput(canvas) {
  const held = new Set();
  let startPressed = false;
  let launchReleased = false;
  let pointerLeft = false;
  let pointerRight = false;
  let pointerLaunch = false;

  function keyToControl(code) {
    if (LEFT_KEYS.has(code)) return 'left';
    if (RIGHT_KEYS.has(code)) return 'right';
    if (LAUNCH_KEYS.has(code)) return 'launch';
    return null;
  }

  function onKeyDown(event) {
    if (START_KEYS.has(event.code)) {
      startPressed = true;
      event.preventDefault();
      return;
    }
    const control = keyToControl(event.code);
    if (control) {
      held.add(control);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const control = keyToControl(event.code);
    if (control) {
      held.delete(control);
      if (control === 'launch') launchReleased = true;
      event.preventDefault();
    }
  }

  // Pointer: left half flips left, right half flips right, and a press
  // inside the plunger lane charges the plunger. The HUD's start button is
  // the whole upper band, so a click anywhere up there starts the game.
  function pointerControl(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 900;
    const y = ((event.clientY - rect.top) / rect.height) * 1200;
    if (y < 96) return 'start';
    if (x >= 812 && y > 900) return 'launch';
    return x < 450 ? 'left' : 'right';
  }

  function onPointerDown(event) {
    const control = pointerControl(event);
    if (control === 'start') {
      startPressed = true;
      return;
    }
    if (control === 'left') pointerLeft = true;
    if (control === 'right') pointerRight = true;
    if (control === 'launch') pointerLaunch = true;
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (pointerLaunch) {
      pointerLaunch = false;
      launchReleased = true;
    }
    pointerLeft = false;
    pointerRight = false;
    event.preventDefault();
  }

  function onPointerCancel() {
    pointerLeft = false;
    pointerRight = false;
    if (pointerLaunch) {
      pointerLaunch = false;
      launchReleased = true;
    }
  }

  function onBlur() {
    held.clear();
    pointerLeft = false;
    pointerRight = false;
    if (pointerLaunch) {
      pointerLaunch = false;
      launchReleased = true;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // The snapshot the rules read each step.
    snapshot() {
      return {
        left: held.has('left') || pointerLeft,
        right: held.has('right') || pointerRight,
        launch: held.has('launch') || pointerLaunch,
        startPressed,
        launchReleased,
      };
    },
    // Edges are one-shot: the caller clears them after each step.
    clearEdges() {
      startPressed = false;
      launchReleased = false;
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    },
  };
}
