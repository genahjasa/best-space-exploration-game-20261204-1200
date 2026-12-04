// The chart itself: ship physics with visible drift, scanning, landing, hazards,
// fuel, the survey log, and the win/lose conditions. No drawing happens here.

import {
  BELT, EMBER_BURN_PER_SECOND, EMBER_BURN_RADIUS, EMBER_SURVEY_CREDITS,
  FUEL, HULL, LAND, SCAN, SHIP, SITES, STATION, WORLD,
} from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_OVER = 16;
export const EVENT_REFUEL = 32;

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** A fresh, empty input: no keys held, no one-shot actions. */
export function emptyInput() {
  return { turn: 0, thrust: false, brake: false, scan: false, land: false };
}

export function createWorld(random) {
  const state = {
    ship: { x: STATION.x + 130, y: STATION.y, vx: 0, vy: 0, angle: 0, thrusting: false, braking: false },
    fuel: FUEL.max,
    hull: HULL.max,
    credits: 0,
    clock: 0,
    sites: SITES.map((site) => ({ ...site, scanned: false, collected: false })),
    log: [],
    banner: null,
    particles: [],
    scanning: null,
    scanFlash: 0,
    strandedTimer: 0,
    invulnerable: 0,
    lastBurnWarn: -99,
    won: false,
    over: false,
    overReason: '',
    rocks: [],
    stars: [],
    nebulae: [],
    selectedSiteId: null,
    waypoint: null,
  };

  function log(message, tone) {
    state.log.push({ time: state.clock, text: message, tone: tone || 'info' });
    if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 0.7 + random() * 0.8,
        maxLife: 1.5,
        size: 1.5 + random() * 2.5,
        colour,
      });
    }
  }

  function showBanner(title, sub) {
    state.banner = { title, sub, until: state.clock + 3.2 };
  }

  function siteById(id) {
    for (const site of state.sites) if (site.id === id) return site;
    return null;
  }

  function nearestUnscanned() {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.scanned) continue;
      const d = distance(state.ship.x, state.ship.y, site.x, site.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function buildField() {
    state.rocks = [];
    const belt = siteById(BELT.siteId);
    for (let i = 0; i < BELT.rocks; i += 1) {
      const angle = random() * TAU;
      const radius = BELT.inner + random() * (BELT.outer - BELT.inner);
      const rockRadius = BELT.minRock + random() * (BELT.maxRock - BELT.minRock);
      state.rocks.push({
        angle,
        radius,
        rockRadius,
        orbitSpeed: (0.015 + random() * 0.03) * (random() < 0.5 ? 1 : -1),
        spin: random() * TAU,
        spinSpeed: (random() - 0.5) * 0.6,
        points: Array.from({ length: 7 }, () => 0.7 + random() * 0.6),
        cx: belt.x,
        cy: belt.y,
      });
    }
    state.stars = [];
    for (let i = 0; i < 420; i += 1) {
      state.stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        size: 0.6 + random() * 1.8,
        depth: 0.25 + random() * 0.75,
        twinkle: random() * TAU,
      });
    }
    const nebulaColours = ['rgba(84, 90, 180, 0.10)', 'rgba(40, 120, 140, 0.09)', 'rgba(150, 70, 110, 0.08)', 'rgba(60, 90, 190, 0.10)'];
    state.nebulae = [];
    for (let i = 0; i < 9; i += 1) {
      state.nebulae.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        radius: 380 + random() * 620,
        colour: nebulaColours[i % nebulaColours.length],
      });
    }
  }

  function reset() {
    state.ship = { x: STATION.x + 130, y: STATION.y, vx: 0, vy: 0, angle: 0, thrusting: false, braking: false };
    state.fuel = FUEL.max;
    state.hull = HULL.max;
    state.credits = 0;
    state.clock = 0;
    state.sites = SITES.map((site) => ({ ...site, scanned: false, collected: false }));
    state.log = [];
    state.banner = null;
    state.particles = [];
    state.scanning = null;
    state.scanFlash = 0;
    state.strandedTimer = 0;
    state.invulnerable = 0;
    state.lastBurnWarn = -99;
    state.won = false;
    state.over = false;
    state.overReason = '';
    state.selectedSiteId = null;
    state.waypoint = null;
    buildField();
    log('SS Lantern clears Harbor Station. Chart the nine sites of the Veil Reach.', 'info');
    log('Thrust costs fuel. Scan a site before you land on it.', 'info');
  }

  function dockedAtStation() {
    const ship = state.ship;
    return distance(ship.x, ship.y, STATION.x, STATION.y) < STATION.dockRange
      && Math.hypot(ship.vx, ship.vy) < STATION.dockSpeed;
  }

  function scoopingAtZephyr() {
    const ship = state.ship;
    const zephyr = siteById('zephyr');
    return distance(ship.x, ship.y, zephyr.x, zephyr.y) < zephyr.radius + 140
      && Math.hypot(ship.vx, ship.vy) < STATION.dockSpeed;
  }

  function beginScan(site) {
    state.scanning = { siteId: site.id, left: SCAN.seconds };
    log(`Scanning ${site.name}… hold steady.`, 'info');
  }

  function finishScan(site) {
    site.scanned = true;
    state.scanning = null;
    state.scanFlash = 0.5;
    burst(site.x, site.y, '#7fd4ff', 42, 190);
    if (site.kind === 'star') {
      state.credits += EMBER_SURVEY_CREDITS;
      showBanner(`SURVEYED: ${site.name}`, `Stellar data banked · +${EMBER_SURVEY_CREDITS} credits`);
      log(`${site.name} surveyed from a safe distance. Stellar data worth ${EMBER_SURVEY_CREDITS} credits.`, 'good');
    } else if (site.kind === 'gas') {
      showBanner(`CHARTED: ${site.name}`, 'Banded giant · skim its clouds to refuel');
      log(`${site.name} charted. Its upper clouds can be skimmed for fuel.`, 'good');
    } else {
      showBanner(`DISCOVERY: ${site.name}`, `${site.ore} ore under the surface · land to claim it`);
      log(`${site.name} scanned: ${site.detail} Survey value ${site.ore} ore.`, 'good');
    }
  }

  function landOn(site) {
    site.collected = true;
    state.credits += site.ore;
    burst(site.x, site.y, '#f2c94c', 70, 260);
    burst(state.ship.x, state.ship.y, '#ffffff', 24, 120);
    showBanner(`CLAIMED: ${site.name}`, `+${site.ore} ore · ${state.credits} credits banked`);
    log(`Landed on ${site.name}. ${site.ore} ore claimed. Total ${state.credits} credits.`, 'good');
  }

  function damage(amount, message) {
    if (state.invulnerable > 0 || state.over || state.won) return EVENT_HIT;
    state.hull = Math.max(0, state.hull - amount);
    state.invulnerable = 1.5;
    burst(state.ship.x, state.ship.y, '#ff8a5a', 26, 220);
    log(message, 'bad');
    if (state.hull <= 0) {
      state.over = true;
      state.overReason = 'destroyed';
      burst(state.ship.x, state.ship.y, '#ffb37a', 90, 320);
      log('Hull failure. SS Lantern is lost among the stars.', 'bad');
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /**
   * Advance the world one fixed step. `input` carries the held keys and the
   * one-shot scan/land presses for this step; `attract` runs the backdrop
   * (asteroids drift, particles fade) without the ship or the clock.
   */
  function step(dt, input, attract) {
    let events = 0;
    const ship = state.ship;

    for (const rock of state.rocks) {
      rock.angle += rock.orbitSpeed * dt;
      rock.spin += rock.spinSpeed * dt;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 0.6 * dt;
      p.vy *= 1 - 0.6 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt);
    if (state.invulnerable > 0) state.invulnerable = Math.max(0, state.invulnerable - dt);
    if (state.banner && state.clock > state.banner.until) state.banner = null;
    if (attract || state.over || state.won) return events;

    state.clock += dt;
    const speed = Math.hypot(ship.vx, ship.vy);

    // Steering and thrust. Thrust costs fuel; with empty tanks the ship only drifts.
    ship.angle += input.turn * SHIP.turnRate * dt;
    ship.thrusting = false;
    ship.braking = false;
    if (input.thrust && state.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.thrustFuelPerSecond * dt);
      ship.thrusting = true;
      const back = ship.angle + Math.PI;
      state.particles.push({
        x: ship.x + Math.cos(back) * 16, y: ship.y + Math.sin(back) * 16,
        vx: Math.cos(back) * 120 + (random() - 0.5) * 40,
        vy: Math.sin(back) * 120 + (random() - 0.5) * 40,
        life: 0.35, maxLife: 0.35, size: 2 + random() * 2, colour: '#ffb37a',
      });
    }
    if (input.brake && state.fuel > 0 && speed > 1) {
      const factor = Math.max(0, speed - SHIP.brakeAccel * dt) / speed;
      ship.vx *= factor;
      ship.vy *= factor;
      state.fuel = Math.max(0, state.fuel - SHIP.brakeFuelPerSecond * dt);
      ship.braking = true;
    }
    const drag = 1 - SHIP.dragPerSecond * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const newSpeed = Math.hypot(ship.vx, ship.vy);
    if (newSpeed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / newSpeed;
      ship.vy *= SHIP.maxSpeed / newSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 20, WORLD.width - 20);
    ship.y = clamp(ship.y + ship.vy * dt, 20, WORLD.height - 20);
    if (ship.x <= 20 || ship.x >= WORLD.width - 20) ship.vx = 0;
    if (ship.y <= 20 || ship.y >= WORLD.height - 20) ship.vy = 0;

    // Refuel: docked at Harbor Station, or skimming Zephyr's clouds.
    if (dockedAtStation()) {
      if (state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.stationRate * dt);
        events |= EVENT_REFUEL;
      }
    } else if (scoopingAtZephyr()) {
      if (state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.scoopRate * dt);
        events |= EVENT_REFUEL;
      }
    }

    // Scanning: hold still inside a site's scan ring and it answers.
    if (state.scanning) {
      const target = siteById(state.scanning.siteId);
      const inRange = target && distance(ship.x, ship.y, target.x, target.y) < target.radius + SCAN.rangeExtra;
      if (!inRange) {
        state.scanning = null;
        log('Scan broken — drifted out of range.', 'warn');
      } else {
        state.scanning.left -= dt;
        if (state.scanning.left <= 0) {
          finishScan(target);
          events |= EVENT_SCAN;
        }
      }
    } else if (input.scan) {
      let best = null;
      let bestDistance = Infinity;
      for (const site of state.sites) {
        if (site.scanned) continue;
        const d = distance(ship.x, ship.y, site.x, site.y);
        if (d < site.radius + SCAN.rangeExtra && d < bestDistance) {
          bestDistance = d;
          best = site;
        }
      }
      if (best) beginScan(best);
      else log('Nothing in scan range. Fly closer to a site.', 'warn');
    }

    // Landing: only on a scanned site, close and slow.
    if (input.land) {
      let best = null;
      let bestDistance = Infinity;
      for (const site of state.sites) {
        const d = distance(ship.x, ship.y, site.x, site.y);
        if (d < site.radius + LAND.rangeExtra && d < bestDistance) {
          bestDistance = d;
          best = site;
        }
      }
      if (!best) log('No site close enough to land on.', 'warn');
      else if (!best.scanned) log(`${best.name} is uncharted — scan it first (E).`, 'warn');
      else if (best.kind === 'star') log(`${best.name} burns too hot to land on. Its survey data is already banked.`, 'warn');
      else if (best.kind === 'gas') log(`${best.name} has no surface — skim its clouds to refuel instead.`, 'warn');
      else if (best.collected) log(`${best.name} is already claimed.`, 'info');
      else if (speed > LAND.maxSpeed) log(`Too fast to land on ${best.name} — brake below ${LAND.maxSpeed}.`, 'warn');
      else {
        landOn(best);
        events |= EVENT_LAND;
      }
    }

    // Hazards: Embermaw's burn and the rock belt.
    const ember = siteById('embermaw');
    if (!state.over && !state.won && distance(ship.x, ship.y, ember.x, ember.y) < EMBER_BURN_RADIUS) {
      // An environmental drain, not a collision: it ignores the brief
      // invulnerability a rock hit grants, and warns at most every 3 seconds.
      state.hull = Math.max(0, state.hull - EMBER_BURN_PER_SECOND * dt);
      if (state.clock - state.lastBurnWarn > 3) {
        state.lastBurnWarn = state.clock;
        log('Embermaw is scorching the hull — pull away!', 'warn');
      }
      if (random() < 0.25) burst(ship.x, ship.y, '#ff8a5a', 2, 120);
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'destroyed';
        burst(ship.x, ship.y, '#ffb37a', 90, 320);
        log('Hull failure. SS Lantern is lost among the stars.', 'bad');
        events |= EVENT_OVER;
      }
    }
    const belt = siteById(BELT.siteId);
    for (const rock of state.rocks) {
      const rx = belt.x + Math.cos(rock.angle) * rock.radius;
      const ry = belt.y + Math.sin(rock.angle) * rock.radius;
      if (distance(ship.x, ship.y, rx, ry) < rock.rockRadius + SHIP.radius) {
        const hit = damage(BELT.hitDamage, 'Struck a rock in the Gilded Hollow belt.');
        events |= hit;
        // Bounce away from the rock.
        const away = Math.atan2(ship.y - ry, ship.x - rx);
        ship.vx = Math.cos(away) * 160;
        ship.vy = Math.sin(away) * 160;
        break;
      }
    }

    // Stranded: out of fuel, barely moving, nowhere to refuel.
    if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 10 && !dockedAtStation() && !scoopingAtZephyr()) {
      state.strandedTimer += dt;
      if (state.strandedTimer > 4) {
        state.over = true;
        state.overReason = 'stranded';
        log('Tanks dry, adrift in the dark. SS Lantern is stranded.', 'bad');
        events |= EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }

    // Victory: every site charted, home again at Harbor Station.
    const charted = state.sites.filter((site) => site.scanned).length;
    if (charted === state.sites.length && dockedAtStation() && !state.won) {
      state.won = true;
      burst(STATION.x, STATION.y, '#f2c94c', 90, 300);
      burst(ship.x, ship.y, '#7fd4ff', 60, 220);
      showBanner('CHART COMPLETE', 'All nine sites of the Veil Reach, home safe');
      log(`Chart complete. ${state.credits} credits in ${formatClock(state.clock)}. Harbor Station welcomes SS Lantern home.`, 'good');
      events |= EVENT_WIN;
    }
    return events;
  }

  function formatClock(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function chartedCount() {
    return state.sites.filter((site) => site.scanned).length;
  }

  function claimedCount() {
    return state.sites.filter((site) => site.collected).length;
  }

  reset();
  return {
    state,
    reset,
    step,
    emptyInput,
    nearestUnscanned,
    siteById,
    dockedAtStation,
    scoopingAtZephyr,
    chartedCount,
    claimedCount,
    formatClock,
  };
}
