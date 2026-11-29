// input.js — keyboard and mouse state for NEON CLASH.
// P1: A/D move, W jump, S block, F light, G heavy, H special.
// P2: Arrow keys move/jump/block, comma light, period heavy, slash special.
// Enter start/confirm, R rematch, M mute, Esc menu. Mouse clicks every menu button.
// Attacks go through a 120 ms input buffer so a press just before recovery ends
// still comes out when the fighter is free again.

export const KEYMAPS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    light: 'Comma', heavy: 'Period', special: 'Slash',
  },
};

export const SYSTEM_KEYS = {
  start: 'Enter', rematch: 'KeyR', mute: 'KeyM', menu: 'Escape',
};

export function createInput() {
  return {
    held: new Set(), // currently held physical codes
    pressed: [], // { code, at } presses since last consume, for edge detection
    buffer: [], // { player, action, at } buffered attack presses
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    anyKeyAt: 0,
  };
}

export function attachInput(input, element) {
  const now = () => performance.now();
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Slash'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.held.add(e.code);
      input.pressed.push({ code: e.code, at: now() });
      input.anyKeyAt = now();
    }
  });
  window.addEventListener('keyup', (e) => {
    input.held.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.held.clear();
  });
  element.addEventListener('mousemove', (e) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (element.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (element.height / rect.height);
  });
  element.addEventListener('click', (e) => {
    const rect = element.getBoundingClientRect();
    input.mouse.clickX = (e.clientX - rect.left) * (element.width / rect.width);
    input.mouse.clickY = (e.clientY - rect.top) * (element.height / rect.height);
    input.mouse.clicked = true;
  });
}

export function isHeld(input, code) {
  return input.held.has(code);
}

export function wasPressed(input, code) {
  const idx = input.pressed.findIndex((p) => p.code === code);
  if (idx === -1) return false;
  input.pressed.splice(idx, 1);
  return true;
}

export function consumePressed(input) {
  input.pressed.length = 0;
}

export function bufferAttack(input, player, action) {
  input.buffer.push({ player, action, at: performance.now() });
}

export function takeBufferedAttack(input, player, maxAgeMs) {
  const now = performance.now();
  input.buffer = input.buffer.filter((b) => now - b.at <= maxAgeMs);
  const idx = input.buffer.findIndex((b) => b.player === player);
  if (idx === -1) return null;
  return input.buffer.splice(idx, 1)[0].action;
}

// input.js — second half: per-player movement intent and click helpers.
// Movement reads held keys every frame; attacks are edge-triggered through the
// buffer, so holding F does not machine-gun jabs — one press, one move.

export function moveIntent(input, player) {
  const map = KEYMAPS[player];
  const left = isHeld(input, map.left);
  const right = isHeld(input, map.right);
  return (right ? 1 : 0) - (left ? 1 : 0);
}

export function jumpPressed(input, player) {
  return wasPressed(input, KEYMAPS[player].jump);
}

export function blockHeld(input, player) {
  return isHeld(input, KEYMAPS[player].block);
}

export function queueAttackPresses(input) {
  // Call once per frame: turn fresh attack key presses into buffered attacks.
  for (const player of ['p1', 'p2']) {
    const map = KEYMAPS[player];
    if (wasPressed(input, map.light)) bufferAttack(input, player, 'light');
    if (wasPressed(input, map.heavy)) bufferAttack(input, player, 'heavy');
    if (wasPressed(input, map.special)) bufferAttack(input, player, 'special');
  }
}

export function consumeClick(input) {
  const clicked = input.mouse.clicked;
  input.mouse.clicked = false;
  return clicked ? { x: input.mouse.clickX, y: input.mouse.clickY } : null;
}

export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function anyAttackPressed(input) {
  return input.pressed.some((p) => Object.values(KEYMAPS.p1).includes(p.code)
    || Object.values(KEYMAPS.p2).includes(p.code));
}
