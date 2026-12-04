// The screenshot scenes behind ?shot=start|play|discovery|end. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot
// (point at a goal, thrust when lined up, brake when too fast, scan and land
// when close and slow, refuel when the tanks run low), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { LAND, SCAN, SHIP, STEP } from './config.js';
import { EVENT_LAND, EVENT_OVER, EVENT_WIN, emptyInput } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 38;
const END_LIMIT_SECONDS = 900;
const DISCOVERY_LIMIT_SECONDS = 60;
const SAMPLE = 1 / 30;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * One step of the autopilot: where to go, how fast, and whether to scan or
 * land. The pilot refuels at Harbor Station when the tanks run low, scans the
 * nearest uncharted site, lands to claim it, and comes home once all nine
 * are charted.
 */
function pilotInput(world) {
  const state = world.state;
  const ship = state.ship;
  const input = emptyInput();
  if (state.over || state.won) return input;

  const speed = Math.hypot(ship.vx, ship.vy);
  const station = { x: 420, y: 1800 };
  const allCharted = world.chartedCount() === state.sites.length;

  // Refuel first when the tanks are low: drift home and wait for a full tank.
  if (state.fuel < 28 && !allCharted) {
    const homeDistance = distance(ship.x, ship.y, station.x, station.y);
    if (homeDistance < 150 && speed < 80) return input; // docked: refuelling happens on its own
    return steerToward(world, station.x, station.y, 60);
  }

  // Claim a just-charted site before moving on: the pilot lands on the
  // nearest scanned, unclaimed, landable site when it is close by. This
  // runs before the trip home, so the last site charted is claimed too.
  const claim = nearestClaimable(world);
  if (claim) {
    const claimDistance = distance(ship.x, ship.y, claim.x, claim.y);
    if (claimDistance < 700) {
      if (claimDistance < claim.radius + LAND.rangeExtra && speed < LAND.maxSpeed) {
        const held = brakeToward(world, claim.x, claim.y);
        held.land = true;
        return held;
      }
      return steerToward(world, claim.x, claim.y, claimDistance > 400 ? 200 : 90);
    }
  }

  if (allCharted) {
    const homeDistance = distance(ship.x, ship.y, station.x, station.y);
    if (homeDistance < 150 && speed < 80) return input; // home: the win lands on its own
    return steerToward(world, station.x, station.y, 60);
  }

  const target = world.nearestUnscanned();
  if (!target) return steerToward(world, station.x, station.y, 60);
  const targetDistance = distance(ship.x, ship.y, target.x, target.y);

  // Scan when inside the ring and slow enough to hold the lock.
  if (!target.scanned && targetDistance < target.radius + SCAN.rangeExtra && speed < 120) {
    const held = brakeToward(world, target.x, target.y);
    held.scan = true;
    return held;
  }
  // Embermaw answers its scan from inside the burn: approach, scan, leave fast.
  const approach = target.kind === 'star' ? 330 : target.radius + 120;
  const cruise = targetDistance > 900 ? 340 : 200;
  if (targetDistance > approach) return steerToward(world, target.x, target.y, cruise);
  return brakeToward(world, target.x, target.y);
}

/** The nearest charted site whose ore is still unclaimed (stars and gas giants have no landing). */
function nearestClaimable(world) {
  const state = world.state;
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (!site.scanned || site.collected) continue;
    if (site.kind === 'star' || site.kind === 'gas') continue;
    const d = distance(state.ship.x, state.ship.y, site.x, site.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return best;
}

/** Steer at `goal` at up to `cruise` speed, thrusting only when lined up. */
function steerToward(world, gx, gy, cruise) {
  const state = world.state;
  const ship = state.ship;
  const input = emptyInput();
  const dx = gx - ship.x;
  const dy = gy - ship.y;
  const dist = Math.hypot(dx, dy);
  const desiredSpeed = clamp(dist * 0.45, 50, cruise);
  const desiredVx = (dx / dist) * desiredSpeed;
  const desiredVy = (dy / dist) * desiredSpeed;
  const errorX = desiredVx - ship.vx;
  const errorY = desiredVy - ship.vy;
  const errorSpeed = Math.hypot(errorX, errorY);
  if (errorSpeed < 20) return input;
  const wantAngle = Math.atan2(errorY, errorX);
  const diff = wrapAngle(wantAngle - ship.angle);
  input.turn = clamp(diff * 2.5, -1, 1);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (Math.abs(diff) < 0.7) input.thrust = true;
  if (speed > desiredSpeed + 90) input.brake = true;
  return input;
}

/** Kill speed while holding near a point (for scans and landings). */
function brakeToward(world, gx, gy) {
  const state = world.state;
  const ship = state.ship;
  const input = emptyInput();
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 25) {
    // Nudge gently toward the point when nearly stopped.
    const dx = gx - ship.x;
    const dy = gy - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 30) {
      const wantAngle = Math.atan2(dy, dx);
      input.turn = clamp(wrapAngle(wantAngle - ship.angle) * 2.5, -1, 1);
      if (Math.abs(wrapAngle(wantAngle - ship.angle)) < 0.7) input.thrust = true;
    }
    return input;
  }
  // Point the nose against the velocity and brake.
  const wantAngle = Math.atan2(-ship.vy, -ship.vx);
  input.turn = clamp(wrapAngle(wantAngle - ship.angle) * 2.5, -1, 1);
  if (Math.abs(wrapAngle(wantAngle - ship.angle)) < 0.7) input.brake = true;
  return input;
}

/**
 * Set `world` to the named scene (start, play, discovery or end; any other
 * name is start) and return the screen to draw over it and the best credits
 * to show.
 */
export { pilotInput };
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, emptyInput(), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'discovery') {
    for (let index = 0; index < DISCOVERY_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, pilotInput(world), false);
      if (events & EVENT_LAND) {
        for (let extra = 0; extra < 30; extra += 1) world.step(STEP, emptyInput(), false);
        return { screen: SCREEN_PLAY, best: 0 };
      }
      if (events & (EVENT_OVER | EVENT_WIN)) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, pilotInput(world), false);
    if (events & EVENT_WIN) return { screen: SCREEN_WIN, best: world.state.credits };
    if (events & EVENT_OVER) return { screen: SCREEN_OVER, best: 0 };
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
