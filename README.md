# Tumble

A pixel art tactics puzzle game. You are a 1x1x2 block rolling around a tight little room, and whichever face lands underneath is the one that acts. Cuboid meets Into the Breach.

This is the first prototype. It has no enemies yet: it exists to find out whether the rolling feels good and whether the previews make it easy to plan ahead.

## Play

- Swipe, use the arrow keys or WASD, or tap an outline to roll.
- Each outline shows where a roll would land and which face would be underneath.
- Land the matching face on every coloured mark. A lying block covers two tiles, and either one counts.
- You can't roll over the edge or onto a hole.
- Undo with the button or `Z`, and restart with `R`. "Best" is the fewest rolls possible.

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

- `logic.js`: the rules, as plain functions on plain data, with the room maker and solver. Balance numbers are in `RULES`.
- `logic.test.js`: tests for the rules.
- `art.js`: the camera, the pixel drawing and the six faces.
- `game.js`: drawing the room, touch, keys and screens.
- `index.html`: the page and its styles.

## Where it could go

1. Does rolling feel good on a phone? Settle this first.
2. Give each face an ability that fires when it lands, in place of matching marks.
3. Enemies that show their next move, so every turn is about arriving the right way up.
4. Runs of rooms, upgrading a face between fights.

The main risk is mental load: working out the face after four rolls is hard. The landing outlines are the first answer to that.
