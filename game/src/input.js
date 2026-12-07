// Keyboard and mouse input, read every frame and handed to the world as one
// small object. Keys: WASD or arrows to move, Shift to sprint, Space or J to
// pass, K or X to shoot, P or Esc to pause, Enter to start, R to restart.
// Clicking the pitch passes the ball toward the click.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouse = null; // {x, y} in canvas pixels, set by a click, consumed once
  let mouseDown = false;

  function codeOf(event) {
    return event.code || event.key;
  }

  function onKeyDown(event) {
    const code = codeOf(event);
    if (MOVE_KEYS[code] || code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown') {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(code);
    down.add(code);
  }

  function onKeyUp(event) {
    down.delete(codeOf(event));
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouse = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    mouseDown = true;
  }

  function onPointerUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  function moveVector() {
    let x = 0;
    let y = 0;
    for (const code of down) {
      const vector = MOVE_KEYS[code];
      if (vector) {
        x += vector[0];
        y += vector[1];
      }
    }
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  /** Read this frame's input and clear the edge-triggered bits. */
  function read() {
    const out = {
      move: moveVector(),
      sprint: down.has('ShiftLeft') || down.has('ShiftRight'),
      pass: pressed.has('Space') || pressed.has('KeyJ'),
      shoot: pressed.has('KeyK') || pressed.has('KeyX'),
      confirm: pressed.has('Enter') || pressed.has('NumpadEnter'),
      pause: pressed.has('KeyP') || pressed.has('Escape'),
      restart: pressed.has('KeyR'),
      passTarget: mouse,
      mouseDown,
    };
    pressed.clear();
    mouse = null;
    return out;
  }

  return { read };
}
