# The homepage's hydra

A Three.js scene without any downloaded art. `index.ts` exports `mountHydraScene(container, state, framing,
onLost?)`, which loads the rest on demand; the page needs nothing else from here.

- `scene.ts` sets up the renderer, lights and moods, and runs the frames: only while the canvas is on screen,
  at most about 72 a second, and at a lower quality (`qualities`) when frames keep coming late.
- `layout.ts` aims the camera so that the hydra fits the page's rectangles, and says where each head goes in
  them.
- `beast.ts` builds and moves the heads, necks and body. A neck is a Bezier curve that `neckCurve.ts` samples
  to positions and rotations (`uFrames`), which the vertex shaders bend the necks, spines, wires and scarves
  along.
- `materials.ts` puts GLSL into Three's standard material (`ShaderParts`); `skins.ts` has the scales, flesh,
  teeth, scars and snow; `parts.ts` horns, eyes, tongues and drool; `decorations.ts` hats, light bulbs and
  scarves.
- `bakeTextures.ts` draws the tiling textures (scales, rock, noise) on the GPU at the start, so they aren't
  downloaded.
- `particles.ts` has snow, ash, embers, mist and fire; `ground.ts` and `sky.ts` the surroundings; `post.ts`
  the glare, film tones, grain, and the fading into the page's background.

## The sculptures

`meshes/head.bin` and `meshes/body.bin` come from `scripts/`: `headSculpture.mjs` and `bodySculpture.mjs`
describe shapes as signed distance fields, `mesher.mjs` turns them into meshes, `scales.mjs` covers those with
scales, and `sculpt.mjs` simplifies, bakes and compresses the result. After changing a sculpture or
`anatomy.ts`, run this (about 10 seconds; Node 22.18 or later):

    node --no-warnings manual/src/hydra3d/scripts/sculpt.mjs          # or with: head, body

## Looking at it

    npx vite manual/src/hydra3d/dev -c manual/src/hydra3d/dev/vite.config.ts

serves `dev/harness.ts` at http://localhost:5391, whose URL parameters set everything, e.g.
`?heads=9&mood=Hungry&fire=1&season=regular&dark=0&progress=1&time=3`; without `time` it moves, and the wheel
changes the progress. `node manual/src/hydra3d/dev/shoot.mjs <folder> <name>:<width>x<height>:<parameters>
...` takes screenshots.
