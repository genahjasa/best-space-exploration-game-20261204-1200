// Lantern Reach: every tuning number, colour and world fact in one place.
// The chart is a fixed 5200 x 3600 star map; the renderer scales a 1280 x 720
// logical view to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  turnRate: 3.4,
  thrustAccel: 300,
  brakeAccel: 220,
  maxSpeed: 430,
  thrustFuelPerSecond: 6,
  brakeFuelPerSecond: 2.5,
  dragPerSecond: 0.02,
};

export const FUEL = { max: 100, lowWarn: 25, stationRate: 26, scoopRate: 16 };
export const HULL = { max: 100 };

export const SCAN = { rangeExtra: 260, seconds: 2 };
export const LAND = { rangeExtra: 46, maxSpeed: 55 };

/** Home base. Docking (slow and close) refuels the ship. */
export const STATION = { x: 420, y: 1800, radius: 58, dockRange: 150, dockSpeed: 80 };

/** The nine sites worth reaching. Ore grows with distance from home: the map rewards going further. */
export const SITES = [
  { id: 'cinder', name: 'Cinder', kind: 'rocky', x: 1080, y: 1480, radius: 46, ore: 150, colour: '#c96f4a', detail: 'Scorched rock, old lava flows. Worth a look.' },
  { id: 'tidalmere', name: 'Tidalmere', kind: 'ocean', x: 1520, y: 2380, radius: 58, ore: 220, colour: '#3f8fd2', detail: 'A world of shallow seas under a pale sun.' },
  { id: 'frostfall', name: 'Frostfall', kind: 'ice', x: 2120, y: 1080, radius: 52, ore: 300, colour: '#bcd9e8', detail: 'Glacier fields hide frozen volatiles.' },
  { id: 'gilded', name: 'Gilded Hollow', kind: 'belt', x: 2620, y: 2120, radius: 40, ore: 520, colour: '#d8a94e', detail: 'A rich claim inside a drifting rock belt.' },
  { id: 'verdant', name: 'Verdant', kind: 'garden', x: 3080, y: 2920, radius: 64, ore: 420, colour: '#5da85c', detail: 'Green continents, breathable air, quiet seas.' },
  { id: 'zephyr', name: 'Zephyr', kind: 'gas', x: 3620, y: 1280, radius: 88, ore: 0, colour: '#d8b48a', detail: 'A banded giant. Skim its upper clouds to refuel.' },
  { id: 'choir', name: 'Hollow Choir', kind: 'ruin', x: 4120, y: 2420, radius: 48, ore: 640, colour: '#9a7fd0', detail: 'Silent arches sing when the wind moves through.' },
  { id: 'embermaw', name: 'Embermaw', kind: 'star', x: 4580, y: 880, radius: 110, ore: 0, colour: '#e84a2a', detail: 'A dying red giant. Scan from a safe distance.' },
  { id: 'pale', name: 'The Pale', kind: 'anomaly', x: 4920, y: 1760, radius: 42, ore: 900, colour: '#e8f4ff', detail: 'Something out here bends the starlight. Chart it.' },
];

/** Embermaw's burn: inside this radius the hull takes damage. */
export const EMBER_BURN_RADIUS = 430;
export const EMBER_BURN_PER_SECOND = 5;

/** The drifting rock belt around Gilded Hollow. */
export const BELT = { siteId: 'gilded', rocks: 16, inner: 200, outer: 480, minRock: 7, maxRock: 15, hitDamage: 8 };

/** Survey data from Embermaw is worth credits even though nothing lands there. */
export const EMBER_SURVEY_CREDITS = 150;

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 30, 0.88)',
  panelEdge: '#2a3a55',
  text: '#e8eef7',
  muted: '#93a3bb',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  fuelLow: '#ff7a59',
  hull: '#7ee081',
  hullLow: '#ff5a5a',
  banner: '#ffd977',
  logGood: '#9fe8a9',
  logWarn: '#ffb37a',
  logBad: '#ff8a8a',
  waypoint: '#7fd4ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best credits total is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-reach.best';
