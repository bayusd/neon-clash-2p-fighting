// main.js — the game loop and screen wiring for NEON CLASH.
// Fixed timestep (60 Hz) so the fight plays the same on every machine; input is
// read once per frame and handed to world.js as per-player intents; world events
// drive the synthesised sounds; render.js draws the frame. A ?shot= scene stages
// a frozen moment instead of starting live play.

import { CONFIG } from './config.js';
import {
  createInput, attachInput, isHeld, wasPressed, moveIntent, jumpPressed,
  blockHeld, queueAttackPresses, takeBufferedAttack, consumeClick, pointInRect,
  KEYMAPS, SYSTEM_KEYS,
} from './input.js';
import { createWorld, startMatch, startRound, stepWorld } from './world.js';
import { renderFrame, buttonRects } from './render.js';
import { createAudio, ensureAudio, playWorldEvents, playRoundBell, toggleMute, playSpecialSound } from './audio.js';
import { parseShot, stageShot, isFrozenScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
attachInput(input, canvas);
const world = createWorld();
const audio = createAudio();

const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
let staged = null;
let frameCount = 0;

function currentIntents() {
  queueAttackPresses(input);
  const p1 = {
    move: moveIntent(input, 'p1'),
    jump: jumpPressed(input, 'p1'),
    block: blockHeld(input, 'p1'),
    attack: takeBufferedAttack(input, 'p1', CONFIG.match.inputBufferMs),
  };
  const p2 = {
    move: moveIntent(input, 'p2'),
    jump: jumpPressed(input, 'p2'),
    block: blockHeld(input, 'p2'),
    attack: takeBufferedAttack(input, 'p2', CONFIG.match.inputBufferMs),
  };
  return { p1, p2 };
}

function handleSystemKeys() {
  if (wasPressed(input, SYSTEM_KEYS.mute)) toggleMute(audio, world);
  if (wasPressed(input, SYSTEM_KEYS.menu)) {
    world.screen = 'title';
    world.banner = null;
  }
  if (world.screen === 'title' && wasPressed(input, SYSTEM_KEYS.start)) {
    ensureAudio(audio);
    startMatch(world);
    playRoundBell(audio);
  }
  if (world.screen === 'matchEnd' && wasPressed(input, SYSTEM_KEYS.rematch)) {
    ensureAudio(audio);
    startMatch(world);
    playRoundBell(audio);
  }
  if (world.screen === 'title' && wasPressed(input, 'KeyC')) {
    world.cpu = !world.cpu;
  }
}

function handleClicks() {
  const click = consumeClick(input);
  if (!click) return;
  ensureAudio(audio);
  const rects = buttonRects(world);
  if (world.screen === 'title') {
    if (rects.fight && pointInRect(click.x, click.y, rects.fight)) {
      startMatch(world);
      playRoundBell(audio);
    } else if (rects.cpu && pointInRect(click.x, click.y, rects.cpu)) {
      world.cpu = !world.cpu;
    } else {
      startMatch(world);
      playRoundBell(audio);
    }
  } else if (world.screen === 'matchEnd') {
    if (rects.rematch && pointInRect(click.x, click.y, rects.rematch)) {
      startMatch(world);
      playRoundBell(audio);
    } else if (rects.menu && pointInRect(click.x, click.y, rects.menu)) {
      world.screen = 'title';
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  frameCount++;
  handleSystemKeys();
  handleClicks();
  if (!isFrozenScene(staged)) {
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      const intents = currentIntents();
      // Special sounds fire on the attack start, not on the hit.
      for (const [fighter, intent] of [[world.p1, intents.p1], [world.p2, intents.p2]]) {
        if (intent.attack === 'special' && fighter.meter >= 100) playSpecialSound(audio, fighter.def.id);
      }
      stepWorld(world, STEP, intents.p1, intents.p2);
      acc -= STEP;
      guard++;
    }
    if (guard >= 5) acc = 0;
  }
  playWorldEvents(audio, world);
  renderFrame(ctx, world, input.mouse);
  // Expose a tiny debug handle for the automated play-test (no network, no eval).
  if (frameCount === 1) {
    window.__neonClash = { world, input, startMatch };
  }
}

function boot() {
  const shot = parseShot();
  if (shot) {
    staged = stageShot(world, shot);
    document.title = `NEON CLASH — shot: ${shot}`;
  }
  requestAnimationFrame(frame);
}

boot();

// main.js — second half: the play-test hook.
// The headless play-test drives the game by dispatching real keyboard events and
// reading window.__neonClash.world, so the test proves the shipped code plays:
// movement, jumps, attacks landing, health dropping, block chip, timer countdown,
// a round ending with a winner, and rematch restarting the match.

export function describeWorld(w) {
  return {
    screen: w.screen,
    round: w.round,
    timer: Math.ceil(w.timer),
    p1hp: w.p1.hp,
    p2hp: w.p2.hp,
    p1rounds: w.p1.roundsWon,
    p2rounds: w.p2.roundsWon,
    winner: w.matchWinner ? w.matchWinner.def.name : null,
  };
}
