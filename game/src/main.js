// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, game over and victory.
//
// ?seed=N fixes the chart. ?shot=start|play|discovery|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createSeededRandom } from './random.js';
import { createWorld, EVENT_LAND, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_LAND, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createSeededRandom(seed));
const renderer = createRenderer(canvas);

// A read-only handle for automated play-testing (never used by the game
// itself): the world state, the renderer and the current screen.
let currentScreen = SCREEN_TITLE;
window.__lantern = {
  world,
  renderer,
  get screen() {
    return currentScreen;
  },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  // Click a planet to chart a course to it; click empty space to clear.
  const input = createInput(canvas, (clientX, clientY) => {
    const point = renderer.toWorld(clientX, clientY, world.state);
    let picked = null;
    let pickedDistance = Infinity;
    for (const site of world.state.sites) {
      const d = Math.hypot(site.x - point.x, site.y - point.y);
      if (d < site.radius + 30 && d < pickedDistance) {
        pickedDistance = d;
        picked = site;
      }
    }
    world.state.selectedSiteId = picked ? picked.id : null;
  });
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    currentScreen = SCREEN_PLAY;
    announce('Playing. Chart the nine sites of the Veil Reach.');
  }

  function endGame(reason) {
    currentScreen = SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(reason === 'stranded' ? 'Stranded. Game over.' : 'Ship lost. Game over.');
  }

  function winGame() {
    currentScreen = SCREEN_WIN;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(`Chart complete. ${world.state.credits} credits.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_OVER || currentScreen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && currentScreen === SCREEN_PAUSED) {
      currentScreen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    if (currentScreen === SCREEN_TITLE) {
      world.step(STEP, world.emptyInput(), true);
      return;
    }
    const held = input.held();
    const stepInput = {
      turn: held.turn,
      thrust: held.thrust,
      brake: held.brake,
      scan: Boolean(actions & ACTION_SCAN),
      land: Boolean(actions & ACTION_LAND),
    };
    const events = world.step(STEP, stepInput, false);
    if (events & EVENT_WIN) winGame();
    else if (events & EVENT_OVER) endGame(world.state.overReason);
    else if (events & EVENT_LAND) announce(`Claimed. ${world.state.credits} credits.`);
    else if (events & EVENT_SCAN) announce('Site charted.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    let firstStep = true;
    if (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_PLAY) {
      while (accumulator >= STEP && (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_PLAY)) {
        step(firstStep ? actions : 0);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, currentScreen, best, world);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Reach. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
