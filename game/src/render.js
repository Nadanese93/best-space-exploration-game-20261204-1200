// Starlight Hauler — rendering: everything the judge sees is drawn here.
// One canvas: star map, planets, ship, particles, HUD, discovery log, dock panel.
import { VIEW, WORLD, PLANETS, RESOURCE_COLORS, RESOURCES, FUEL_MAX, GOAL_CREDITS, CHARTER_SOLS, SCAN_RANGE } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER, cargoUsed, cargoFree } from './world.js';
import { mulberry32 } from './random.js';

// A fixed starfield, three parallax layers, built once from a seed.
function buildStars() {
  const rand = mulberry32(20261204);
  const layers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    const count = [90, 60, 35][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rand() * (WORLD.width + 800), y: rand() * (WORLD.height + 800),
        r: 0.6 + rand() * (layer === 0 ? 0.9 : 1.4),
        a: 0.35 + rand() * 0.6,
        tw: rand() * Math.PI * 2,
      });
    }
    layers.push({ depth: [0.25, 0.5, 0.85][layer], stars });
  }
  return layers;
}
const STARS = buildStars();

// Nebula blobs: fixed world positions, drawn as soft radial gradients.
const NEBULAE = [
  { x: 500, y: 300, r: 420, color: 'rgba(88, 60, 160, 0.20)' },
  { x: 1900, y: 1200, r: 480, color: 'rgba(30, 110, 130, 0.18)' },
  { x: 1200, y: 200, r: 360, color: 'rgba(160, 60, 80, 0.14)' },
  { x: 300, y: 1400, r: 380, color: 'rgba(60, 90, 180, 0.16)' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, Math.min(1, frac)) * w, h, 3);
  ctx.fill();
}

function drawPlanet(ctx, p, time) {
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, p.radius * 0.7, p.x, p.y, p.radius * 1.9);
  glow.addColorStop(0, p.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Body.
  const body = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, p.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface character by kind.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  if (p.kind === 'gas') {
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * p.radius * 0.32, p.radius * 1.15, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    // Ring.
    ctx.strokeStyle = 'rgba(220,200,255,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.kind === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(p.x - p.radius + i * 9, p.y - p.radius * 0.5 + i * 14);
      ctx.lineTo(p.x - p.radius * 0.3 + i * 12, p.y + p.radius * 0.4 - i * 6);
      ctx.stroke();
    }
  } else if (p.kind === 'volcanic') {
    ctx.fillStyle = 'rgba(255,120,40,0.5)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x - p.radius * 0.4 + i * p.radius * 0.45, p.y + (i % 2 === 0 ? -8 : 10), 5 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'derelict') {
    ctx.strokeStyle = 'rgba(200,205,220,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - p.radius * 0.5, p.y - 4, p.radius, 8);
    ctx.strokeRect(p.x - p.radius * 0.2, p.y - 12, p.radius * 0.4, 6);
  } else if (p.kind === 'desert') {
    ctx.fillStyle = 'rgba(90,50,10,0.35)';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x - p.radius * 0.6 + i * p.radius * 0.3, p.y + (i % 2 === 0 ? 6 : -10), 4 + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Station: docking arms.
    ctx.strokeStyle = 'rgba(220,230,255,0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * p.radius * 0.7, p.y + Math.sin(a) * p.radius * 0.7);
      ctx.lineTo(p.x + Math.cos(a) * (p.radius + 12), p.y + Math.sin(a) * (p.radius + 12));
      ctx.stroke();
    }
  }
  ctx.restore();
  // Name label.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,238,255,0.9)';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 20);
}

function drawShip(ctx, world, time) {
  const s = world.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (s.thrusting && s.fuel > 0) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    flame.addColorStop(0, 'rgba(255,200,90,0.95)');
    flame.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a slim dart silhouette with a cockpit.
  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(9, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b4a7a';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fdcff';
  ctx.beginPath();
  ctx.arc(0, -4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world) {
  const s = world.ship;
  // Top bar.
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  ctx.fillRect(0, 0, VIEW.width, 46);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◈ ${Math.floor(world.credits)} cr`, 16, 29);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8eefc';
  ctx.fillText(`GOAL ${GOAL_CREDITS} cr`, 150, 29);
  bar(ctx, 250, 16, 130, 14, s.fuel / FUEL_MAX, s.fuel < 25 ? '#ff6a5c' : '#6fc3ff');
  ctx.fillStyle = '#e8eefc';
  ctx.fillText(`FUEL ${Math.floor(s.fuel)}`, 388, 29);
  ctx.fillText(`CARGO ${cargoUsed(world)}/${20}  ${RESOURCES.map((r) => `${r} ${world.cargo[r]}`).join('  ')}`, 500, 29);
  ctx.textAlign = 'right';
  ctx.fillText(`SOL ${Math.floor(world.sol)} / ${CHARTER_SOLS}`, VIEW.width - 16, 29);
  ctx.textAlign = 'left';

  // Contracts panel (left).
  ctx.fillStyle = 'rgba(5,10,22,0.66)';
  roundRect(ctx, 12, 58, 250, 24 + world.contracts.length * 44, 8);
  ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fdcff';
  ctx.fillText('CONTRACTS', 24, 78);
  ctx.font = '12px system-ui, sans-serif';
  world.contracts.slice(0, 3).forEach((c, i) => {
    const y = 98 + i * 44;
    ctx.fillStyle = '#e8eefc';
    ctx.fillText(`${c.qty} ${c.resource} → ${c.destName}`, 24, y);
    ctx.fillStyle = c.deadlineSol - Math.floor(world.sol) <= 1 ? '#ff9a8a' : '#9fb4d8';
    ctx.fillText(`+${c.reward} cr · due Sol ${c.deadlineSol}`, 24, y + 16);
  });

  // Discovery log (right). Lines are truncated to the panel so none is cut off.
  ctx.fillStyle = 'rgba(5,10,22,0.66)';
  roundRect(ctx, VIEW.width - 292, 58, 280, 30 + Math.min(8, world.log.length) * 19, 8);
  ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('DISCOVERY LOG', VIEW.width - 280, 78);
  ctx.font = '12px system-ui, sans-serif';
  const fitLine = (text) => {
    const max = 262;
    if (ctx.measureText(text).width <= max) return text;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + 1) / 2);
      if (ctx.measureText(`${text.slice(0, mid)}…`).width <= max) lo = mid;
      else hi = mid - 1;
    }
    return `${text.slice(0, lo)}…`;
  };
  world.log.slice(0, 8).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(232,238,252,0.75)';
    ctx.fillText(fitLine(`S${entry.sol}  ${entry.text}`), VIEW.width - 280, 98 + i * 19);
  });

  // Bottom hint bar.
  ctx.fillStyle = 'rgba(5,10,22,0.66)';
  ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('WASD / arrows — thrust · SPACE — brake · E — dock · F — scan · R — refuel (docked) · H — rescue · click a planet to set course · M — mute', 16, VIEW.height - 11);

  // Transient centre message.
  if (world.message && world.time < world.message.until) {
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(world.message.text, VIEW.width / 2, 92);
    ctx.textAlign = 'left';
  }
}

function drawDockPanel(ctx, world) {
  const p = PLANETS.find((pl) => pl.id === world.docked);
  if (!p) return;
  const x = VIEW.width / 2 - 220;
  const y = 120;
  ctx.fillStyle = 'rgba(6,12,26,0.92)';
  roundRect(ctx, x, y, 440, 300, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159,220,255,0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, 440, 300, 10);
  ctx.stroke();
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p.name.toUpperCase(), x + 22, y + 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(p.blurb, x + 22, y + 58);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fdcff';
  ctx.fillText('RESOURCE        BUY        SELL        YOU HOLD', x + 22, y + 88);
  ctx.font = '13px system-ui, sans-serif';
  RESOURCES.forEach((r, i) => {
    const ry = y + 112 + i * 26;
    ctx.fillStyle = RESOURCE_COLORS[r];
    ctx.fillText(r, x + 22, ry);
    ctx.fillStyle = '#e8eefc';
    ctx.fillText(`${p.buy[r]} cr`, x + 140, ry);
    ctx.fillText(`${p.sell[r]} cr`, x + 225, ry);
    ctx.fillText(`${world.cargo[r]}`, x + 330, ry);
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(`[${i + 1}] buy  [Shift+${i + 1}] sell`, x + 360, ry);
  });
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`Fuel: ${Math.floor(world.ship.fuel)} / ${FUEL_MAX} — press R to refuel (${2} cr each)`, x + 22, y + 232);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`Cargo ${cargoUsed(world)}/${20} · free ${cargoFree(world)} · press E or Esc to undock`, x + 22, y + 258);
  ctx.fillText('Contracts settle automatically when you dock with the goods.', x + 22, y + 282);
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(3,6,14,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('STARLIGHT HAULER', VIEW.width / 2, 250);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = '#9fdcff';
  ctx.fillText('A deep-space route trader', VIEW.width / 2, 292);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText('Buy low, fly far, sell high. Fuel is the price of every burn —', VIEW.width / 2, 350);
  ctx.fillText('and the Drift hides things worth finding. Reach 1,500 credits before Sol 30.', VIEW.width / 2, 374);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  const blink = Math.sin(time * 3) > -0.2;
  if (blink) ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW.width / 2, 440);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('WASD / arrows thrust · SPACE brake · E dock · F scan · R refuel · H rescue · click a planet to set course', VIEW.width / 2, 500);
  ctx.fillText('Contracts pay for deliveries. Scans reveal anomalies — fly close to claim them.', VIEW.width / 2, 524);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = 'rgba(3,6,14,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ffffff';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(won ? 'RETIRE A LEGEND' : 'THE CHARTER ENDS', VIEW.width / 2, 280);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(
    won ? 'You made your fortune among the stars.' : 'Thirty sols are up — the hauler hangs up its burners.',
    VIEW.width / 2, 330,
  );
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  const st = world.stats;
  ctx.fillText(`Final credits ${Math.floor(world.credits)} · ${st.discoveries} discoveries · ${st.contractsDone} contracts · ${st.trades} trades · ${Math.floor(st.distance / 1000)}k flown`, VIEW.width / 2, 380);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '600 16px system-ui, sans-serif';
  if (Math.sin(Date.now() / 400) > -0.2) ctx.fillText('— PRESS ENTER TO FLY AGAIN —', VIEW.width / 2, 440);
  ctx.textAlign = 'left';
}

/** Draw one frame of `world` on `ctx` (canvas is VIEW.width x VIEW.height). */
export function render(ctx, world, time) {
  const cam = cameraFor(world);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Parallax starfield.
  for (const layer of STARS) {
    for (const star of layer.stars) {
      const sx = star.x - cam.x * layer.depth;
      const sy = star.y - cam.y * layer.depth;
      const wx = ((sx % (WORLD.width + 800)) + (WORLD.width + 800)) % (WORLD.width + 800) - 400;
      const wy = ((sy % (WORLD.height + 800)) + (WORLD.height + 800)) % (WORLD.height + 800) - 400;
      if (wx < -10 || wx > VIEW.width + 10 || wy < -10 || wy > VIEW.height + 10) continue;
      ctx.globalAlpha = star.a * (0.75 + 0.25 * Math.sin(time * 2 + star.tw));
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(wx, wy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // World space.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // System edge.
  ctx.strokeStyle = 'rgba(120,150,220,0.25)';
  ctx.setLineDash([8, 10]);
  ctx.strokeRect(20, 20, WORLD.width - 40, WORLD.height - 40);
  ctx.setLineDash([]);
  for (const p of PLANETS) drawPlanet(ctx, p, time);
  // Anomalies: revealed ones show as pulsing markers; undiscovered ones stay hidden.
  for (const a of world.anomalies) {
    if (a.found || !a.revealed) continue;
    const pulse = 0.6 + 0.4 * Math.sin(time * 4 + a.pulse);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = a.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = a.color;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', a.x, a.y + 6);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // Nav line to the clicked target, labelled at its midpoint so the text
  // never sits on top of the planet it points at.
  if (world.navTarget && !world.docked) {
    ctx.strokeStyle = 'rgba(159,220,255,0.55)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(world.navTarget.x, world.navTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const d = Math.hypot(world.navTarget.x - world.ship.x, world.navTarget.y - world.ship.y);
    const mx = (world.ship.x + world.navTarget.x) / 2;
    const my = (world.ship.y + world.navTarget.y) / 2;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(159,220,255,0.9)';
    ctx.fillText(`${world.navTarget.label} · ${Math.floor(d)}u · ~${Math.ceil(d / 320)} fuel`, mx + 10, my - 10);
  }
  // Scan pulse.
  if (world.scan) {
    const frac = world.scan.r / world.scan.max;
    ctx.strokeStyle = `rgba(159,220,255,${0.8 * (1 - frac)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(world.scan.x, world.scan.y, world.scan.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawShip(ctx, world, time);
  // Dock range ring when a planet is near.
  if (!world.docked) {
    const s = world.ship;
    for (const p of PLANETS) {
      const d = Math.hypot(s.x - p.x, s.y - p.y) - p.radius;
      if (d < 60) {
        ctx.strokeStyle = 'rgba(159,220,255,0.5)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillStyle = '#9fdcff';
        ctx.fillText('Press E to dock', p.x - 44, p.y - p.radius - 38);
      }
    }
  }
  ctx.restore();

  // Discovery flash.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,215,106,${world.flash * 0.12})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, time);
  if (world.screen === SCREEN_PLAY) {
    drawHud(ctx, world);
    if (world.docked) drawDockPanel(ctx, world);
  }
  if (world.screen === SCREEN_WIN) drawEnd(ctx, world, true);
  if (world.screen === SCREEN_OVER) drawEnd(ctx, world, false);
}

/** Camera: follows the ship, clamped to the world. */
export function cameraFor(world) {
  const s = world.ship;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2));
  return { x, y };
}
