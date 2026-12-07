# Twilight Town portfolio

A portfolio that opens in a small, explorable 3D town. Walk to a landmark to open portfolio content, enter the observatory to use its telescope, or visit the northern lookout to see the moon. The regular HTML portfolio is always available through **View portfolio**.

The town stays at twilight. The clock is decorative; there is no countdown, day cycle, quest, or reset.

The exterior has a permanent dusk sun, a peach-to-lavender/purple procedural sky, and lightweight distant ridges that conceal the northern ground edge. Walking north smoothly lowers the camera pitch to reveal the horizon; walking south reverses it without interrupting movement. The sun and warm shadow-casting light share a fixed direction. Cool fill retains readable paths, entrances, and material colors; the observatory keeps its original blue/purple lighting. The moon remains exclusive to the E-triggered lookout, which keeps its own horizon composition. No clock, texture downloads, bloom pass, or per-frame React state is involved.

Run `node scripts/review-dusk.mjs --production` after building to check north/south movement, stationary camera settling, lookout/interior transitions, saved-state restoration, and portrait touch layout. Before/after plaza and northern captures, renderer statistics, and the walkthrough report are in `preview/dusk-review/`. Dusk composition lives in `src/world/dusk.ts` and `DuskAtmosphere.tsx`; the existing follow camera and world lights consume it.

## Start the project

Use Node.js 22.20.0 or a compatible current Node 22 release.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The `/` route opens the town. Add `?view=portfolio` to open the HTML portfolio directly without loading the 3D world.

On a cold town visit, the lightweight Song of Time screen appears while the existing world canvas loads. Enter town becomes available after the scene and Link are parsed, textures uploaded, shaders compiled, and a covered frame rendered. Playing → ↑ ← → ↑ ← is optional. Completing it keeps all six prompts highlighted, shows “You played the Song of Time!”, and plays the local success recording once. Automatic entry waits for both playback and town readiness; if playback finishes first, the completed staff remains with “Preparing the town…”. An enabled Enter town button skips the presentation. Manual entry without the song never waits for music. Leaving cancels playback and pending entry. There is no progress percentage or minimum loading wait. Failed required models offer retry and a page reload, with portfolio navigation always available.

Success playback uses a separate HTML audio element started by the completing gesture, independent of the arrow-note synthesizer. Mute changes its volume without restarting it. The recording lasts 10.913 seconds; if playback fails, the visual success lasts that duration. A 14.913-second absolute watchdog also covers a stalled play promise or missing media events. Cleanup pauses playback, removes its source, aborts downloads, clears timers, and removes listeners. Reduced motion changes only the existing fade, not the music/presentation duration.

During this page session, App retains one world instance and a validated scene/position/facing snapshot. Portfolio navigation pauses its render loop and clears movement, joystick, walk blending, panels, and camera transitions. A warm return resumes the saved location without the loading screen. A refresh starts at the normal spawn. Ocarina mute persists during navigation; notes use a shared, gesture-started audio context and stop on departure or blur.

Run `node scripts/review-ocarina.mjs` for the loading, entry, navigation, recovery, and responsive browser checks. It starts a temporary development server and writes screenshots and its report to `preview/ocarina-review/`.

Run `node scripts/review-song-success.mjs` for success playback before/after readiness, actual audible and muted media playback, audio failure, repeated inputs, manual skip, portfolio departure, and reduced motion. Evidence is written to `preview/song-success-review/`. Unit tests also cover playback event deduplication, cancellation, rejected play promises, and the watchdog.

```sh
npm run build
npm run preview
```

`npm run build` creates the static site in `dist/`. The build includes the models and `public/resume.pdf`.

## Explore the town

| Action | Control |
| --- | --- |
| Move | WASD or arrow keys |
| Sprint at twice walking speed | Hold either Shift key while moving |
| Use a nearby landmark | E when its prompt appears |
| Close a project panel | Escape or its close button |
| Leave the moon lookout | Escape or **Return to town** |
| Switch to the HTML portfolio | **View portfolio** in the upper right |

Closing the town guide removes it without leaving a reopen button. It stays dismissed during navigation on the current page, and appears again after a browser reload. Project dialogs manage focus, and movement keys clear when a panel, scene transition, or lookout view takes control. Reduced-motion preferences shorten or remove camera, scene, star, and walking animation.

The player starts at the southern entrance. The observatory door, telescope eyepiece, and exit form a repeatable loop. The northern lookout is beyond the clock tower near the top edge of the exterior map; its faced moon is revealed only after pressing E there. During that view, the player and terrace remain visible while the other town scenery is hidden. Town movement is flat X/Z, so steps and raised details are decorative. The fountain basin and substantial props have collision footprints, with walkable routes around them.

Training Grounds sits on the grass immediately east of the cream/purple town hall, centered at `(10.55, -0.9)`, above the diagonal path. Its interaction centered on the weights at `(11.24, -0.54)` opens the personal panel through E or mobile Interact. The dummy and equipment rack have small footprint colliders; the irregular earth patch and pair of weights are decorative. The nearby round planter and flower beds were relocated north onto grass. `TrainingGrounds.tsx` supplies shared static geometry to the existing town export; `trainingGroundsLayout.ts` owns placement/interaction/collision coordinates, and `portfolio.personalPanels` holds the exact personal text. No combat, extra scene, new lighting, or animation is involved. Run `node scripts/review-training.mjs --export` to regenerate only `town.glb` through the existing `exportKit`, then build and run `node scripts/review-training.mjs` for production desktop/mobile interaction checks and screenshots in `preview/training-review/`.

The cream house with the purple roof/awning now has an **Enter house** door interaction. Its single cutaway room contains a cello/music corner, a PC desk, and an experience journal beneath organized wall frames. The journal opens the same reverse-chronological `portfolio.experience` roles, dates, and accomplishments as the HTML portfolio; music and games use the explicit editable coming-soon text in `portfolio.personalPanels`. The town guide explains the house contents. The center aisle and front doorway remain open, and furniture uses simple footprint collisions shared with session validation.

`House.tsx` is the static source, `houseLayout.ts` owns bounds/colliders/anchors/camera/spawns, and `public/models/house.glb` is the locally served production asset (about 171 KB, no image textures). `export:assets` includes the house; `node scripts/review-house.mjs --export` regenerates it alone through the same exporter and batching code. The room prepares in the background alongside the moon and observatory through `DestinationPreparation`, after essential town readiness and never as a prerequisite for town entry. Early door requests await the same preparation. It uses the existing renderer, environment, cancellable preparation UI, and idle-step GPU setup. One persistent hidden instance and an owned warm lighting rig are reused on repeat visits; inactive town water/foliage and the portfolio render loop remain paused. House entry faces Link inward, away from the exit prompt; returning places Link facing out at the same exterior door, beyond its activation radius. Portfolio navigation retains the current house scene, position, facing, and fixed elevated camera.

Build, then run `node scripts/review-house.mjs` for production desktop and mobile/reduced-motion checks: exact panel copy and experience parity, movement locks, keyboard/joystick navigation, repeated entry/exit, retained session state, one asset/canvas, stable resources, paused rendering, held-download cancellation, and failure/retry. Captures and results are in `preview/house-review/`. The music/games entries remain intentionally unfinished, the dusk windows are static geometry, and mobile verification uses browser emulation rather than physical-device GPU testing.

For exterior layout review in the development server, add `?layout-debug=1`. Cyan shows paving, red shows solid footprints, and the yellow ring shows Link's collision radius. The overlay is absent from the production build. Run `node --experimental-strip-types scripts/review-town-layout.mjs` to walk the exterior routes and fountain ring in both directions against the loaded town GLB.

## How the project developed

| Phase | What it added |
| --- | --- |
| 1. Foundation | The HTML portfolio, world-first entry, view switch, character movement, and keyboard interactions. |
| 2. Miniature style | Rounded cream stone, roof tiles, paving, flowers, soft lighting, and the fixed twilight palette. The archived [style sample](preview/style-sample.png) records this pass. |
| 3. Central square | The decorative clock tower, circular fountain, paved plaza, planters, and clear routes around the basin. |
| 4. Observatory exterior | A low blue faceted dome, triangular panels and ribs, a telescope silhouette, and a reachable entrance. |
| 5. Observatory interior | A star-panel dome, tiled walls, telescope and eyepiece, crystal display, and a lower camera with constrained follow. |
| 6. Assets and rendering | Code geometry exported as GLBs, compatible material batching, lighting and shadow work, and runtime asset checks. |
| 7. Access and recovery | Direct portfolio access, guide dismissal for the current page, accessible panels, reduced motion, and fallbacks for WebGL or model failures. |

Later passes added the E-triggered moon lookout, fuller trees and gardens, the refined town hall and player, a closer bounded exterior camera, and a production review. The exterior composition pass added a broken stone boundary behind the clock, planted side edges, and a flat southern entrance. The two houses removed earlier remain absent.

The scenery composition pass grouped the observatory's cool flower garden, the notice-board bench and lantern, broken planted plaza borders, a sheltered town-hall entrance, and small southern entrance plantings. Trees now use deterministic size, lean, and rotation variants with overlapping canopies and earth-toned bases. The fountain and main routes remain open.

The final presentation pass tightened the world controls for desktop, laptop, narrow, short, and increased-zoom viewports. The contextual E prompt is smaller and moves clear of the player on narrow and short screens. Fountain water and three small foliage shoots have restrained motion that stops under reduced-motion preferences; the twilight hour stays fixed.

## Where to make changes

| Change | Main files |
| --- | --- |
| Portfolio text, links, projects, experience, contact | `src/data/portfolio.ts` |
| Town layout and static landmarks | `src/world/Town.tsx`, `ClockTower.tsx`, `Fountain.tsx`, `ObservatoryExterior.tsx` |
| Trees, gardens, town hall | `src/world/TownScenery.tsx`, `TownBuilding.tsx` |
| Exterior boundary layout and entrance | `src/world/TownBoundary.tsx`, `townBoundaryLayout.ts`, `collision.ts` |
| Observatory room | `src/world/ObservatoryInterior.tsx`, `InteriorStarDome.tsx`, `InteriorTelescope.tsx` |
| Player appearance and walking motion | `src/world/Player.tsx`, `public/models/toon_link_animated.glb` |
| Collision and interaction locations | `src/world/collision.ts`, `interactions.ts` |
| Camera presets and scene behavior | `src/world/FollowCamera.tsx`, `interiorCamera.ts`, `WorldExperience.tsx` |
| Lighting and runtime-only water and moon | `src/world/WorldCanvas.tsx`, `FountainWater.tsx`, `SketchfabMoon.tsx` |

`public/resume.pdf` is served as provided. The resume download appears only when the file exists at build time. Check portfolio claims and external links before publishing.

The core palette is in `src/world/palette.ts`: sky `#29213F`, roofs `#665087`, terrain `#68765A`, windows `#EDBC70`, deep blue `#263750`, steel blue `#627D93`, and cream stone `#F3EBDD`.

## Edit, export, and check 3D assets

The source geometry is built in code. **The ordinary application loads exported GLBs**, so a source edit will not appear there until the assets are regenerated.

1. Run `npm run dev`. Use `/?asset-export=town` or `/?asset-export=observatory` to inspect source geometry. The ordinary `/` route loads `public/models/town.glb`; `/?preview=observatory` loads `public/models/observatory.glb` in development. Other development preview positions include `?preview=observatory-exterior` and `?preview=lookout`.
2. Run `npm run export:assets` after editing static geometry. The script starts its own local Vite server and headless Edge or Chrome, regenerates **both** GLBs, checks their named groups and shadow settings, and verifies that the normal app loads them. It does not require an existing browser debugging session. Set `TWILIGHT_BROWSER` to a browser executable if neither default Windows path applies.
3. Run `npm run build` to copy the exported files into `dist/models/`. Keep source changes and their regenerated GLBs together.
4. Run `npm run review:production` to exercise the built site, compare source and GLB views, capture screenshots, and write [the review data](preview/production-review.json). This also starts its own temporary browser and local servers. Build first; the review script does not build for you.

`BatchedStaticKit.tsx` batches compatible stationary meshes within named landmarks. It shares only equivalent opaque materials and keeps textured, transparent, or custom shader materials separate. The exporter records each mesh's shadow choices in glTF extras; `ModelAsset.tsx` restores them when loading the GLB. Groups such as `ClockTower`, `Fountain`, `NorthLookout`, `ObservatoryExterior`, `Telescope`, and `InteriorStarDome` remain named for later model replacement.

Fountain water, falling streams, and ripples are runtime geometry outside `town.glb`. The main basin surface stays at a fixed height above the opaque basin top to prevent color flicker; ripples and the upper water provide the subtle motion. Four two-second-apart frames in `preview/fountain-color-0s.png` through `preview/fountain-color-6s.png` record the stable basin color. The moon is also a separate runtime reveal and is absent from both static exports. The observatory star and nebula textures are generated in code and embedded in `observatory.glb`. Static town and interior materials are opaque; translucent water uses depth writing disabled. The supplied `public/models/majoras-moon.glb` is **not** regenerated by `export:assets`.

The runtime player visual loads `public/models/toon_link_animated.glb` separately from the static town and observatory exports. It is a Blender-edited copy of `toon_link.glb`, preserving its 17 skinned meshes, 87-joint skeleton, and 12 embedded images. The edited file has 9 materials because hand-held equipment uses a separate transparent material; the original has 8. The source had no clips; the edited GLB adds in-place `Idle` and `Walk` loops while leaving the bind pose intact. The model is scaled to 1.82 world units with its feet on the ground. Walk playback follows movement resolved after collisions, and reduced motion holds the idle pose. The ocarina screen covers the initial model load; movement begins after scene and character preparation. Initial character failures offer retry or portfolio navigation. The loaded source is reused across world visits; its geometry, materials, and textures remain shared. Each mount owns a skinned clone and animation mixer, and cleanup stops and uncaches the mixer and disposes only the clone's skeletons. Inspect either file with `node scripts/inspect-link-glb.mjs public/models/<file>.glb --summary` and run `node scripts/review-loading.mjs` for loading and failure checks.

The original GLB contains sword and shield geometry with its equipment material set to zero opacity. The edited GLB makes that material visible and offsets the existing pupil surface slightly in front of the coincident white eye mesh. Matching town and observatory screenshots before and after this appearance correction are in `preview/character-appearance-baseline/` and `preview/character-appearance-final/`.

The hand-held sword and shield meshes use the transparent material, while the sheathed sword and back shield retain the visible equipment material. Matching 1440 × 900 gameplay captures at town (0, 9.6) and observatory (0, 1.4) are in `preview/character-gear-baseline/` and `preview/character-gear-final/`.

## Checks and current captures

```sh
npm run lint
npm test
npm run build
npm run review:production
```

The unit tests cover movement, fountain and landmark reachability, observatory spawns, the interior camera, and dome topology. The production review checks world-first arrival and portfolio access; every town landmark panel and dialog focus; three observatory entry/exit loops and the telescope panel; lookout entry, Escape and button exit, input clearing, and camera return; reduced motion; and town, observatory, moon, and WebGL failure recovery. It also checks that the moon and water appear only in their intended scenes and that source and loaded GLBs retain the same mesh shadow settings.

Moon, observatory, and house preparation starts only after the essential town/Link readiness callback. `DestinationPreparation` belongs to the existing renderer and deduplicates background and interaction requests, with separate readiness and retry state for each destination. Persistent hidden instances share the GLTF URL cache; town navigation no longer remounts the town, water, or foliage. Reflection PMREM remains one resource per canvas. Lighting rigs preserve the authored values and own reusable shadow maps. The portfolio pauses the world render loop; bounded preparation can finish without creating a navigation intent.

Preparation uploads individual textures in idle steps, asynchronously compiles small batches with destination lighting/environment, and performs bounded draws with clearing disabled and a zero-area scissor. This warms the exact screen shader variants, geometry, skinning, and shadow setup without writing visible pixels. Renderer target, viewport, scissor, clearing, and XR state are restored in `finally`. Depth shaders need their own preparation: compiling only lit materials missed the first lookout shadow pass. Cloned warm materials isolate asynchronous compile polling from the simultaneously rendered town. Shared model geometry/textures are never disposed by preparation; temporary shader materials and owned shadow maps are released with the renderer.

An early E request retains the exterior and normal camera until preparation succeeds, locks movement, and offers Cancel/Escape. Failure offers retry/cancel in the same view. Portfolio navigation invalidates the pending intent; finishing preparation cannot force a cancelled destination. Destination assets do not gate manual town entry or Song of Time playback.

Run `node scripts/review-preparation.mjs` against a production build for fresh-browser performance evidence, and `node scripts/review-preparation-flows.mjs` for held downloads, deduplication, cancellation, failure/retry, mobile/reduced motion, saved position, and paused rendering. Opt-in `?diagnostics=1` records bounded timing events in `window.__twilightWork` and separate destination phases in `window.__twilightDestinationStatus`. Reports, CPU profiles, and before/after lookout/interior screenshots are in `preview/preparation-review/`. Local cold baseline: lookout first/repeat 1438/24 ms and observatory 653/284 ms. After preparation: approximately 16–43 ms lookout and 271–287 ms observatory, including its normal fade. The latest measured walking/preparation interval had no frame gaps over 50 ms. Essential town readiness was 2.74 s before and 2.66 s after; the covered initial world setup still has an approximately one-second CPU/driver submission in both runs. Network, asynchronous elapsed work, and renderer CPU/driver submission are reported separately; GPU execution is not isolated, and these headless Edge desktop results do not establish performance on every mobile GPU. GLB parsing is not separately isolated for the static Drei loader. Current exports have no Draco/Meshopt decompression and embed observatory star textures, so no runtime star-generation pass was found.

| View | Normal runtime capture |
| --- | --- |
| Central square | [Square](preview/review-square.png) |
| Observatory exterior | [Exterior](preview/review-observatory-exterior.png) |
| Observatory interior | [Interior](preview/review-observatory-interior.png) |
| Moon lookout | [Lookout](preview/review-lookout.png) |
| Same location after returning | [Returned to town](preview/review-lookout-return.png) |

For direct comparisons, see [town source](preview/review-town-source.png) and [loaded town GLB](preview/review-town-runtime.png), plus [interior source](preview/review-interior-source.png) and [loaded interior GLB](preview/review-interior-runtime.png). The [moving shadow capture](preview/review-shadow-motion.png) shows the plaza after a short walk. Earlier [plaza](preview/scenery-before-plaza.png) and [observatory approach](preview/scenery-before-observatory.png) captures can be compared with the [updated plaza](preview/scenery-after-plaza.png) and [updated approach](preview/scenery-after-observatory.png).

The exterior composition comparison is in `preview/camera-pass/`: `environment-baseline` and `environment-final` capture the square, observatory approach, eastern and southern edges, and northern lookout at 1440 x 900 and 390 x 844. Their JSON files record the player position and camera state for each view.

The later `relocation-baseline` and `relocation-final` captures record the entrance spawn, the wall behind the clock, and the lookout before and after moving it farther north at those same viewport sizes.

The `scenery-composition-baseline` and `scenery-composition-final` captures record this pass at the same player positions and 1440 × 900 and 390 × 844 viewports. Both use the normal GLB runtime; the JSON files contain the player and render states.

The `final-presentation-baseline` and `final-presentation-final` captures use those same positions and viewports. `preview/presentation/` also records control layouts at 1440 × 900, 1280 × 720, 390 × 844, 1024 × 560, 960 × 600, 720 × 450, and 320 × 560 effective CSS viewports. The last three represent increased browser zoom or constrained screens. Run `node scripts/review-presentation.mjs final` to check clipping, overlaps, keyboard focus, and button targets.

The `shadow-flicker-baseline` and `shadow-flicker-final` captures document the first attempted fix, which did not address the visible angular mark during movement. The `shadow-flicker-corrected` captures use the same player positions at 1440 × 900 and 390 × 844 in the normal GLB runtime. `preview/shadow-motion/` records a moving baseline and correction at 1440 × 900 from player position (0, 7.2). Disabling directional shadows left the angular mark visible; hiding the grass tint removed it. The offending tint patch beside the southern plaza path was removed from the source and regenerated GLB. The planted border and object shadows remain.

The `link-baseline` and `link-final` captures use matching player positions at 1440 × 900 and 390 × 844 in the normal GLB runtime. `preview/link/` records the player at town arrival, during walking, blocked at the town edge, inside the observatory, and with the character GLB blocked. The interior arrival uses player position (0, 1.4) at 1440 × 900.

`preview/blender-character-baseline/` and `preview/blender-character-final/` compare the original and Blender-edited player at town (0, 9.6) and observatory (0, 1.4), both at 1440 × 900. The final set also records stopping, turning, collision blocking, and model-load fallback.

### Latest measured performance

The November 26, 2026 Blender character review used a 1440 × 900 headless Edge 158 viewport with hardware accelerated D3D11 on an Intel Arc 140V GPU. Five-second samples began after the world and character GLBs loaded.

| Scene | FPS | Draw calls | Triangles |
| --- | ---: | ---: | ---: |
| Town entrance | 59.8 | 260 | 188,654 |
| Observatory interior | 60.2 | 100 | 28,646 |

The browser was capped near 60 FPS. These numbers describe this hardware, not a lower-end-device prediction. Making the hand-held equipment invisible left the draw-call and rendered-triangle counts unchanged from the immediately preceding report; FPS remained near the cap. Compared with the saved pre-Blender character report at the same viewport, the edited GLB run recorded 7 fewer draw calls and 3,328 fewer rendered triangles in both scenes. The original and edited GLBs contain the same 17 meshes and 10,721 source triangles; that earlier render-count difference is not yet explained. The town exceeds the earlier 150-draw-call starting target and should be measured on slower GPUs before further expansion.

| Runtime asset | Size |
| --- | ---: |
| `town.glb` | 5.00 MB |
| `observatory.glb` | 0.62 MB |
| `majoras-moon.glb` | 0.19 MB |
| `toon_link_animated.glb` | 2.42 MB |

The static GLBs contain no transparent materials. The southern plaza tint mark is absent in the moving captures. Other peripheral terrain tints were not exhaustively reviewed during movement. The older SwiftShader measurements in `scripts/measure-phase6.mjs` are historical software-renderer results, not evidence of hardware performance.

## Art, credit, and remaining approximations

The loading screen uses the official Nintendo Ocarina of Time illustration, sourced from [Zelda Dungeon's Majora's Mask item gallery](https://www.zeldadungeon.net/gallery/albums/MM/items/Ocarina_of_Time.png), downloaded December 6, 2026. The unchanged transparent PNG is served locally as [`public/images/ocarina-of-time.png`](public/images/ocarina-of-time.png) (92,212 bytes). Artwork © Nintendo; the gallery does not provide an open license. The staff, note prompts, typography, and controls are HTML/CSS. The short A4, D5, and F5 notes are an original Web Audio sine-wave approximation with an amplitude envelope; the individual note controls do not use samples.

The separate success recording is [`public/audio/song-of-time-success.ogg`](public/audio/song-of-time-success.ogg): “OoT 43 Ocarina - Song of Time” from [ENLS's Ocarina of Time music library](https://www.enls.eu/prelooped/album/?game=OoT), downloaded December 6, 2026 from [the original OGG](https://www.enls.eu/prelooped/downloads/OoT/OoT%2043%20Ocarina%20-%20Song%20of%20Time.ogg). The file is unchanged: 489,102 bytes, Vorbis, 44.1 kHz, 10.912653 seconds. It is the game's ocarina performance, not a generic success chime or a synthesis of the visitor's inputs. Music/composition © Nintendo (Koji Kondo); ENLS supplies the hosted recording, not an open license. It is fetched only after song completion and served locally; no remote player or audio dependency is used. No additional audio file needs to be supplied.

The town, observatory, scenery, and simple failure-only character and moon visuals are original code geometry in this repository. The supplied runtime moon, [`majoras-moon.glb`](public/models/majoras-moon.glb), is [“The Legend Of Zelda Majoras Mask 3D - Moon” by Warrior364](https://sketchfab.com/3d-models/the-legend-of-zelda-majoras-mask-3d-moon-062f9773cb5b43338a60780e1e61c4bc), shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The lookout UI also credits the author. Its color texture is 256 pixels wide.

The player asset [`toon_link.glb`](public/models/toon_link.glb) is [“Toon Link” by 雨宮レン](https://sketchfab.com/3d-models/toon-link-bff0f51fd53a45468a6bfdc230f40dad), shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original remains unmodified. The [edited GLB](public/models/toon_link_animated.glb) has a corrected export orientation and new idle and walk actions authored through Blender; the website blends these clips and positions the character separately.

Masonry, roof tiles, foliage, the fountain crest, the telescope mechanism, and the star panels use stylized geometry or generated textures. There is no refractive glass, bloom, or depth-of-field effect. The strongest future custom-model candidates are a higher-detail original faced moon, sculpted clock tower and fountain details, and a more intricate observatory telescope. Keep their interaction anchors, collision footprints, and named GLB groups when replacing them.

## Deployment preparation

The site is static. Publish the contents of `dist/` to a static host after running the checks above; no server rewrite rule is needed. For hosting below a path such as `/portfolio/`, build with `VITE_BASE_PATH=/portfolio/` so model, resume, favicon, and chunk URLs use that base. Confirm `dist/models/` and `dist/resume.pdf` are included, then test the published URL and its observatory loop. **No deployment has been made.**
