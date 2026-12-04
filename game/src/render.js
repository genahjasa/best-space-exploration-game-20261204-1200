// Everything the eye sees: the star chart, the ship, the planets, the HUD
// (fuel, hull, credits, clock, sites), the survey log, the minimap, the
// discovery banner, and the title / pause / end screens. No rules live here.

import { EMBER_BURN_RADIUS, FONT, PALETTE, SHIP, STATION, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededValue(seed, index) {
  let x = (seed + index * 2654435761) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function rankTitle(credits) {
  if (credits >= 3000) return 'Master Cartographer';
  if (credits >= 2000) return 'Star Chartist';
  if (credits >= 1000) return 'Surveyor First Class';
  return 'Rookie Surveyor';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale);
    canvas.height = Math.round(VIEW.height * scale);
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function camera(state) {
    return {
      x: clamp(state.ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(state.ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  /** Screen position of a world point, for click handling. */
  function toScreen(worldX, worldY, state) {
    const cam = camera(state);
    const scale = canvas.width / VIEW.width;
    return { x: (worldX - cam.x) * scale, y: (worldY - cam.y) * scale };
  }

  /** World point under a mouse click (client coordinates). */
  function toWorld(clientX, clientY, state) {
    const rect = canvas.getBoundingClientRect();
    const scale = VIEW.width / rect.width;
    const cam = camera(state);
    return {
      x: (clientX - rect.left) * scale + cam.x,
      y: (clientY - rect.top) * scale + cam.y,
    };
  }

  function drawStarfield(state, cam) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.nebulae) {
      const x = nebula.x - cam.x * 0.6;
      const y = nebula.y - cam.y * 0.6;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, nebula.radius);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - nebula.radius, y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.stars) {
      const x = (((star.x - cam.x * star.depth) % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      const y = (((star.y - cam.y * star.depth) % (VIEW.height + 40)) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      const twinkle = 0.55 + 0.45 * Math.sin(state.clock * 1.7 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(state, site) {
    const x = site.x;
    const y = site.y;
    if (site.kind === 'star') {
      const glow = ctx.createRadialGradient(x, y, site.radius * 0.4, x, y, EMBER_BURN_RADIUS * 0.55);
      glow.addColorStop(0, 'rgba(232, 74, 42, 0.20)');
      glow.addColorStop(1, 'rgba(232, 74, 42, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - EMBER_BURN_RADIUS * 0.55, y - EMBER_BURN_RADIUS * 0.55, EMBER_BURN_RADIUS * 1.1, EMBER_BURN_RADIUS * 1.1);
    }
    if (site.kind === 'anomaly') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, site.radius * 2.2);
      glow.addColorStop(0, 'rgba(232, 244, 255, 0.28)');
      glow.addColorStop(1, 'rgba(232, 244, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - site.radius * 2.2, y - site.radius * 2.2, site.radius * 4.4, site.radius * 4.4);
    }
    const gradient = ctx.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.35, site.radius * 0.1, x, y, site.radius);
    gradient.addColorStop(0, site.colour);
    gradient.addColorStop(1, '#0a0d18');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, TAU);
    ctx.fill();
    // Surface marks, seeded per site so the same world always looks the same.
    const seed = hashSeed(site.id);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    const marks = site.kind === 'gas' ? 0 : 6;
    for (let i = 0; i < marks; i += 1) {
      const a = seededValue(seed, i * 2) * TAU;
      const r = seededValue(seed, i * 2 + 1) * site.radius * 0.62;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 3 + seededValue(seed, i * 3) * site.radius * 0.14, 0, TAU);
      ctx.fill();
    }
    if (site.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.5)';
      ctx.lineWidth = 5;
      for (const band of [-0.45, -0.1, 0.3]) {
        ctx.beginPath();
        ctx.ellipse(x, y + site.radius * band, site.radius * 0.96, site.radius * 0.2, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(216, 180, 138, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, site.radius * 1.45, site.radius * 0.32, -0.18, 0, TAU);
      ctx.stroke();
    }
    if (site.kind === 'ruin') {
      ctx.strokeStyle = 'rgba(230, 220, 255, 0.85)';
      ctx.lineWidth = 3;
      for (const off of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.arc(x + off, y + 6, 9, Math.PI, 0);
        ctx.stroke();
      }
    }
    if (site.kind === 'anomaly') {
      ctx.strokeStyle = 'rgba(232, 244, 255, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const start = state.clock * 0.7 + (i * TAU) / 3;
        ctx.beginPath();
        ctx.arc(x, y, site.radius * (0.45 + i * 0.22), start, start + 2.1);
        ctx.stroke();
      }
    }
    if (site.kind === 'star') {
      ctx.strokeStyle = 'rgba(255, 190, 120, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, site.radius * 0.82, state.clock * 0.4, state.clock * 0.4 + 4.4);
      ctx.stroke();
    }
    // Scan ring: a dashed ring while unscanned, a solid ring once charted.
    ctx.strokeStyle = site.scanned ? 'rgba(127, 212, 255, 0.85)' : 'rgba(147, 163, 187, 0.45)';
    ctx.lineWidth = site.scanned ? 2 : 1.5;
    ctx.setLineDash(site.scanned ? [] : [6, 6]);
    ctx.beginPath();
    ctx.arc(x, y, site.radius + 8, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // Label: name always; value once scanned and unclaimed.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = site.scanned ? '#e8eef7' : '#93a3bb';
    ctx.fillText(site.name, x, y - site.radius - 16);
    if (site.scanned && !site.collected && site.ore > 0) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`${site.ore} ore`, x, y - site.radius - 34);
    }
    if (site.collected) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = '#7ee081';
      ctx.fillText('claimed ✓', x, y - site.radius - 34);
    }
  }

  function drawStation(state) {
    const x = STATION.x;
    const y = STATION.y;
    const spin = state.clock * 0.25;
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, STATION.radius, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, STATION.radius * 0.55, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      const a = spin + (i * TAU) / 3;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * STATION.radius * 0.55, y + Math.sin(a) * STATION.radius * 0.55);
      ctx.lineTo(x + Math.cos(a) * STATION.radius, y + Math.sin(a) * STATION.radius);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd977';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, TAU);
    ctx.fill();
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8eef7';
    ctx.fillText('Harbor Station', x, y - STATION.radius - 16);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('dock here to refuel', x, y + STATION.radius + 22);
  }

  function drawRocks(state) {
    ctx.fillStyle = '#8d94a6';
    for (const rock of state.rocks) {
      const belt = state.sites.find((site) => site.id === 'gilded');
      const x = belt.x + Math.cos(rock.angle) * rock.radius;
      const y = belt.y + Math.sin(rock.angle) * rock.radius;
      ctx.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const a = rock.spin + (i * TAU) / rock.points.length;
        const r = rock.rockRadius * rock.points[i];
        if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (state.invulnerable > 0 && Math.floor(state.clock * 10) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 20 + Math.sin(state.clock * 40) * 6;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
      flame.addColorStop(0, '#ffd977');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flicker, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Scan progress ring around the ship.
    if (state.scanning) {
      const target = state.sites.find((site) => site.id === state.scanning.siteId);
      const done = 1 - state.scanning.left / 2;
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, 30, -Math.PI / 2, -Math.PI / 2 + done * TAU);
      ctx.stroke();
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7fd4ff';
      ctx.fillText(`SCANNING ${target ? target.name.toUpperCase() : ''}…`, ship.x, ship.y - 42);
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (state.scanFlash > 0) {
      ctx.globalAlpha = state.scanFlash * 0.5;
      ctx.fillStyle = '#7fd4ff';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.globalAlpha = 1;
    }
  }

  function drawSelection(state, cam) {
    const selected = state.sites.find((site) => site.id === state.selectedSiteId);
    if (!selected) return;
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(selected.x, selected.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const midX = (state.ship.x + selected.x) / 2;
    const midY = (state.ship.y + selected.y) / 2;
    const dist = Math.hypot(selected.x - state.ship.x, selected.y - state.ship.y);
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.waypoint;
    ctx.fillText(`${selected.name} · ${Math.round(dist)} units`, midX, midY - 10);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(selected.x, selected.y, selected.radius + 16, 0, TAU);
    ctx.stroke();
  }

  function bar(x, y, width, label, fraction, colour) {
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, x, y - 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, y, width, 12);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, Math.max(0, width * clamp(fraction, 0, 1)), 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, 12);
  }

  function drawHud(state, world, screen) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, 58);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 58.5);
    ctx.lineTo(VIEW.width, 58.5);
    ctx.stroke();
    const fuelColour = state.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
    bar(16, 22, 190, 'FUEL', state.fuel / 100, fuelColour);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${Math.round(state.fuel)}`, 212, 33);
    bar(250, 22, 150, 'HULL', state.hull / 100, state.hull < 30 ? PALETTE.hullLow : PALETTE.hull);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${Math.round(state.hull)}`, 406, 33);
    const charted = world.chartedCount();
    ctx.font = `600 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Chart ${charted}/9 sites`, VIEW.width / 2, 26);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(charted === 9 ? 'All charted — return to Harbor Station' : 'Scan each site, land to claim its ore', VIEW.width / 2, 46);
    ctx.textAlign = 'right';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`◈ ${state.credits.toLocaleString('en-US')} credits`, VIEW.width - 16, 26);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`TIME ${world.formatClock(state.clock)}`, VIEW.width - 16, 46);

    if (screen !== SCREEN_PLAY) return;
    if (state.fuel < 25 && !state.over && !state.won) {
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = Math.floor(state.clock * 3) % 2 === 0 ? PALETTE.fuelLow : PALETTE.text;
      ctx.fillText('⚠ LOW FUEL — dock at Harbor Station or skim Zephyr', VIEW.width / 2, 82);
    }
    if (state.strandedTimer > 0) {
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.logBad;
      ctx.fillText(`NO FUEL — adrift… stranded in ${Math.max(0, 4 - state.strandedTimer).toFixed(1)}s`, VIEW.width / 2, 104);
    }
    if (world.dockedAtStation() && state.fuel < 100) {
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7ee081';
      ctx.fillText('REFUELLING at Harbor Station…', VIEW.width / 2, 104);
    } else if (world.scoopingAtZephyr() && state.fuel < 100) {
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7ee081';
      ctx.fillText('SKIMMING FUEL from Zephyr’s clouds…', VIEW.width / 2, 104);
    }
  }

  function drawMinimap(state) {
    const mapW = 216;
    const mapH = 150;
    const mapX = VIEW.width - mapW - 14;
    const mapY = 70;
    const sx = mapW / WORLD.width;
    const sy = mapH / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapW, mapH);
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('STAR CHART', mapX + 8, mapY + 14);
    for (const site of state.sites) {
      const x = mapX + site.x * sx;
      const y = mapY + site.y * sy;
      ctx.fillStyle = site.collected ? '#7ee081' : site.scanned ? site.colour : 'rgba(232, 238, 247, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, site.scanned ? 4 : 3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(mapX + STATION.x * sx, mapY + STATION.y * sy, 4, 0, TAU);
    ctx.fill();
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(mapX + ship.x * sx, mapY + ship.y * sy);
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLog(state) {
    const entries = state.log.slice(-6);
    const panelH = 20 + entries.length * 19;
    const panelY = VIEW.height - panelH - 12;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(12, panelY, 470, panelH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(12.5, panelY + 0.5, 470, panelH);
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SHIP’S LOG', 24, panelY + 16);
    ctx.font = `13px ${FONT}`;
    entries.forEach((entry, i) => {
      const colour = entry.tone === 'good' ? PALETTE.logGood : entry.tone === 'warn' ? PALETTE.logWarn : entry.tone === 'bad' ? PALETTE.logBad : PALETTE.text;
      ctx.fillStyle = colour;
      const minutes = Math.floor(entry.time / 60);
      const seconds = Math.floor(entry.time % 60);
      const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      ctx.fillText(`${stamp}  ${entry.text}`, 24, panelY + 36 + i * 19);
    });
  }

  function drawHints() {
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('W thrust · A / D steer · S brake · E scan · L land · click a planet to chart a course · P pause', VIEW.width - 16, VIEW.height - 18);
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const left = state.banner.until - state.clock;
    const alpha = clamp(left / 1, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = `700 34px ${FONT}`;
    ctx.fillStyle = PALETTE.banner;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillText(state.banner.title, VIEW.width / 2, 150);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.banner.sub, VIEW.width / 2, 180);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 6, 12, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = `700 52px ${FONT}`;
    ctx.fillStyle = accent || PALETTE.text;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 16;
    ctx.fillText(title, VIEW.width / 2, 240);
    ctx.shadowBlur = 0;
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 292 + i * 30);
    });
  }

  function draw(state, screen, best, world) {
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    const cam = camera(state);
    drawStarfield(state, cam);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawRocks(state);
    for (const site of state.sites) drawSite(state, site);
    drawStation(state);
    drawSelection(state, cam);
    drawShip(state);
    drawParticles(state);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      overlay('LANTERN REACH', [
        'Survey ship SS Lantern · chart the nine sites of the Veil Reach',
        'Thrust costs fuel — drift is free. Scan a site to learn its worth, land to claim its ore.',
        'Beware Embermaw’s burn and the rock belt of Gilded Hollow.',
        'Chart every site, then bring the ship home to Harbor Station.',
        '',
        `Best haul so far: ${best.toLocaleString('en-US')} credits`,
        'Press SPACE or click to launch',
      ], '#ffd977');
      return;
    }
    drawHud(state, world, screen);
    drawMinimap(state);
    drawLog(state);
    drawHints();
    if (screen === SCREEN_PLAY) drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The Lantern holds position among the stars.', 'Press P or SPACE to keep flying'], '#e8eef7');
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'stranded'
        ? 'Out of fuel and adrift — the Lantern never came home.'
        : 'The Lantern’s hull gave out among the stars.';
      overlay(state.overReason === 'stranded' ? 'STRANDED' : 'SHIP LOST', [
        reason,
        `Sites charted ${world.chartedCount()}/9 · ore claimed ${world.claimedCount()} · ${state.credits.toLocaleString('en-US')} credits`,
        `Time ${world.formatClock(state.clock)}`,
        '',
        'Press SPACE or click to fly again',
      ], '#ff8a8a');
    } else if (screen === SCREEN_WIN) {
      overlay('CHART COMPLETE', [
        `All nine sites of the Veil Reach, charted and home safe.`,
        `${state.credits.toLocaleString('en-US')} credits · ${world.formatClock(state.clock)} · rank: ${rankTitle(state.credits)}`,
        `Best haul: ${Math.max(best, state.credits).toLocaleString('en-US')} credits`,
        '',
        'Press SPACE or click to fly again',
      ], '#ffd977');
    }
  }

  return { draw, toScreen, toWorld };
}
