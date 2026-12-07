// Keyboard and mouse input manager with shot charging, smart pass/WASD support, and UI click queue.

export const ACT_CONFIRM = 1;
export const ACT_PAUSE = 2;
export const ACT_MUTE = 4;
export const ACT_PASS = 8;
export const ACT_THROUGH = 16;
export const ACT_SHOT_RELEASE = 32;

const PREVENT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export function createInput(canvas, clientToStage) {
  const held = new Set();
  const clicks = [];
  let actions = 0;
  let pointerX = 640;
  let pointerY = 371;
  let pointerActive = false;

  let spaceDownAt = 0;
  let spaceCharging = false;
  let mouseDownAt = 0;
  let mouseCharging = false;
  let sDownAt = 0;
  let sUsedForMove = false;
  let lastShotCharge = 0;

  function usingArrows() {
    return (
      held.has('ArrowUp') ||
      held.has('ArrowDown') ||
      held.has('ArrowLeft') ||
      held.has('ArrowRight')
    );
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (PREVENT_KEYS.has(code)) event.preventDefault();
    if (event.repeat) return;

    held.add(code);

    if (code === 'Enter') {
      actions |= ACT_CONFIRM;
    } else if (code === 'KeyP' || code === 'Escape') {
      actions |= ACT_PAUSE;
    } else if (code === 'KeyM') {
      actions |= ACT_MUTE;
    } else if (code === 'KeyX') {
      actions |= ACT_PASS;
    } else if (code === 'KeyE' || code === 'KeyQ') {
      actions |= ACT_THROUGH;
    } else if (code === 'KeyS') {
      if (usingArrows()) {
        actions |= ACT_PASS;
        sUsedForMove = true;
      } else {
        sDownAt = performance.now();
        sUsedForMove = held.has('KeyW') || held.has('KeyA') || held.has('KeyD');
      }
    } else if (code === 'Space') {
      actions |= ACT_CONFIRM;
      spaceDownAt = performance.now();
      spaceCharging = true;
    }
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    held.delete(code);

    if (code === 'Space' && spaceCharging) {
      const heldMs = performance.now() - spaceDownAt;
      lastShotCharge = Math.min(1, Math.max(0.18, heldMs / 520));
      actions |= ACT_SHOT_RELEASE;
      spaceCharging = false;
    } else if (code === 'KeyS' && !sUsedForMove && sDownAt > 0) {
      const heldMs = performance.now() - sDownAt;
      if (heldMs < 210) {
        actions |= ACT_PASS;
      }
      sDownAt = 0;
    }
  });

  window.addEventListener('blur', () => {
    held.clear();
    spaceCharging = false;
    mouseCharging = false;
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const pt = clientToStage(event.clientX, event.clientY);
    pointerX = pt.x;
    pointerY = pt.y;
    pointerActive = true;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const pt = clientToStage(event.clientX, event.clientY);
    pointerX = pt.x;
    pointerY = pt.y;
    pointerActive = true;

    if (event.button === 2) {
      actions |= ACT_PASS;
      return;
    }
    if (event.button === 0) {
      clicks.push({ x: pt.x, y: pt.y });
      mouseDownAt = performance.now();
      mouseCharging = true;
    }
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button !== 0 || !mouseCharging) return;
    const heldMs = performance.now() - mouseDownAt;
    mouseCharging = false;
    if (heldMs >= 200) {
      lastShotCharge = Math.min(1, (heldMs - 140) / 480);
      actions |= ACT_SHOT_RELEASE;
    } else {
      actions |= ACT_PASS;
    }
  });

  function readMovement() {
    let dx = 0;
    let dy = 0;
    if (held.has('ArrowLeft') || held.has('KeyA')) dx -= 1;
    if (held.has('ArrowRight') || held.has('KeyD')) dx += 1;
    if (held.has('ArrowUp') || held.has('KeyW')) dy -= 1;
    if (held.has('ArrowDown') || held.has('KeyS')) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    if (dx !== 0 || dy !== 0) {
      sUsedForMove = true;
    }

    const sprinting = held.has('ShiftLeft') || held.has('ShiftRight');
    return { dx, dy, sprinting };
  }

  function currentCharge() {
    const now = performance.now();
    if (spaceCharging) return Math.min(1, (now - spaceDownAt) / 520);
    if (mouseCharging) {
      const heldMs = now - mouseDownAt;
      return heldMs > 120 ? Math.min(1, (heldMs - 120) / 480) : 0;
    }
    return 0;
  }

  function cancelMouseCharge() {
    mouseCharging = false;
  }

  function takeState() {
    const takenActions = actions;
    const takenClicks = clicks.splice(0, clicks.length);
    actions = 0;
    return {
      move: readMovement(),
      actions: takenActions,
      shotCharge: lastShotCharge,
      charging: currentCharge(),
      pointer: { x: pointerX, y: pointerY, active: pointerActive },
      clicks: takenClicks,
    };
  }

  return { takeState, cancelMouseCharge };
}
