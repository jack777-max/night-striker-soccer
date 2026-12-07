// Keyboard and pointer input. Held keys steer the controlled player; one-shot presses
// (confirm, pause, pass) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Shooting is a charge: holding
// Space builds power, releasing it shoots. Clicking shoots toward the cursor.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX']);
const SHOOT = new Set(['Space']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, inside: false };
  let clickShot = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) ||
        RIGHT.has(event.code) || SHOOT.has(event.code) || SPRINT.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  canvas.addEventListener('pointermove', (event) => {
    mouse = { ...canvasPoint(event), inside: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    mouse = { ...point, inside: true };
    clickShot = point;
    actions |= ACTION_CONFIRM;
  });

  function isHeld(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Normalised steering vector from WASD / arrow keys. */
    moveVector() {
      const x = (isHeld(RIGHT) ? 1 : 0) - (isHeld(LEFT) ? 1 : 0);
      const y = (isHeld(DOWN) ? 1 : 0) - (isHeld(UP) ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return isHeld(SPRINT);
    },
    chargingShot() {
      return isHeld(SHOOT);
    },
    mousePosition() {
      return mouse;
    },
    /** A click-to-shoot target since the last call, or null. */
    takeClickShot() {
      const taken = clickShot;
      clickShot = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
