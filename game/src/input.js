// Volta Strikers — input: keyboard + mouse, in one place.
// The game reads this each frame; nothing else touches key events.

const KEYS = new Set();
let mouse = { x: 0, y: 0, clicked: false, down: false };
let justPressed = new Set();

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!KEYS.has(k)) justPressed.add(k);
    KEYS.add(k);
  });
  window.addEventListener('keyup', (e) => {
    KEYS.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => KEYS.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.down = true;
    mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

// Direction the player is pushing: WASD or arrows, normalised.
export function moveVector() {
  let x = 0, y = 0;
  if (KEYS.has('a') || KEYS.has('ArrowLeft')) x -= 1;
  if (KEYS.has('d') || KEYS.has('ArrowRight')) x += 1;
  if (KEYS.has('w') || KEYS.has('ArrowUp')) y -= 1;
  if (KEYS.has('s') || KEYS.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function sprintHeld() {
  return KEYS.has('Shift');
}

export function shootHeld() {
  return KEYS.has(' ');
}

export function passPressed() {
  return takePress('x') || takeMouseClick();
}

export function confirmPressed() {
  return takePress('Enter') || takePress(' ') || takeMouseClick();
}

export function restartPressed() {
  return takePress('r') || takePress('Enter');
}

export function pausePressed() {
  return takePress('p') || takePress('Escape');
}

export function mutePressed() {
  return takePress('m');
}

function takePress(key) {
  if (justPressed.has(key)) {
    justPressed.delete(key);
    return true;
  }
  return false;
}

function takeMouseClick() {
  if (mouse.clicked) {
    mouse.clicked = false;
    return true;
  }
  return false;
}

export function mousePos() {
  return { x: mouse.x, y: mouse.y };
}

// Call once per frame, after the game has read the presses.
export function endFrameInput() {
  justPressed.clear();
  mouse.clicked = false;
}
