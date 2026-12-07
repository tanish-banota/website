import type { WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

type WorkEvent = { name: string; at: number; duration: number; phase: string };
declare global {
  interface Window {
    __twilightWork?: WorkEvent[];
    __twilightMeasurementPhase?: string;
  }
}
const enabled = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('diagnostics');
function record(name: string, at: number) {
  window.__twilightWork ??= [];
  const events = window.__twilightWork;
  if (events.length < 12000) events.push({ name, at, duration: performance.now() - at, phase: window.__twilightMeasurementPhase ?? 'boot' });
}
export function measureWork<T>(name: string, work: () => T): T {
  if (!enabled()) return work();
  const at = performance.now();
  try { return work(); } finally { record(name, at); }
}
export async function measureAsync<T>(name: string, work: () => Promise<T>): Promise<T> {
  if (!enabled()) return work();
  const at = performance.now();
  try { return await work(); } finally { record(name, at); }
}

// Opt-in instrumentation only. Render timings measure CPU/driver submission,
// not GPU execution or completion. All patches are restored with the canvas.
export function installPreparationDiagnostics(gl: WebGLRenderer) {
  if (!enabled()) return () => {};
  const render = gl.render;
  gl.render = function(...args) {
    const count = gl.info.programs?.length ?? 0;
    return measureWork('renderer.submit', () => {
      const result = render.apply(this, args);
      const next = gl.info.programs?.length ?? 0;
      if (next > count) {
        record(`renderer.newPrograms.${next - count}`, performance.now());
      }
      return result;
    });
  };
  const parse = GLTFLoader.prototype.parse;
  GLTFLoader.prototype.parse = function(data, path, onLoad, onError) {
    const at = performance.now();
    const label = `gltf.parse.${typeof data === 'string' ? data.length : data.byteLength}`;
    return measureWork(`${label}.call`, () => parse.call(this, data, path,
      (gltf) => { record(`${label}.elapsed`, at); onLoad(gltf); }, onError));
  };
  const bitmap = window.createImageBitmap;
  if (bitmap) window.createImageBitmap = ((...args: unknown[]) => measureAsync('image.decode.elapsed', () => Reflect.apply(bitmap, window, args))) as typeof bitmap;
  return () => { gl.render = render; GLTFLoader.prototype.parse = parse; if (bitmap) window.createImageBitmap = bitmap; };
}
