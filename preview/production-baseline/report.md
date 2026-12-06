# Production baseline — December 2, 2026

This is a measurement-only baseline for the current production build. Run `npm run build`, then `node scripts/review-loading.mjs --baseline` to regenerate `baseline.json` and the fixed-position screenshots in this directory. No runtime or asset optimization was made for this audit.

## Environment and method

- Production Vite preview, headless Microsoft Edge 158 on Windows, 1440 × 900 CSS pixels, device pixel ratio 1.
- WebGL renderer: ANGLE on Intel Arc 140V (8 GB), Direct3D 11. This is hardware rendering, not SwiftShader or another software renderer.
- Samples start after Link and the scene model finish loading. Each idle town sample lasts 4 seconds; transition samples last 2.5 seconds. Frame times come from consecutive `requestAnimationFrame` timestamps. Draw calls and triangles come from the application's `renderer.info` diagnostic snapshot.
- Three cold town idle samples, one walking and one stopped sample, four observatory round trips, four lookout round trips, and three portfolio round trips produced 24 timed samples. Landmark screenshots and transition samples use fixed player positions with 2 seconds for the camera to settle after teleporting. The extra stopped screenshot follows the timed walk.
- The browser is capped near 60 FPS. These samples cannot establish spare GPU capacity or predict slower-device performance. Renderer memory counters show allocations known to Three.js; they do not prove a leak or quantify all GPU memory.

## Shipped sizes and requests

| Asset | Bytes | First requested |
| --- | ---: | --- |
| `town.glb` | 4,998,752 | Cold town arrival |
| `toon_link_animated.glb` | 2,415,508 | Cold town arrival |
| `observatory.glb` | 630,540 | First observatory entry |
| `majoras-moon.glb` | 191,756 | First E-triggered lookout entry |

The initial production request group contains the entry JS (231,775 bytes), world chunk (1,008,898 bytes), GLTF helper chunk (71,264 bytes), model wrapper (836 bytes), CSS, town GLB, and Link GLB. The moon wrapper JS (1,088 bytes) arrives on first lookout entry. The source-only `Town` (38,375 bytes) and `Observatory` (9,875 bytes) chunks were not requested in normal production play. No model or JS chunk was requested again on later scene or portfolio transitions in this page session. The browser did request the favicon during portfolio switches.

The town GLB declares 141 meshes and 86 materials; the observatory declares 56 meshes and 43 materials. None of the four runtime GLBs declares a geometry-compression extension. The HTML `?view=portfolio` route was not separately cold-loaded in this audit; the prior production review covers its isolation.

## Post-load rendering

| State | FPS across repeats | Mean frame time | P95 frame time | Draw calls | Rendered triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town idle, 3 samples | 59.9–60.0 | 16.67 ms | 16.8–17.0 ms | 260 | 188,654 |
| Town walking | 60.0 | 16.67 ms | 17.0 ms | 268.9 mean | 190,099 mean |
| Town stopped at new position | 59.9 | 16.67 ms | 16.9 ms | 272 | 191,042 |
| Observatory, 4 entries | 59.7–60.0 | 16.66–16.67 ms | 16.9–17.0 ms | 100 | 28,646 |
| Lookout, 4 entries | 59.8–60.0 | 16.66–16.67 ms | 16.9–17.1 ms | 34 | 19,232 |
| Town after observatory, 4 returns | 59.7–59.9 | 16.66–16.67 ms | 16.8–17.0 ms | 260 | 188,654 |
| Town after lookout, 4 returns | 59.8–59.9 | 16.67 ms | about 17.0 ms | about 256 | about 189,598 |
| World after portfolio, 3 returns | 59.9 | 16.67 ms | 16.9–17.0 ms | 260 | 188,654 |

The stopped sample is at a different position from the town idle samples, so its extra calls and triangles should not be interpreted as lingering walking work.

## Resource lifecycle and loading paths

| Stable state | Geometries | Textures |
| --- | ---: | ---: |
| Cold loaded town | 163 | 33 |
| Observatory entries 1–4 | 212 each | 37 each |
| Town after observatory returns 1–4 | 224 each | 37 each |
| Lookout entries 1–4 | 214 each | 38 each |
| Town after lookout returns 1–4 | 224 each | 38 each |
| World after portfolio returns 1–3 | 163 each | 33 each |

The first observatory entry raises the renderer's retained resource count; subsequent cycles are flat. The moon adds one texture on first reveal; subsequent lookout cycles are flat. The renderer is recreated on world/portfolio switching, and all three fresh town views settle at the same counts. JavaScript heap snapshots fluctuate with garbage collection and are included in `baseline.json` only as context.

Code inspection confirms `useGLTF` URL caching for town, observatory, and moon. Link uses one in-page `GLTFLoader` promise and makes a skinned clone with its own animation mixer per world mount. The two-mesh character visual exists only after Link failure. The real moon is lazy and appears only in the lookout; the failure path uses a simple low-segment sphere. The older detailed `LookoutMoon.tsx` procedural mesh is not imported into the current runtime. The reflection PMREM is created once per canvas and disposed on unmount, while only its intensity changes between scenes. Fountain water and three foliage shoots are mounted only for a ready town outside the lookout. Both effects do per-frame work, including a reduced-motion media query, but this audit did not isolate their CPU cost.

## Ranked confirmed issues for a later optimization phase

1. **Cold arrival weight:** town plus Link total 7.41 MB of GLB payload, alongside a 1.01 MB world JS chunk. This is the largest measured loading cost. It has not yet been measured on a constrained connection.
2. **Town render submission:** 260 draw calls and 188,654 rendered triangles at the entrance, versus 100 and 28,646 inside. The measured machine stays at the frame cap, so the impact on slower GPUs remains unknown.
3. **Uncompressed model geometry:** none of the runtime GLBs declares mesh compression. The town's 141 meshes and 86 materials make asset packaging and compatible batching candidates for measurement, without changing visual detail.
4. **Per-frame effect work:** fountain and foliage each query reduced-motion preference in their frame callback. The work is confirmed in code; its time cost needs an isolated profile before prioritizing a change.

No continuing renderer-resource growth was confirmed in the repeated transitions. No visual-detail, shadow, texture, or lighting reduction is justified by this baseline.
