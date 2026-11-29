// render.js — every pixel of NEON CLASH, drawn in canvas code: the night-city
// skyline stage, the rooftop floor, the two original vector fighters, hit sparks,
// particles, and the glassmorphism HUD (health bars, timer, pips, meters, banners,
// popups) plus the title and winner screens. No images, no fonts from the network.

import { CONFIG } from './config.js';
import { CONTROLS_TEXT } from './config.js';
import { specialReady } from './fighters.js';

const PAL = CONFIG.palette;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkyline(ctx, world) {
  const W = CONFIG.arena.width;
  const H = CONFIG.arena.height;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PAL.skyTop);
  grad.addColorStop(0.55, PAL.skyMid);
  grad.addColorStop(1, PAL.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Moon glow.
  const moon = ctx.createRadialGradient(1080, 110, 10, 1080, 110, 120);
  moon.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
  moon.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = moon;
  ctx.fillRect(940, 0, 280, 260);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(1080, 110, 34, 0, Math.PI * 2);
  ctx.fill();
  // Two skyline layers, deterministic windows.
  drawBuildings(ctx, world, 0.45, '#241647', 0.5);
  drawBuildings(ctx, world, 0.75, '#1a0f33', 0.8);
  // String lights across the rooftop.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.quadraticCurveTo(640, 260, W, 205);
  ctx.stroke();
  const bulbs = ['#facc15', '#22d3ee', '#ff2d78', '#a78bfa'];
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = t * W;
    const y = 210 + Math.sin(t * Math.PI) * 42;
    ctx.fillStyle = bulbs[i % bulbs.length];
    ctx.beginPath();
    ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuildings(ctx, world, parallax, color, alpha) {
  const W = CONFIG.arena.width;
  const floorY = CONFIG.arena.floorY;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  let x = -((world.time * 12 * parallax) % 90);
  let i = 0;
  while (x < W) {
    const bw = 70 + ((i * 53) % 60);
    const bh = 120 + ((i * 97) % 220);
    ctx.fillRect(x, floorY - bh, bw, bh);
    // Lit windows, seeded by building index so they never flicker randomly.
    ctx.fillStyle = (i % 3 === 0) ? 'rgba(250, 204, 21, 0.75)' : 'rgba(103, 232, 249, 0.55)';
    for (let wy = 0; wy < 5; wy++) {
      for (let wx = 0; wx < 3; wx++) {
        if ((i * 7 + wy * 3 + wx) % 4 === 0) {
          ctx.fillRect(x + 10 + wx * 20, floorY - bh + 16 + wy * 30, 9, 12);
        }
      }
    }
    ctx.fillStyle = color;
    x += bw + 18;
    i++;
  }
  ctx.restore();
}

function drawFloor(ctx, world) {
  const W = CONFIG.arena.width;
  const floorY = CONFIG.arena.floorY;
  ctx.fillStyle = PAL.floor;
  ctx.fillRect(0, floorY, W, CONFIG.arena.height - floorY);
  // Puddle reflections: soft neon streaks on the rooftop.
  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  ctx.fillRect(120, floorY + 26, 340, 10);
  ctx.fillStyle = 'rgba(255, 45, 120, 0.08)';
  ctx.fillRect(760, floorY + 52, 380, 10);
  // Floor edge glow + hazard strip.
  ctx.fillStyle = PAL.neonMagenta;
  ctx.fillRect(0, floorY - 3, W, 4);
  for (let x = 0; x < W; x += 46) {
    ctx.fillStyle = (x / 46) % 2 === 0 ? '#facc15' : '#111827';
    ctx.fillRect(x, floorY + 4, 23, 7);
  }
  // Vignette.
  const vg = ctx.createRadialGradient(640, 400, 300, 640, 400, 780);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, CONFIG.arena.height);
}

// render.js — second half: fighter figures, effects, HUD, banners and screens.

function drawFighter(ctx, world, fighter) {
  const floorY = CONFIG.arena.floorY;
  const def = fighter.def;
  const feetY = floorY - fighter.y;
  const h = def.height;
  const w = def.width;
  const bob = fighter.state === 'idle' ? Math.sin(world.time * 3 + fighter.side * 2) * 3 : 0;
  const top = feetY - h + bob;
  const cx = fighter.x;
  const dir = fighter.facing;
  ctx.save();
  if (fighter.flash > 0) {
    ctx.globalAlpha = 0.65;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
  } else {
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 14;
  }
  // Shadow on the floor.
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 8, w * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 14;

  const koFall = fighter.state === 'ko' ? 1 : 0;
  ctx.translate(cx, feetY);
  if (koFall) ctx.rotate(dir * 1.35);
  ctx.translate(0, -bob * (1 - koFall));
  if (fighter.state === 'win') ctx.translate(0, -8);

  // Legs (walk cycle swings them; crouch/block lowers the body).
  const crouch = fighter.state === 'block' ? 14 : 0;
  const swing = fighter.state === 'walk' ? Math.sin(fighter.walkCycle) * 10 : 0;
  ctx.fillStyle = def.pants;
  ctx.fillRect(-w * 0.32 - 4 + swing, -52 - crouch, 16, 52);
  ctx.fillRect(w * 0.32 - 12 - swing, -52 - crouch, 16, 52);
  // Torso — slim for Volta, broad for Ember.
  ctx.fillStyle = def.color;
  const torsoW = def.build === 'slim' ? w * 0.72 : w * 0.94;
  roundRect(ctx, -torsoW / 2, -h + 46 - crouch, torsoW, h - 98 + crouch, 10);
  ctx.fill();
  ctx.fillStyle = def.colorDark;
  ctx.fillRect(-torsoW / 2, -h + 78 - crouch, torsoW, 8);
  // Belt + accent stripe.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-torsoW / 2, -62 - crouch, torsoW, 7);
  // Head: Volta's lightning crest, Ember's heavy brow + pauldrons.
  const headY = -h + 18 - crouch;
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(0, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  if (def.head === 'crest') {
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-14, headY - 10);
    ctx.lineTo(0, headY - 34);
    ctx.lineTo(6, headY - 12);
    ctx.lineTo(16, headY - 26);
    ctx.lineTo(10, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = def.colorDark;
    roundRect(ctx, -30, headY - 6, 60, 16, 6);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-24, headY - 2, 48, 4);
  }
  // Eyes look toward the opponent.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(dir * 4 - 2, headY - 3, 5, 5);
  // Arms: guard pose; extended on attack by move type.
  const armReach = fighter.state === 'attack'
    ? (fighter.attack === 'light' ? 34 : fighter.attack === 'heavy' ? 52 : 44)
    : 16;
  ctx.strokeStyle = def.skin;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dir * 8, -h + 62 - crouch);
  ctx.lineTo(dir * armReach, -h + 58 - crouch - (fighter.attack === 'heavy' ? 12 : 0));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-dir * 8, -h + 66 - crouch);
  ctx.lineTo(-dir * 6, -h + 44 - crouch);
  ctx.stroke();
  // Glove / fist glow.
  ctx.fillStyle = def.glow;
  ctx.beginPath();
  ctx.arc(dir * armReach, -h + 58 - crouch - (fighter.attack === 'heavy' ? 12 : 0), 8, 0, Math.PI * 2);
  ctx.fill();
  // Block shimmer.
  if (fighter.state === 'block' || fighter.blocking) {
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -h / 2 - crouch, w * 0.85, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const a = Math.max(0, e.life / e.maxLife);
    if (e.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
    } else if (e.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'debris') {
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x, e.y, e.size, e.size);
    }
  }
  ctx.globalAlpha = 1;
  // Damage popups.
  for (const p of world.popups) {
    const a = Math.min(1, (p.life / p.maxLife) * 2);
    ctx.globalAlpha = a;
    ctx.font = p.big ? `900 34px ${CONFIG.fonts.display}` : `900 24px ${CONFIG.fonts.display}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, hp, maxHp, color, flip) {
  ctx.save();
  ctx.fillStyle = PAL.hudGlass;
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 8);
  ctx.fill();
  ctx.strokeStyle = PAL.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const frac = Math.max(0, hp / maxHp);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = '#3f1d2e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = grad;
  if (flip) {
    ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  } else {
    ctx.fillRect(x, y, w * frac, h);
  }
  // Low-health pulse.
  if (frac < 0.25) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.25 + 0.2 * Math.sin(Date.now() / 120)})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const W = CONFIG.arena.width;
  ctx.save();
  ctx.textAlign = 'left';
  // Names + pips.
  ctx.font = `900 26px ${CONFIG.fonts.display}`;
  ctx.fillStyle = PAL.volta;
  ctx.fillText('VOLTA', 48, 44);
  ctx.fillStyle = PAL.ember;
  ctx.textAlign = 'right';
  ctx.fillText('EMBER', W - 48, 44);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < world.p1.roundsWon ? PAL.neonYellow : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(58 + i * 26, 62, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < world.p2.roundsWon ? PAL.neonYellow : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(W - 58 - i * 26, 62, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Health bars: P1 anchored left (drains toward the left edge), P2 anchored
  // right (drains toward the right edge), like a classic fighting game HUD.
  healthBar(ctx, 48, 74, 480, 26, world.p1.hp, world.p1.maxHp, PAL.volta, false);
  healthBar(ctx, W - 48 - 480, 74, 480, 26, world.p2.hp, world.p2.maxHp, PAL.ember, true);
  // Meter bars + SPECIAL READY glow.
  drawMeter(ctx, 48, 108, 480, 12, world.p1, PAL.volta);
  drawMeter(ctx, W - 48 - 480, 108, 480, 12, world.p2, PAL.ember);
  // Centre timer in a hex badge.
  ctx.fillStyle = PAL.hudGlass;
  ctx.beginPath();
  ctx.moveTo(640 - 46, 66);
  ctx.lineTo(640 - 30, 52);
  ctx.lineTo(640 + 30, 52);
  ctx.lineTo(640 + 46, 66);
  ctx.lineTo(640 + 30, 108);
  ctx.lineTo(640 - 30, 108);
  ctx.lineTo(640 - 46, 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.timer;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PAL.text;
  ctx.font = `900 40px ${CONFIG.fonts.display}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 100);
  // Round label.
  ctx.font = `700 15px ${CONFIG.fonts.body}`;
  ctx.fillStyle = PAL.muted;
  ctx.fillText(`ROUND ${world.round}  ·  FIRST TO ${CONFIG.match.roundsToWin}`, 640, 130);
  // Bottom control strip.
  ctx.fillStyle = 'rgba(12, 8, 32, 0.66)';
  ctx.fillRect(0, 760, W, 40);
  ctx.font = `700 15px ${CONFIG.fonts.body}`;
  ctx.fillStyle = '#c7d2fe';
  ctx.textAlign = 'left';
  ctx.fillText(CONTROLS_TEXT.p1, 24, 785);
  ctx.textAlign = 'right';
  ctx.fillText(CONTROLS_TEXT.p2, W - 24, 785);
  ctx.restore();
}

function drawMeter(ctx, x, y, w, h, fighter, color) {
  const frac = fighter.meter / 100;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * frac, h);
  if (specialReady(fighter)) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    ctx.restore();
    // Label sits BELOW the meter so it never collides with the health bar.
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 13px ${CONFIG.fonts.display}`;
    ctx.textAlign = x < 640 ? 'left' : 'right';
    ctx.fillText('SPECIAL READY', x < 640 ? x : x + w, y + h + 16);
  }
}

// render.js — third half: banners, title screen, winner screen, and the frame entry.

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const W = CONFIG.arena.width;
  const alpha = Math.min(1, world.banner.msLeft / 300);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  if (world.banner.kind === 'ko') {
    ctx.font = `900 150px ${CONFIG.fonts.display}`;
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 40;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(world.banner.text, W / 2, 380);
    ctx.fillStyle = '#ffe4e6';
    ctx.fillText(world.banner.text, W / 2, 380);
    ctx.shadowBlur = 0;
    ctx.font = `900 34px ${CONFIG.fonts.display}`;
    ctx.fillStyle = PAL.neonYellow;
    ctx.fillText(world.banner.sub, W / 2, 440);
  } else {
    ctx.font = `900 84px ${CONFIG.fonts.display}`;
    ctx.shadowColor = PAL.neonCyan;
    ctx.shadowBlur = 28;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(world.banner.text, W / 2, 360);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(world.banner.text, W / 2, 360);
    ctx.shadowBlur = 0;
    ctx.font = `900 44px ${CONFIG.fonts.display}`;
    ctx.fillStyle = PAL.neonYellow;
    ctx.fillText(world.banner.sub, W / 2, 424);
  }
  ctx.restore();
}

export function buttonRects(world) {
  // Shared with main.js so clicks hit the same rects that are drawn.
  const W = CONFIG.arena.width;
  if (world.screen === 'title') {
    return {
      fight: { x: W / 2 - 150, y: 560, w: 300, h: 64 },
      cpu: { x: W / 2 - 150, y: 640, w: 300, h: 48 },
    };
  }
  if (world.screen === 'matchEnd') {
    return {
      rematch: { x: W / 2 - 260, y: 560, w: 240, h: 64 },
      menu: { x: W / 2 + 20, y: 560, w: 240, h: 64 },
    };
  }
  return {};
}

function drawButton(ctx, rect, label, color, mouse) {
  const hover = mouse && rect.x <= mouse.x && mouse.x <= rect.x + rect.w
    && rect.y <= mouse.y && mouse.y <= rect.y + rect.h;
  ctx.save();
  ctx.fillStyle = hover ? color : 'rgba(12, 8, 32, 0.85)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = hover ? '#0b0620' : '#ffffff';
  ctx.font = `900 26px ${CONFIG.fonts.display}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9);
  ctx.restore();
}

function drawTitle(ctx, world, mouse) {
  const W = CONFIG.arena.width;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = PAL.neonMagenta;
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 110px ${CONFIG.fonts.display}`;
  ctx.fillText('NEON CLASH', W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = `900 34px ${CONFIG.fonts.display}`;
  ctx.fillStyle = PAL.neonYellow;
  ctx.fillText('— ROOFTOP RUMBLE —', W / 2, 244);
  ctx.font = `700 20px ${CONFIG.fonts.body}`;
  ctx.fillStyle = '#e0e7ff';
  ctx.fillText('VOLTA  vs  EMBER  ·  best of 3  ·  60-second rounds', W / 2, 288);
  // Fighters posed on the rooftop.
  drawFighter(ctx, world, world.p1);
  drawFighter(ctx, world, world.p2);
  ctx.font = `900 26px ${CONFIG.fonts.display}`;
  ctx.fillStyle = PAL.volta;
  ctx.fillText('P1 — VOLTA', world.p1.x, 470);
  ctx.fillStyle = PAL.ember;
  ctx.fillText('P2 — EMBER', world.p2.x, 470);
  // Always drawn (no blink): the prompt must read in a frozen screenshot frame.
  ctx.font = `900 28px ${CONFIG.fonts.display}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS ENTER OR CLICK FIGHT', W / 2, 540);
  const rects = buttonRects(world);
  drawButton(ctx, rects.fight, '▶  FIGHT', PAL.neonCyan, mouse);
  drawButton(ctx, rects.cpu, world.cpu ? 'CPU OPPONENT: ON' : 'CPU OPPONENT: OFF', PAL.neonYellow, mouse);
  ctx.font = `700 16px ${CONFIG.fonts.body}`;
  ctx.fillStyle = PAL.muted;
  ctx.fillText(CONTROLS_TEXT.p1, W / 2, 724);
  ctx.fillText(CONTROLS_TEXT.p2, W / 2, 748);
  ctx.restore();
}

function drawWinner(ctx, world, mouse) {
  const W = CONFIG.arena.width;
  const winner = world.matchWinner || world.p1;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 2, 18, 0.72)';
  ctx.fillRect(0, 0, W, CONFIG.arena.height);
  ctx.textAlign = 'center';
  ctx.font = `900 96px ${CONFIG.fonts.display}`;
  ctx.shadowColor = winner.def.glow;
  ctx.shadowBlur = 36;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${winner.def.name} WINS!`, W / 2, 260);
  ctx.shadowBlur = 0;
  ctx.font = `900 30px ${CONFIG.fonts.display}`;
  ctx.fillStyle = winner.def.color;
  ctx.fillText(`${winner.def.fullName} takes the match ${winner.roundsWon} — ${winner === world.p1 ? world.p2.roundsWon : world.p1.roundsWon}`, W / 2, 316);
  ctx.font = `700 20px ${CONFIG.fonts.body}`;
  ctx.fillStyle = '#e0e7ff';
  ctx.fillText('Two fighters. One rooftop. One winner.', W / 2, 356);
  drawFighter(ctx, world, winner);
  const rects = buttonRects(world);
  drawButton(ctx, rects.rematch, 'REMATCH  (R)', PAL.neonCyan, mouse);
  drawButton(ctx, rects.menu, 'MENU  (Esc)', PAL.neonYellow, mouse);
  ctx.restore();
}

export function renderFrame(ctx, world, mouse) {
  const W = CONFIG.arena.width;
  const H = CONFIG.arena.height;
  ctx.save();
  // Screen shake: offset the whole frame by a decaying random amount.
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
  }
  drawSkyline(ctx, world);
  drawFloor(ctx, world);
  if (world.screen === 'title') {
    drawTitle(ctx, world, mouse);
  } else {
    drawFighter(ctx, world, world.p1);
    drawFighter(ctx, world, world.p2);
    drawEffects(ctx, world);
    drawHud(ctx, world);
    drawBanner(ctx, world);
    if (world.screen === 'matchEnd') drawWinner(ctx, world, mouse);
  }
  ctx.restore();
  // Mute indicator.
  if (world.muted) {
    ctx.fillStyle = 'rgba(12, 8, 32, 0.8)';
    ctx.fillRect(W - 120, 150, 100, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${CONFIG.fonts.body}`;
    ctx.textAlign = 'center';
    ctx.fillText('MUTED (M)', W - 70, 173);
  }
}
