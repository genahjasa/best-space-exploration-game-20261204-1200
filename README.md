# Lantern Reach — a space survey game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/genahjasa/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/genahjasa/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Lantern Reach is a space exploration game about a survey ship, SS Lantern,
charting the nine sites of the Veil Reach. Fly out from Harbor Station, scan
each world to learn what it is worth, land to claim its ore, and bring the
full chart home — before the fuel runs out.

## How to play

- **The goal:** scan all nine sites, then dock back at Harbor Station. That
  finishes the chart and ends the run with your credits, time and rank.
- **Thrust costs fuel, drift is free.** Your ship keeps its velocity, so
  plan each burn: thrust toward a site, coast, brake gently to arrive slow.
- **Scan (E):** fly inside a site's dashed ring and hold steady for two
  seconds. The scan reveals the site's name, what it holds, and its ore
  value — and writes it in the ship's log.
- **Land (L):** on a scanned site, approach close and slow (under 55 speed)
  and land to claim its ore as credits. Richer sites lie farther from home.
- **Refuel:** dock slow and close at Harbor Station, or skim the clouds of
  Zephyr, the banded gas giant. Out of fuel and barely moving, far from
  either, the Lantern is stranded.
- **Hazards:** Embermaw, the dying red giant, scorches the hull up close —
  scan it from the edge of its ring. The rock belt around Gilded Hollow
  hurts when you hit a rock.
- **Mouse:** click a planet to chart a course to it (a dashed line and the
  distance appear); click empty space to clear it.

## Controls

- **W / ↑** thrust · **A / D** or **← / →** steer · **S / ↓** brake
- **E** scan · **L** land · **P** or **Esc** pause · **Space** start / restart
- **Mouse click** select a planet (or clear the selection)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network — the game is static files under `game/`.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game,
staged with `?shot=start|play|discovery|end&seed=7` (see `shots.json`):
launch, mid-flight with the HUD and log, the moment a discovery lands,
and the completed chart.

---

<sub>Entered on [make.fun](https://make.fun/?ref=maqpwds7&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
