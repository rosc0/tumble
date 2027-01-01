# Tumble

A calm, endless pixel art puzzle. You are a 1x1x2 block rolling around a small ruin over water, collecting spots by landing the matching side on each one. Clear a room and drift on to the next.

## Play

- Swipe, use the arrow keys or WASD, or tap a faint shape to roll.
- Faint shapes show where each roll lands and which side ends up underneath. A white outline means it will collect a tile.
- A lying block covers two tiles, and either one counts.
- Two short guided rooms teach the idea. After that, every room has 3 to 6 different sides to collect.
- Undo (`Z`), restart (`R`) and hint (`H`) are free.

Your run and best score are kept in the browser.

## Scoring

Each roll costs 1 point and each side collected pays 10. Spots are usually 3 to 5 rolls apart, so even at twice the fewest possible rolls a room nearly always pays. The score can't go below zero, and a cleared room never leaves you with less than you came in with.

## How rooms are made

`makeRoom` scatters holes and marks at random, then `solve` searches every position the block can reach. A room is only used if there is a way through it, in about the number of rolls `recipe` asks for at that level. This takes a few milliseconds, so the supply is endless. Any roll can be rolled back, so a room that can be solved at the start can be solved from anywhere. The same solver gives the hints.

## Run it

There is no build step and nothing to install. The page uses JavaScript modules, so it needs a local server:

```
npm start
```

Then open http://localhost:8000. `npm start` uses Python 3; any static file server works.

## Test

```
npm test
```

Uses Node's built-in test runner. GitHub runs the tests on every push to `main`.

## Put it online

GitHub Pages is free for public repos only. Make the repo public, then set Settings > Pages > Source to GitHub Actions, and run the "Test and deploy" workflow. After that every push to `main` deploys.

## Files

- `logic.js`: the rules, the room maker, the solver and the scoring. Difficulty by level is in `recipe`, points in `RULES`.
- `logic.test.js`: tests for the rules.
- `art.js`: the camera, the light, the pixel drawing and the six faces. The view angle is `TURN` and `LOOK_DOWN`.
- `block.js`: the block in 3D.
- `scene.js`: water, rocks and stone. Each place's colours are in `THEMES`.
- `fx.js`: flying pixels and screen shake.
- `game.js`: the run, touch, keys and what gets drawn when.
- `index.html`: the page and its styles.

## Enemies

The `enemies` branch holds tested rules for a fighting mode: crabs, squid and urchins that mark their attacks, and an ability for each face. It has no screen yet.
