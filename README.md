# Tumble

An endless pixel art puzzle. You are a 1x1x2 block rolling around a small ruin over water, and the face that lands underneath has to match the mark. Clear a room, go straight on to the next, and keep the score climbing.

## Play

- Swipe, use the arrow keys or WASD, or tap an outline to roll.
- Each outline shows where a roll lands and which face ends up underneath. White means it matches a mark.
- A lying block covers two tiles, and either one counts.
- Light every mark to clear the room. The next one slides in by itself.
- The number after your rolls is the fewest possible. Match it for a perfect room, and string perfect rooms together for a streak bonus.
- Undo (`Z`), restart (`R`) and hint (`H`) are free, but a hinted room can't be perfect.

Your run and best score are kept in the browser.

## How rooms are made

`makeRoom` scatters holes and marks at random, then `solve` searches every position the block can reach. A room is only used if there is a way through it, in about the number of rolls `recipe` asks for at that level. This takes a few milliseconds, so the supply is endless. The same solver gives the hints.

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
- `art.js`: the camera, the pixel drawing and the six faces.
- `block.js`: the block in 3D.
- `scene.js`: water, rocks and stone. Each place's colours are in `THEMES`.
- `fx.js`: flying pixels and screen shake.
- `game.js`: the run, touch, keys and what gets drawn when.
- `index.html`: the page and its styles.

## Enemies

The `enemies` branch holds tested rules for a fighting mode: crabs, squid and urchins that mark their attacks, and an ability for each face. It has no screen yet.
