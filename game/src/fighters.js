// fighters.js — fighter definitions and the fighter state machine for NEON CLASH.
// P1 VOLTA (Kira Volt): slim, tall, electric cyan, fast striker, jumps higher.
// P2 EMBER (Raka Ember): broad, heavy, magma orange, slow brawler, hits harder.
// Both are original vector-style canvas figures: distinct head shapes, torso widths,
// idle bobs, walk cycles, crouch poses, hurt flashes and KO falls. No sprites.

export const FIGHTER_DEFS = {
  volta: {
    id: 'volta',
    name: 'VOLTA',
    fullName: 'Kira Volt',
    title: 'THE SPARK STRIKER',
    color: '#22d3ee',
    colorDark: '#0e7490',
    glow: '#67e8f9',
    accent: '#facc15',
    skin: '#f2c89b',
    pants: '#164e63',
    height: 172,
    width: 58,
    head: 'crest', // lightning crest hair
    build: 'slim',
    walkSpeed: 260, // px per second
    jumpSpeed: 620, // px per second upward
    hp: 100,
    moves: {
      light: {
        name: 'VOLT JAB', range: 70, damage: 5, startup: 4, active: 3, recovery: 10,
        cooldown: 12, hitstop: 3, knockback: 40, meterGain: 8, spark: 'small',
      },
      heavy: {
        name: 'CYCLONE KICK', range: 95, damage: 11, startup: 12, active: 4, recovery: 22,
        cooldown: 30, hitstop: 6, knockback: 140, meterGain: 14, spark: 'big', shake: 4,
      },
      special: {
        name: 'VOLT RUSH', range: 130, damage: 4, hits: 3, startup: 16, active: 12,
        recovery: 30, cooldown: 180, hitstop: 5, knockback: 60, meterCost: 100,
        spark: 'electric', dash: 520, trail: true,
      },
    },
  },
  ember: {
    id: 'ember',
    name: 'EMBER',
    fullName: 'Raka Ember',
    title: 'THE FIRE BRUISER',
    color: '#fb923c',
    colorDark: '#9a3412',
    glow: '#fdba74',
    accent: '#ef4444',
    skin: '#e8b08a',
    pants: '#450a0a',
    height: 198,
    width: 86,
    head: 'pauldrons', // ember pauldrons, heavy brow
    build: 'broad',
    walkSpeed: 200, // px per second
    jumpSpeed: 540, // px per second upward
    hp: 100,
    moves: {
      light: {
        name: 'EMBER JAB', range: 70, damage: 5, startup: 4, active: 3, recovery: 10,
        cooldown: 12, hitstop: 3, knockback: 40, meterGain: 8, spark: 'small',
      },
      heavy: {
        name: 'MAGMA SLAM', range: 95, damage: 11, startup: 12, active: 4, recovery: 22,
        cooldown: 30, hitstop: 6, knockback: 140, meterGain: 14, spark: 'big', shake: 4,
      },
      special: {
        name: 'EMBER QUAKE', range: 160, damage: 16, hits: 1, startup: 20, active: 6,
        recovery: 36, cooldown: 210, hitstop: 6, knockback: 160, meterCost: 100,
        spark: 'quake', shake: 8, shockwave: true,
      },
    },
  },
};

export function makeFighter(defId, side) {
  const def = FIGHTER_DEFS[defId];
  return {
    def,
    side, // 0 = P1 on the left, 1 = P2 on the right
    x: side === 0 ? 420 : 860,
    y: 0, // height above the floor; 0 = feet on the rooftop
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    facing: side === 0 ? 1 : -1,
    state: 'idle', // idle | walk | jump | block | attack | hurt | ko | win
    stateFrame: 0,
    attack: null, // 'light' | 'heavy' | 'special'
    attackFrame: 0,
    attackHitsDone: 0,
    cooldown: 0,
    blocking: false,
    meter: 0, // 0..100; a full bar pays for the special
    roundsWon: 0,
    flash: 0, // white hurt-flash frames
    blockstun: 0,
    walkCycle: 0,
  };
}

export function fighterMoveDef(fighter, key) {
  return fighter.def.moves[key];
}

export function moveTotalFrames(fighter) {
  const def = fighterMoveDef(fighter, fighter.attack);
  return def ? def.startup + def.active + def.recovery : 0;
}

export function moveInActiveWindow(fighter) {
  const def = fighterMoveDef(fighter, fighter.attack);
  if (!def) return false;
  return fighter.attackFrame >= def.startup && fighter.attackFrame < def.startup + def.active;
}

export function canAct(fighter) {
  return !fighter.ko && fighter.state !== 'attack' && fighter.state !== 'hurt'
    && fighter.blockstun <= 0 && fighter.cooldown <= 0;
}

export function startAttack(fighter, key) {
  const def = fighterMoveDef(fighter, key);
  if (!def || fighter.ko) return false;
  if (fighter.state === 'attack' || fighter.state === 'hurt' || fighter.state === 'jump') return false;
  if (fighter.cooldown > 0 || fighter.blockstun > 0) return false;
  if (key === 'special' && fighter.meter < def.meterCost) return false;
  if (key === 'special') fighter.meter -= def.meterCost;
  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.attack = key;
  fighter.attackFrame = 0;
  fighter.attackHitsDone = 0;
  fighter.cooldown = def.cooldown;
  return true;
}

// fighters.js — second half: hitboxes, hurtboxes, facing and attack reach.
// A fighter's hurtbox is their body (width x height above the floor); an attack's
// hitbox reaches forward from their front edge by the move's range. A hit lands
// only when the hitbox overlaps the defender's hurtbox while both are near the
// floor (jumped-over attacks whiff), which is what makes ranges readable.

export function hurtbox(fighter, floorY) {
  return {
    left: fighter.x - fighter.def.width / 2,
    right: fighter.x + fighter.def.width / 2,
    top: floorY - fighter.y - fighter.def.height,
    bottom: floorY - fighter.y,
  };
}

export function hitbox(fighter, floorY) {
  const def = fighterMoveDef(fighter, fighter.attack);
  if (!def) return null;
  const front = fighter.x + fighter.facing * (fighter.def.width / 2);
  const far = front + fighter.facing * def.range;
  const top = floorY - fighter.y - fighter.def.height * 0.72;
  const bottom = floorY - fighter.y - fighter.def.height * 0.18;
  return {
    left: Math.min(front, far),
    right: Math.max(front, far),
    top,
    bottom,
    range: def.range,
    name: def.name,
  };
}

export function attackFrontEdge(fighter) {
  const def = fighterMoveDef(fighter, fighter.attack);
  if (!def) return fighter.x;
  return fighter.x + fighter.facing * (fighter.def.width / 2 + def.range);
}

export function faceOpponent(fighter, opponent) {
  if (fighter.state === 'attack' || fighter.ko) return;
  fighter.facing = opponent.x >= fighter.x ? 1 : -1;
}

export function fighterDisplayName(fighter) {
  return fighter.def.name;
}

export function specialReady(fighter) {
  return fighter.meter >= fighter.def.moves.special.meterCost;
}
