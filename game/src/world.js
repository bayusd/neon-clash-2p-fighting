// world.js — the match itself: health, timer, rounds, meter, slow-mo, and the
// fixed-timestep step function. Collision and range checks live here: a hit lands
// only when the attacker's hitbox overlaps the defender's hurtbox. Blocking halves
// nothing — it takes 1 chip damage, 8 frames of blockstun and a guard shimmer.
// A round ends on KO or timeout; first to 2 round wins takes the match.

import { CONFIG } from './config.js';
import {
  FIGHTER_DEFS, makeFighter, fighterMoveDef, moveTotalFrames, moveInActiveWindow,
  startAttack, hitbox, hurtbox, faceOpponent, canAct,
} from './fighters.js';

export function createWorld() {
  return {
    p1: makeFighter('volta', 0),
    p2: makeFighter('ember', 1),
    screen: 'title', // title | fight | roundEnd | matchEnd
    round: 1,
    timer: CONFIG.match.roundTime,
    timerAcc: 0,
    hitstop: 0, // frozen frames after a landed hit
    shake: 0, // decaying screen-shake magnitude in px
    slowMo: 1, // time scale; 0.25 during the KO moment
    slowMoMs: 0,
    banner: null, // { text, sub, msLeft, kind }
    bannerMs: 0,
    roundWinner: null,
    matchWinner: null,
    effects: [], // sparks, debris, shockwave rings
    popups: [], // floating damage numbers and move names
    projectiles: [],
    time: 0,
    seed: 1337,
    cpu: false, // when true, P2 is driven by a simple CPU brain
    cpuTimer: 0,
    muted: false,
    events: [], // { type, ... } consumed by audio + render this frame
  };
}

export function startMatch(world) {
  world.p1 = makeFighter('volta', 0);
  world.p2 = makeFighter('ember', 1);
  world.round = 1;
  world.roundWinner = null;
  world.matchWinner = null;
  world.effects = [];
  world.popups = [];
  world.projectiles = [];
  world.events = [];
  world.hitstop = 0;
  world.shake = 0;
  world.slowMo = 1;
  world.slowMoMs = 0;
  startRound(world);
}

export function startRound(world) {
  const p1Wins = world.p1.roundsWon;
  const p2Wins = world.p2.roundsWon;
  world.p1 = makeFighter('volta', 0);
  world.p2 = makeFighter('ember', 1);
  world.p1.roundsWon = p1Wins;
  world.p2.roundsWon = p2Wins;
  world.timer = CONFIG.match.roundTime;
  world.timerAcc = 0;
  world.screen = 'fight';
  world.roundWinner = null;
  world.effects = [];
  world.popups = [];
  world.projectiles = [];
  showBanner(world, `ROUND ${world.round}`, 'FIGHT!', CONFIG.match.roundBannerMs, 'round');
}

export function showBanner(world, text, sub, ms, kind) {
  world.banner = { text, sub, msLeft: ms, kind };
  world.bannerMs = ms;
}

export function rand(world) {
  // Deterministic seeded RNG so ?shot= scenes replay identically.
  world.seed = (world.seed * 1664525 + 1013904223) >>> 0;
  return world.seed / 4294967296;
}

function addPopup(world, x, y, text, color, big) {
  world.popups.push({ x, y, text, color, big: !!big, life: 55, maxLife: 55 });
}

function addSparks(world, x, y, kind, color) {
  const count = kind === 'big' ? 22 : kind === 'electric' ? 26 : kind === 'quake' ? 30 : 12;
  for (let i = 0; i < count; i++) {
    const angle = rand(world) * Math.PI * 2;
    const speed = 60 + rand(world) * (kind === 'big' ? 320 : 200);
    world.effects.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 18 + Math.floor(rand(world) * 14), maxLife: 32,
      color, size: 2 + rand(world) * 4,
    });
  }
  if (kind === 'quake') {
    world.effects.push({ kind: 'ring', x, y: CONFIG.arena.floorY, radius: 10, life: 26, maxLife: 26, color });
    for (let i = 0; i < 10; i++) {
      world.effects.push({
        kind: 'debris', x: x + (rand(world) - 0.5) * 120, y: CONFIG.arena.floorY,
        vx: (rand(world) - 0.5) * 260, vy: -120 - rand(world) * 180,
        life: 30, maxLife: 30, color: '#57534e', size: 3 + rand(world) * 5,
      });
    }
  }
}

function resolveHit(world, attacker, defender, move) {
  const blocked = defender.blocking && defender.state !== 'hurt' && !defender.ko;
  let damage = move.damage;
  if (blocked) damage = CONFIG.match.chipDamage;
  defender.hp = Math.max(0, defender.hp - damage);
  // Specials carry no meterGain in their table (they spend meter instead);
  // a missing gain is 0, never NaN.
  attacker.meter = Math.min(100, attacker.meter + (move.meterGain || 0));
  defender.meter = Math.min(100, defender.meter + (blocked
    ? CONFIG.match.meterOnBlock : CONFIG.match.meterOnTakeHit));
  const contactX = defender.x - attacker.facing * (defender.def.width / 2);
  const contactY = CONFIG.arena.floorY - defender.y - defender.def.height * 0.55;
  if (blocked) {
    defender.blockstun = CONFIG.match.blockstunFrames;
    addPopup(world, contactX, contactY - 30, 'BLOCK', '#93c5fd', false);
    addSparks(world, contactX, contactY, 'small', '#93c5fd');
    world.events.push({ type: 'block' });
  } else {
    defender.state = 'hurt';
    defender.stateFrame = 0;
    defender.vx = attacker.facing * move.knockback;
    defender.flash = 7;
    addPopup(world, contactX, contactY - 34, `${move.name} ${damage}`, attacker.def.color, move.spark === 'big');
    addSparks(world, contactX, contactY, move.spark, attacker.def.glow);
    world.hitstop = move.hitstop;
    if (move.shake) world.shake = Math.max(world.shake, move.shake);
    world.events.push({ type: move.spark === 'big' ? 'heavy' : 'light', move: move.name });
  }
  if (defender.hp <= 0) endRound(world, attacker, defender);
}

function endRound(world, winner, loser) {
  world.roundWinner = winner;
  winner.roundsWon += 1;
  loser.ko = true;
  loser.state = 'ko';
  loser.stateFrame = 0;
  world.screen = 'roundEnd';
  world.slowMo = CONFIG.match.koSlowMo;
  world.slowMoMs = CONFIG.match.koSlowMs;
  world.shake = CONFIG.feel.shakeKo;
  showBanner(world, 'K.O.', `${winner.def.name} TAKES ROUND ${world.round}`, 2400, 'ko');
  world.events.push({ type: 'ko' });
  if (winner.roundsWon >= CONFIG.match.roundsToWin) {
    world.matchWinner = winner;
  }
}

// world.js — second half: the fixed-timestep step function, CPU brain, and the
// VOLT RUSH multi-hit dash / EMBER QUAKE shockwave special handling.

function stepFighter(world, fighter, opponent, dt, intent) {
  const floorY = CONFIG.arena.floorY;
  const def = fighter.def;
  if (fighter.flash > 0) fighter.flash--;
  if (fighter.cooldown > 0) fighter.cooldown--;
  if (fighter.blockstun > 0) fighter.blockstun--;
  fighter.stateFrame++;

  if (fighter.ko) {
    fighter.vx *= 0.9;
    fighter.x += fighter.vx * dt;
    fighter.x = Math.max(CONFIG.arena.minX, Math.min(CONFIG.arena.maxX, fighter.x));
    return;
  }

  // Gravity and landing.
  if (fighter.y > 0 || fighter.vy > 0) {
    fighter.vy -= CONFIG.physics.gravity * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      if (fighter.state === 'jump') { fighter.state = 'idle'; fighter.stateFrame = 0; }
    }
  }

  if (fighter.state === 'hurt') {
    fighter.x += fighter.vx * dt;
    fighter.vx *= 0.86;
    if (fighter.stateFrame > 14) { fighter.state = 'idle'; fighter.stateFrame = 0; }
  } else if (fighter.state === 'attack') {
    fighter.attackFrame++;
    const move = fighterMoveDef(fighter, fighter.attack);
    // VOLT RUSH dashes forward through its active window.
    if (move && move.dash) fighter.x += fighter.facing * move.dash * dt;
    // A move with no hits count in its table lands once (light/heavy); a
    // multi-hit special lands once per hit during the active window.
    const hits = move && move.hits ? move.hits : 1;
    if (move && hits > 1 && moveInActiveWindow(fighter)
      && fighter.attackHitsDone < hits) {
      const hb = hitbox(fighter, floorY);
      const db = hurtbox(opponent, floorY);
      if (hb && boxesOverlap(hb, db) && !opponent.ko) {
        fighter.attackHitsDone++;
        resolveHit(world, fighter, opponent, move);
      }
    } else if (move && hits <= 1 && moveInActiveWindow(fighter) && !fighter.attackHitsDone) {
      const hb = hitbox(fighter, floorY);
      const db = hurtbox(opponent, floorY);
      if (hb && boxesOverlap(hb, db) && !opponent.ko) {
        fighter.attackHitsDone = 1;
        resolveHit(world, fighter, opponent, move);
      }
    }
    if (fighter.attackFrame >= moveTotalFrames(fighter)) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
      fighter.attack = null;
    }
  } else {
    // Grounded, free to act: walk, jump, block.
    fighter.blocking = !!intent.block && fighter.y === 0;
    if (fighter.blocking) {
      fighter.state = 'block';
    } else if (intent.move !== 0) {
      fighter.state = 'walk';
      fighter.walkCycle += Math.abs(intent.move) * dt * 10;
      fighter.x += intent.move * def.walkSpeed * dt;
      fighter.facing = intent.move > 0 ? 1 : -1;
    } else {
      fighter.state = 'idle';
    }
    if (intent.jump && fighter.y === 0) {
      fighter.vy = def.jumpSpeed;
      fighter.y += 1;
      fighter.state = 'jump';
      fighter.stateFrame = 0;
      fighter.blocking = false;
    }
    if (intent.attack && canAct(fighter)) {
      startAttack(fighter, intent.attack);
    }
  }

  // Face the opponent whenever not mid-attack; never leave the arena.
  faceOpponent(fighter, opponent);
  fighter.x = Math.max(CONFIG.arena.minX, Math.min(CONFIG.arena.maxX, fighter.x));
}

export function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function cpuIntent(world, fighter, opponent) {
  // Simple readable CPU: approach, attack in range, block sometimes, jump rarely.
  const dist = Math.abs(opponent.x - fighter.x);
  const intent = { move: 0, jump: false, block: false, attack: null };
  world.cpuTimer -= 1;
  if (world.cpuTimer > 0) return intent;
  const roll = rand(world);
  if (fighter.state === 'hurt' || fighter.state === 'attack') return intent;
  if (dist > 120) {
    intent.move = opponent.x > fighter.x ? 1 : -1;
    if (roll < 0.04) intent.jump = true;
  } else if (dist <= 70) {
    if (roll < 0.45) intent.attack = 'light';
    else if (roll < 0.7) intent.attack = 'heavy';
    else if (roll < 0.8) intent.block = true;
  } else {
    if (roll < 0.3) intent.attack = 'heavy';
    else if (roll < 0.4 && fighter.meter >= 100) intent.attack = 'special';
    else intent.move = opponent.x > fighter.x ? 1 : -1;
  }
  if (opponent.state === 'attack' && roll < 0.35) intent.block = true;
  world.cpuTimer = 6 + Math.floor(rand(world) * 10);
  return intent;
}

export function stepWorld(world, dt, p1Intent, p2Intent) {
  // dt is real seconds; hitstop freezes the fighters, slow-mo scales everything.
  if (world.hitstop > 0) {
    world.hitstop--;
    return;
  }
  const scaled = dt * world.slowMo;
  world.time += scaled;
  if (world.slowMoMs > 0) {
    world.slowMoMs -= dt * 1000;
    if (world.slowMoMs <= 0) {
      world.slowMo = 1;
      // After the KO slow-mo, show the match winner or the next round.
      if (world.matchWinner) {
        world.screen = 'matchEnd';
      } else if (world.screen === 'roundEnd') {
        world.round += 1;
        startRound(world);
      }
    }
  }
  if (world.banner) {
    world.banner.msLeft -= dt * 1000;
    if (world.banner.msLeft <= 0) world.banner = null;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  if (world.screen === 'fight') {
    // Round timer counts down in real seconds, not slow-mo.
    world.timerAcc += dt;
    if (world.timerAcc >= 1) {
      world.timerAcc -= 1;
      world.timer -= 1;
      if (world.timer <= 0) {
        world.timer = 0;
        const winner = world.p1.hp === world.p2.hp
          ? (world.p1.x < world.p2.x ? world.p1 : world.p2)
          : (world.p1.hp > world.p2.hp ? world.p1 : world.p2);
        const loser = winner === world.p1 ? world.p2 : world.p1;
        showBanner(world, 'TIME!', `${winner.def.name} WINS ON HEALTH`, 2200, 'ko');
        endRound(world, winner, loser);
      }
    }
    const p2 = world.cpu ? cpuIntent(world, world.p2, world.p1) : p2Intent;
    stepFighter(world, world.p1, world.p2, scaled, p1Intent);
    stepFighter(world, world.p2, world.p1, scaled, p2);
    // Body push: fighters cannot pass through each other.
    const minGap = (world.p1.def.width + world.p2.def.width) / 2 - 6;
    const gap = world.p2.x - world.p1.x;
    if (Math.abs(gap) < minGap && Math.abs(world.p1.y - world.p2.y) < 100) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      world.p1.x = Math.max(CONFIG.arena.minX, world.p1.x - push * dir);
      world.p2.x = Math.min(CONFIG.arena.maxX, world.p2.x + push * dir);
    }
  }

  // Effects and popups always animate, even on menus.
  for (const e of world.effects) {
    e.life--;
    if (e.kind === 'spark') {
      e.x += e.vx * scaled;
      e.y += e.vy * scaled;
      e.vy += 500 * scaled;
    } else if (e.kind === 'debris') {
      e.x += e.vx * scaled;
      e.y += e.vy * scaled;
      e.vy += 900 * scaled;
      if (e.y > CONFIG.arena.floorY) { e.y = CONFIG.arena.floorY; e.vy = 0; }
    } else if (e.kind === 'ring') {
      e.radius += 420 * scaled;
    }
  }
  world.effects = world.effects.filter((e) => e.life > 0);
  for (const p of world.popups) {
    p.life--;
    p.y -= 0.7;
  }
  world.popups = world.popups.filter((p) => p.life > 0);
}
