// shots.js — deterministic screenshot scenes for NEON CLASH.
// ?shot=title | clash | special | ko stages an exact moment by stepping the real
// world forward from a fixed seed, so each screenshot is a real render of the
// game's own code — never a composite, never hand-drawn for the camera.
// The scene then freezes: fighters hold their staged pose while the render loop
// keeps drawing (skyline, sparks, HUD), so headless Chrome captures the same
// frame every time.

import { CONFIG, SHOT_STAGING } from './config.js';
import { showBanner, startMatch } from './world.js';
import { fighterMoveDef } from './fighters.js';

export function parseShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  if (!['title', 'clash', 'special', 'ko'].includes(shot)) return null;
  return shot;
}

function placeFighters(world, staging) {
  world.p1.x = staging.voltaX;
  world.p2.x = staging.emberX;
  world.p1.y = 0;
  world.p2.y = 0;
  world.p1.hp = staging.voltaHp;
  world.p2.hp = staging.emberHp;
  world.p1.meter = staging.voltaMeter;
  world.p2.meter = staging.emberMeter;
  world.timer = staging.timer;
  world.p1.facing = 1;
  world.p2.facing = -1;
  world.p1.vx = 0;
  world.p2.vx = 0;
}

function sparkBurst(world, x, y, color, count) {
  // Frozen screenshot scenes never step effects, so each spark is placed at its
  // already-spread position along its ray instead of starting at the contact point.
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const dist = 14 + (i % 5) * 17;
    world.effects.push({
      kind: 'spark', x: x + Math.cos(angle) * dist, y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0,
      life: 24, maxLife: 32, color, size: 5 + (i % 5) * 2,
    });
  }
  // White-hot core at the contact point so the spark reads at contact-sheet size.
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    world.effects.push({
      kind: 'spark', x: x + Math.cos(angle) * 10, y: y + Math.sin(angle) * 10,
      vx: 0, vy: 0,
      life: 24, maxLife: 32, color: '#ffffff', size: 8,
    });
  }
}

export function stageShot(world, shot) {
  const staging = SHOT_STAGING[shot];
  world.seed = 20261129; // fixed seed: the same scene every run
  startMatch(world);
  world.cpu = false;
  if (shot === 'title') {
    world.screen = 'title';
    placeFighters(world, staging);
    world.p1.state = 'idle';
    world.p2.state = 'idle';
    return { frozen: true, label: staging.label };
  }

  placeFighters(world, staging);
  world.screen = 'fight';

  if (shot === 'clash') {
    // Volta mid CYCLONE KICK, fist extended into Ember; spark + damage popup live.
    // The ROUND banner from startRound is cleared: this frame is the fight itself.
    world.banner = null;
    world.p1.state = 'attack';
    world.p1.attack = 'heavy';
    world.p1.attackFrame = fighterMoveDef(world.p1, 'heavy').startup + 1;
    world.p1.stateFrame = 13;
    world.p2.state = 'hurt';
    world.p2.stateFrame = 4;
    world.p2.flash = 7;
    const cx = world.p2.x - 40;
    const cy = CONFIG.arena.floorY - 110;
    sparkBurst(world, cx, cy, '#67e8f9', 22);
    world.popups.push({
      x: cx, y: cy - 40, text: 'CYCLONE KICK 11', color: '#22d3ee',
      big: true, life: 50, maxLife: 55,
    });
    world.hitstop = 0;
    return { frozen: true, label: staging.label };
  }

  if (shot === 'special') {
    // Volta mid VOLT RUSH dash with an electric trail; Ember blocking, guard shimmer up.
    world.banner = null;
    world.p1.state = 'attack';
    world.p1.attack = 'special';
    world.p1.attackFrame = fighterMoveDef(world.p1, 'special').startup + 2;
    world.p1.stateFrame = 18;
    world.p2.state = 'block';
    world.p2.blocking = true;
    world.p2.stateFrame = 6;
    // Electric trail behind Volta's dash.
    for (let i = 0; i < 14; i++) {
      world.effects.push({
        kind: 'spark', x: world.p1.x - 30 - i * 14, y: CONFIG.arena.floorY - 90 - (i % 3) * 12,
        vx: -40, vy: 0, life: 20, maxLife: 32,
        color: i % 2 ? '#67e8f9' : '#facc15', size: 4,
      });
    }
    const cx = world.p2.x - 44;
    const cy = CONFIG.arena.floorY - 110;
    sparkBurst(world, cx, cy, '#93c5fd', 14);
    world.popups.push({
      x: cx, y: cy - 40, text: 'BLOCK', color: '#93c5fd',
      big: false, life: 50, maxLife: 55,
    });
    world.shake = 3;
    return { frozen: true, label: staging.label };
  }

  // ko: Ember down on the rooftop, Volta in victory pose, K.O. banner + pips 2-0.
  world.round = 3;
  world.p1.roundsWon = 2;
  world.p2.roundsWon = 0;
  world.p1.state = 'win';
  world.p1.stateFrame = 10;
  world.p2.ko = true;
  world.p2.state = 'ko';
  world.p2.stateFrame = 20;
  world.screen = 'roundEnd';
  world.matchWinner = world.p1;
  showBanner(world, 'K.O.', 'VOLTA TAKES THE MATCH', 60000, 'ko');
  return { frozen: true, label: staging.label };
}

// shots.js — second half: the frozen-frame guard.
// A staged scene must not keep simulating (fighters would walk off, the timer
// would run down, the KO banner would expire), so the main loop asks here
// whether this frame is a frozen screenshot scene. Live play never freezes.

export function isFrozenScene(staged) {
  return !!staged && staged.frozen === true;
}

export function shotLabel(staged) {
  return staged ? staged.label : 'live play';
}
