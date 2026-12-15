# MoonSurf: Ride the Moon

A web-only 3D endless runner set in space. Surf three glowing light lanes, dodge Baron Dip's traps, collect Moon Coins, fly through a glowing space tunnel, and warp through black holes into new galaxies.

**Fan-made for MoonPay's prompt competition. This is not an official MoonPay product and is not affiliated with or endorsed by MoonPay. Nothing in the game is financial advice.**

## Play

Open `index.html` in a browser (double-click works). It is one self-contained file. The only thing it loads from the web is Three.js r128 from cdnjs (pinned with an integrity hash).

- **Phone:** swipe left/right to change lanes, up to jump, down to slide.
- **Keyboard:** arrows or A/D to change lanes, Up/W/Space to jump, Down/S to slide, P or Esc to pause.

## What happens in a run

| Score | What you get |
| --- | --- |
| every 1,000 | a new orbit (new planet palette, a short graphic banner) |
| 3,000 (and every 10,000 after, e.g. 13,000) | the **space tunnel**: about 1,300 points of glowing purple rings, then a flash and the next orbit |
| 10,000 | the **black-hole warp** into a new galaxy |

The tunnel is a loop of recycled ring segments, so it never ends and never shows a seam. It adds two tunnel-only traps: spinning light bars (slide under) and pulse barriers (jump).

**Obstacles:** low asteroid = jump, laser gate or beam = slide, sell wall = switch lane, black hole = stay out of its lane. Hit boxes match the visible models, and every obstacle glows on its lane and flashes on the horizon before it arrives. The pattern generator always leaves at least one safe route.

**Sound:** sine and triangle waves only, soft and short. One calm pad with a very light arpeggio at about 90 BPM. Master volume defaults to 40%. Sound and music toggles are in Settings.

**While running** the screen shows only score, coins (with the combo multiplier), speed, lives, power-up icons and the pause button. There are no popups, toasts or commentary text. The zone banner is a short graphic only.

## Project layout

```
index.html        the built, deployable game (generated, commit it)
src/head.html     page shell + CSS (contains a {{SCRIPT}} placeholder)
src/NN-*.js       game code, concatenated in filename order
  00-core         utilities, settings, zones, board/trail data
  05-models.js    packed 3D models (generated, see below)
  06-logo.js      the MoonPay mark as a base64 image (generated, see "The MoonPay logo")
  10-audio        soft WebAudio synth: pad, arpeggio, sound effects (sine/triangle only)
  20-gfx          renderer, sky, depth layers, rails, particles, planets, logo mark, post-processing
  30-actors       Moonlings, Bearlings, Baron Dip, banners, procedural fallback rider
  35-surfer       rigged human + surf board, skinning and leg IK
  40-world        coins, obstacles, hit boxes, pattern generator, launchpad
  45-tube         the space tunnel stage (recycled rings, floor, light dashes)
  50-game         game loop, input, camera, zones, tunnel and black-hole warp
  60-ui           menus, HUD, settings, credits
  99-boot         loading and start-up
tools/build.js          node tools/build.js   -> writes index.html
tools/prep-models.js    regenerates src/05-models.js from the two source models
tools/prep-logo.py      regenerates src/06-logo.js from a logo image (optional, needs Pillow)
tools/test/             dev-only playtest bot and harness (see Testing)
```

## Build

Requires Node.js only (no npm packages).

```
node tools/build.js
```

## The MoonPay logo

The mark (a big white circle lower left and a small one upper right, on MoonPay purple `#7715F6`) comes from the logo image supplied for this fan project. It is embedded as a base64 PNG in `src/06-logo.js` and shows on the title, loading screen, HUD, pause and game-over cards, the Moon Coin face, the starting-line gate, the banners and the giant logo planet. The MoonPay name and logo belong to MoonPay; they are used here only because this is a fan game made for their prompt competition.

The supplied PNG is small (the mark is about 25 px wide), so `tools/prep-logo.py` measures the two circles from its pixels and renders them crisply at high resolution on a rounded tile in the file's own purple. To use a different or higher-resolution logo (an SVG exported to a large PNG is ideal):

```
pip install pillow
python tools/prep-logo.py path/to/logo.png src/06-logo.js
node tools/build.js
```

The tool expects the mark at the left of the image (a wordmark to its right is ignored). If the mark is not made of circles it falls back to a smooth, sharpened upscale. You can also paste any PNG data URL straight into `src/06-logo.js` (`const MP_B64='data:image/png;base64,...'`).

## Testing

`tools/test/` holds a bot that plays the game and a harness that steps the simulation by hand, so it also works in a hidden or background tab. Serve the folder (for example `python -m http.server`), open `index.html`, then in the browser console:

```js
(0,eval)(await fetch('/tools/test/harness.js').then(r=>r.text()))
__fresh(true); await __bot();      // new run (no rendering), attach the bot
__step(60*60)                      // advance 60 seconds of game time
MoonSurf.G.coinScore=2980          // jump the score to just before the tunnel
await __toTube()                   // start a run and fly into the tunnel
```

The harness turns off the game's own animation loop, so after loading it nothing advances unless you call `__step`. Reload the page to go back to normal play.

## Regenerating the 3D model data (optional)

`src/05-models.js` is already included. To rebuild it, download the two glTF models from Sketchfab (links below) and run:

```
node tools/prep-models.js <path-to-human-folder> <path-to-surf-board-folder> src/05-models.js
```

The script reorients both models, simplifies the board (its fins alone were about 65,000 vertices each) and packs them compactly. The raw model files are not part of this repository.

## Deploying

It is a static site. On Netlify, drag the folder (or just `index.html`) onto the drop page, or connect the repository with no build command and the publish directory left at the root.

## Credits

Baron Dip, the Bearlings and the Moonlings are original characters. The world, effects and music are generated in code. The Moon Surfer is built from two community 3D models, modified for this game (skeleton and skinning added, recolored, board simplified):

This work is based on "Human" (https://sketchfab.com/3d-models/human-03a70758739544b3aa705c13af3872b1) by aaron.kalvin (https://sketchfab.com/aaron.kalvin) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

This work is based on "Simple Surf Board" (https://sketchfab.com/3d-models/simple-surf-board-96cfd8998bdc44a2817e73e287d0133e) by Fernando (https://sketchfab.com/AlcGames) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

Rendering uses [Three.js](https://threejs.org/) (MIT).

## License

No license has been chosen for the game code yet. The two 3D models keep their CC-BY-4.0 licenses and must stay credited.
