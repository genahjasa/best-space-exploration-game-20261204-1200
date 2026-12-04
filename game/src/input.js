// Keyboard and pointer input. Held keys steer and thrust; one-shot presses
// (confirm, pause, scan, land) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// A mouse click selects a site (or clears the selection) through a callback
// the game supplies, since only the renderer knows where the camera sits.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_LAND = 8;

const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);
const LAND = new Set(['KeyL']);

export function createInput(target, onClick) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (TURN_LEFT.has(event.code)) left = true;
    else if (TURN_RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (LAND.has(event.code)) {
      if (!event.repeat) actions |= ACTION_LAND;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_LEFT.has(event.code)) left = false;
    else if (TURN_RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    thrust = false;
    brake = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    if (onClick) onClick(event.clientX, event.clientY);
  });

  return {
    /** The held steering and thrust state, as the world step reads it. */
    held() {
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust,
        brake,
        scan: false,
        land: false,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
