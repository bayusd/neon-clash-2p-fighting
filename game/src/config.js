// config.js — every tuning number for NEON CLASH: Rooftop Rumble, in one place.
// Arena, physics, round rules, HUD palette. The brief's numbers live here so the
// rest of the game reads them instead of hiding magic numbers in the logic.

export const CONFIG = {
  // Stage: a neon rooftop above a night city, canvas 1280 x 800.
  arena: {
    width: 1280,
    height: 800,
    floorY: 690, // the rooftop floor line both fighters stand on
    minX: 40, // fighters cannot leave the arena
    maxX: 1240,
  },
  physics: {
    gravity: 1800, // px per second squared
    walkVolta: 260, // px per second
    walkEmber: 200,
    jumpVolta: 620, // px per second upward
    jumpEmber: 540,
  },
  match: {
    health: 100,
    roundTime: 60, // seconds per round
    roundsToWin: 2, // best of 3
    koSlowMo: 0.25, // time scale during the KO moment
    koSlowMs: 900, // slow-mo duration in milliseconds
    roundBannerMs: 1800, // "ROUND 2 — FIGHT!" banner time
    chipDamage: 1, // damage a blocked hit still deals
    blockstunFrames: 8,
    inputBufferMs: 120, // an attack pressed just before recovery ends still comes out
    meterOnHit: 8, // light hit meter gain is in the move table; this is taking damage
    meterOnTakeHit: 5,
    meterOnBlock: 4,
  },
  // Frame data lives per move in fighters.js; these are the shared feel numbers.
  feel: {
    hitstopLight: 3,
    hitstopHeavy: 6,
    hitstopSpecial: 5,
    shakeHeavy: 4,
    shakeSpecial: 8,
    shakeKo: 10,
  },
  palette: {
    skyTop: '#0b0620',
    skyMid: '#1b0f3a',
    skyLow: '#2d1b4e',
    floor: '#171233',
    floorEdge: '#ff2d78',
    neonCyan: '#22d3ee',
    neonMagenta: '#ff2d78',
    neonYellow: '#facc15',
    hudGlass: 'rgba(12, 8, 32, 0.72)',
    hudBorder: 'rgba(255, 255, 255, 0.22)',
    text: '#f8fafc',
    muted: '#a5b4fc',
    volta: '#22d3ee',
    ember: '#fb923c',
    timer: '#facc15',
    danger: '#ef4444',
  },
  fonts: {
    // System stack only: no webfonts, no network requests.
    display: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
    body: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
    mono: '"Courier New", monospace',
  },
};

export const SHOT_SCENES = ['title', 'clash', 'special', 'ko'];

// config.js — second half: per-shot staging numbers and the control strip text.
// The ?shot= scenes stage exact moments (positions, health, timer, meter) so the
// four screenshots are reproducible real renders of the game's own code.

export const SHOT_STAGING = {
  title: {
    label: 'NEON CLASH — title screen',
    voltaX: 370, emberX: 910,
    voltaHp: 100, emberHp: 100,
    timer: 60, voltaMeter: 40, emberMeter: 55,
  },
  clash: {
    label: 'mid-fight clash — Volta Cyclone Kick lands on Ember',
    voltaX: 560, emberX: 640,
    voltaHp: 72, emberHp: 68,
    timer: 42, voltaMeter: 55, emberMeter: 48,
  },
  special: {
    label: 'Volta VOLT RUSH vs Ember blocking',
    voltaX: 560, emberX: 660,
    voltaHp: 64, emberHp: 81,
    timer: 31, voltaMeter: 0, emberMeter: 100,
  },
  ko: {
    label: 'K.O. — Ember down, Volta wins the match',
    voltaX: 560, emberX: 760,
    voltaHp: 58, emberHp: 0,
    timer: 18, voltaMeter: 30, emberMeter: 20,
  },
};

export const CONTROLS_TEXT = {
  p1: 'P1  A/D move · W jump · S block · F light · G heavy · H special',
  p2: 'P2  ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special',
  keys: 'Enter start · R rematch · M mute · Esc menu',
};
