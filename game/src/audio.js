// audio.js — every sound in NEON CLASH is synthesised with WebAudio: no audio
// files, no network. A jab is a short filtered thock, a heavy hit a low boom, the
// special a zap or a quake rumble, the KO a gong, and the round start a bell.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    master: null,
  };
}

export function ensureAudio(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export function playSound(audio, name) {
  if (!audio.ctx) return;
  switch (name) {
    case 'light': // jab thock
      tone(audio, 220, 0.08, 'square', 0.25, 90);
      noise(audio, 0.06, 0.2, 1800);
      break;
    case 'heavy': // heavy boom
      tone(audio, 110, 0.22, 'sine', 0.5, 45);
      noise(audio, 0.18, 0.35, 700);
      break;
    case 'special': // electric zap
      tone(audio, 880, 0.3, 'sawtooth', 0.22, 180);
      tone(audio, 1320, 0.18, 'square', 0.12, 220);
      noise(audio, 0.25, 0.2, 4200);
      break;
    case 'quake': // ground-slam rumble
      tone(audio, 65, 0.5, 'sine', 0.6, 30);
      noise(audio, 0.4, 0.4, 300);
      break;
    case 'block': // guard tick
      tone(audio, 520, 0.05, 'triangle', 0.2, 420);
      break;
    case 'bell': // round bell
      tone(audio, 1046, 0.5, 'sine', 0.35);
      tone(audio, 1568, 0.4, 'sine', 0.18);
      break;
    case 'gong': // KO gong
      tone(audio, 196, 1.4, 'sine', 0.5, 90);
      tone(audio, 294, 1.1, 'sine', 0.25, 140);
      noise(audio, 0.3, 0.15, 900);
      break;
    case 'blip': // UI blip
      tone(audio, 660, 0.07, 'sine', 0.2, 880);
      break;
    default:
      break;
  }
}

export function playWorldEvents(audio, world) {
  for (const e of world.events) {
    if (e.type === 'light') playSound(audio, 'light');
    else if (e.type === 'heavy') playSound(audio, 'heavy');
    else if (e.type === 'block') playSound(audio, 'block');
    else if (e.type === 'ko') playSound(audio, 'gong');
  }
  world.events.length = 0;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

// audio.js — second half: special-move sounds and the mute toggle wiring.
// VOLT RUSH zaps; EMBER QUAKE rumbles. The mute key (M) and the mute button
// both flow through setMuted so the HUD indicator and the audio stay in sync.

export function playSpecialSound(audio, fighterId) {
  if (fighterId === 'volta') playSound(audio, 'special');
  else playSound(audio, 'quake');
}

export function playRoundBell(audio) {
  playSound(audio, 'bell');
}

export function toggleMute(audio, world) {
  const next = !audio.muted;
  setMuted(audio, next);
  world.muted = next;
  return next;
}
