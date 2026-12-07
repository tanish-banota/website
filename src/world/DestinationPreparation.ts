import { BackSide, DoubleSide, FrontSide, DirectionalLight, Group, Mesh, MeshDepthMaterial, OrthographicCamera, Scene, Texture, Vector4 } from 'three';
import type { Material, Object3D, WebGLRenderer } from 'three';
import { interiorCameraPreset } from './interiorCamera.ts';
import { houseCamera } from './houseLayout.ts';
import { northLookout } from './collision.ts';
import { createWorldLighting } from './worldLighting.ts';
import type { LightingMode } from './worldLighting';
import { measureAsync, measureWork } from './preparationDiagnostics.ts';

export type PreparedDestination = 'moon' | 'observatory' | 'house';
export type PreparationPhase = 'idle' | 'loading' | 'preparing' | 'ready' | 'failed';
type Slot = { phase: PreparationPhase; attempt: number; promise?: Promise<void>; resolve?: () => void; reject?: (error: unknown) => void };
type Snapshot = Record<PreparedDestination, { phase: PreparationPhase; attempt: number }>;

// One owner per existing canvas. Source assets remain in useGLTF's URL cache;
// React owns persistent mutable instances. This owns jobs, rigs and warm shaders.
export class DestinationPreparation {
  private slots: Record<PreparedDestination, Slot> = { moon: { phase: 'idle', attempt: 0 }, observatory: { phase: 'idle', attempt: 0 }, house: { phase: 'idle', attempt: 0 } };
  private snapshot: Snapshot = { moon: { phase: 'idle', attempt: 0 }, observatory: { phase: 'idle', attempt: 0 }, house: { phase: 'idle', attempt: 0 } };
  private listeners = new Set<() => void>();
  private rigs = new Map<LightingMode, Group>();
  private warmMaterials = new Map<Material, Material>();
  private shadowMaterials = new Map<Material, MeshDepthMaterial>();
  private queue = Promise.resolve();
  private disposed = false;
  private backgroundStarted = false;
  private leases = 0;
  private releaseTimer?: ReturnType<typeof setTimeout>;
  private gl: WebGLRenderer;
  private world: Scene;
  constructor(gl: WebGLRenderer, world: Scene) { this.gl = gl; this.world = world; }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(destination: PreparedDestination) {
    const slot = this.slots[destination];
    this.snapshot = { ...this.snapshot, [destination]: { phase: slot.phase, attempt: slot.attempt } };
    for (const listener of this.listeners) listener();
    if (new URLSearchParams(window.location.search).has('diagnostics')) {
      (window as Window & { __twilightDestinationStatus?: Record<PreparedDestination, PreparationPhase> }).__twilightDestinationStatus = { moon: this.slots.moon.phase, observatory: this.slots.observatory.phase, house: this.slots.house.phase };
    }
  }
  lighting(mode: LightingMode) {
    let rig = this.rigs.get(mode);
    if (!rig) { rig = createWorldLighting(mode); this.rigs.set(mode, rig); }
    return rig;
  }
  request(destination: PreparedDestination): Promise<void> {
    const slot = this.slots[destination];
    if (this.disposed) return Promise.reject(new Error('Renderer is no longer available'));
    if (slot.phase !== 'failed' && slot.promise) return slot.promise;
    slot.attempt++; slot.phase = 'loading';
    slot.promise = new Promise<void>((resolve, reject) => { slot.resolve = resolve; slot.reject = reject; });
    // Background failures are observed even when nobody is currently waiting.
    void slot.promise.catch(() => {});
    this.publish(destination);
    return slot.promise;
  }
  loaded(destination: PreparedDestination, root: Group) {
    const slot = this.slots[destination];
    if (slot.phase !== 'loading' || this.disposed) return;
    slot.phase = 'preparing'; this.publish(destination);
    this.queue = this.queue.then(async () => {
      try {
        await this.prepare(destination, root);
        if (this.disposed) return;
        slot.phase = 'ready'; this.publish(destination); slot.resolve?.();
      } catch (error) { this.fail(destination, error); }
    });
  }
  fail(destination: PreparedDestination, error: unknown) {
    const slot = this.slots[destination];
    if (this.disposed || slot.phase === 'ready') return;
    slot.phase = 'failed'; this.publish(destination); slot.reject?.(error);
  }
  startBackground() {
    if (this.backgroundStarted || this.disposed) return;
    this.backgroundStarted = true;
    void (async () => {
      await this.yield(); void this.request('moon').catch(() => {});
      await this.yield(); void this.request('observatory').catch(() => {});
      await this.yield(); void this.request('house').catch(() => {});
    })().catch(() => {});
  }
  retain() {
    this.leases++; clearTimeout(this.releaseTimer);
    return () => { if (--this.leases === 0) this.releaseTimer = setTimeout(() => this.dispose(), 0); };
  }
  private async yield() {
    await new Promise<void>((resolve) => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 250 });
      else setTimeout(resolve, 16);
    });
    if (this.disposed) throw new Error('Preparation cancelled with renderer');
  }
  private offscreen(stage: Scene, camera: OrthographicCamera, label: string) {
    const gl = this.gl;
    const previous = gl.getRenderTarget();
    const cubeFace = gl.getActiveCubeFace(); const mipLevel = gl.getActiveMipmapLevel();
    const viewport = gl.getViewport(new Vector4()); const scissor = gl.getScissor(new Vector4());
    const scissorTest = gl.getScissorTest(); const autoClear = gl.autoClear; const xr = gl.xr.enabled;
    try {
      // Use the visible framebuffer's exact color/tone-mapping shader variant,
      // but allow no pixels to be written. Shadows retain their owned targets.
      gl.xr.enabled = false; gl.autoClear = false;
      gl.setRenderTarget(null); gl.setScissor(0, 0, 0, 0); gl.setScissorTest(true);
      measureWork(`warm.${label}.submit`, () => gl.render(stage, camera));
    } finally {
      gl.setRenderTarget(previous, cubeFace, mipLevel); gl.setViewport(viewport); gl.setScissor(scissor); gl.setScissorTest(scissorTest); gl.autoClear = autoClear; gl.xr.enabled = xr;
    }
  }
  private compileCopy(mesh: Mesh) {
    const copy = mesh.clone(false);
    const warmMaterial = (source: Material) => {
      let material = this.warmMaterials.get(source);
      if (!material) { material = source.clone(); this.warmMaterials.set(source, material); }
      return material;
    };
    copy.material = Array.isArray(mesh.material) ? mesh.material.map(warmMaterial) : warmMaterial(mesh.material);
    copy.visible = true; copy.frustumCulled = false;
    return copy;
  }
  private async compileBatch(batch: Group, camera: OrthographicCamera, stage: Scene, label: string) {
    await measureAsync(`warm.${label}.compile`, () => this.gl.compileAsync(batch, camera, stage));
  }
  private async prepare(destination: PreparedDestination, root: Group) {
    await this.yield();
    const mode = destination === 'moon' ? 'lookout' : destination;
    const stage = new Scene(); stage.name = `Preparation-${destination}`;
    stage.environment = this.world.environment; stage.environmentIntensity = mode === 'observatory' ? 0.35 : mode === 'house' ? 0.3 : 0.22;
    const rig = this.lighting(mode);
    const parent = root.parent;
    const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
    if (destination === 'moon') {
      camera.position.set(northLookout.x, 5.1, northLookout.z + 4.1);
      camera.lookAt(northLookout.x, 10.5, northLookout.z - 20.2);
    } else if (destination === 'house') {
      camera.position.set(0, houseCamera.height, houseCamera.depth);
      camera.lookAt(0, houseCamera.targetHeight, houseCamera.targetZ);
    } else {
      camera.position.set(0, interiorCameraPreset.height, interiorCameraPreset.depth);
      camera.lookAt(0, interiorCameraPreset.targetHeight, interiorCameraPreset.targetZ);
    }
    const meshes: Mesh[] = [];
    const original = new Map<Mesh, { visible: boolean; culled: boolean }>();
    const existingWarm = new Set(this.warmMaterials.keys());
    const existingShadow = new Set(this.shadowMaterials.keys());
    let complete = false;
    let terrace: Object3D | undefined;
    try {
      stage.add(root, rig);
      if (destination === 'moon') {
        terrace = this.world.getObjectByName('NorthLookout')?.clone(true);
        if (terrace) stage.add(terrace);
      }
      stage.updateMatrixWorld(true);
      const textures = new Set<Texture>();
      stage.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        meshes.push(object); original.set(object, { visible: object.visible, culled: object.frustumCulled });
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
      });
      for (const texture of textures) {
        await this.yield(); measureWork(`warm.${destination}.texture`, () => this.gl.initTexture(texture));
      }
      // Compile small batches asynchronously, then draw those same real meshes
      // with a zero-area scissor. No pixels, duplicate canvas, or render loop.
      for (const mesh of meshes) mesh.visible = false;
      for (let index = 0; index < meshes.length; index += 4) {
        await this.yield();
        const batch = new Group();
        const selected = meshes.slice(index, index + 4);
        for (const mesh of selected) batch.add(this.compileCopy(mesh));
        await this.compileBatch(batch, camera, stage, destination);
        await this.yield();
        for (const mesh of selected) { mesh.visible = original.get(mesh)?.visible ?? true; mesh.frustumCulled = false; }
        this.offscreen(stage, camera, destination);
        for (const mesh of selected) mesh.visible = false;
        batch.clear();
      }
      // Private compile materials keep compileAsync's currentProgram stable
      // while the live town renders. They retain the same GPU program keys as
      // the real materials. A bounded hidden draw also warms skinning bindings.
      const player = this.world.getObjectByName('Player');
      const playerMeshes: Mesh[] = [];
      player?.traverse((object) => { if (object instanceof Mesh) playerMeshes.push(object); });
      for (let index = 0; index < playerMeshes.length; index += 4) {
        await this.yield();
        const batch = new Group();
        for (const mesh of playerMeshes.slice(index, index + 4)) batch.add(this.compileCopy(mesh));
        await this.compileBatch(batch, camera, stage, `${destination}.player`);
        await this.yield();
        stage.add(batch);
        this.offscreen(stage, camera, `${destination}.player`);
        stage.remove(batch);
        batch.clear();
      }
      // Shadow rendering substitutes depth materials internally. Compile the
      // textured/skinned variants as well; compiling lit materials misses these.
      for (const mesh of [...meshes, ...playerMeshes].filter((mesh) => mesh.castShadow)) {
        const batch = new Group();
        const copy = this.compileCopy(mesh);
        const shadowMaterial = (source: Material) => {
          let depth = this.shadowMaterials.get(source);
          if (!depth) {
            depth = new MeshDepthMaterial();
            for (const key of ['map', 'alphaMap', 'alphaTest', 'displacementMap', 'displacementScale', 'displacementBias', 'clipShadows', 'clippingPlanes', 'clipIntersection'] as const) {
              if (key in source) Reflect.set(depth, key, Reflect.get(source, key));
            }
            depth.side = source.shadowSide ?? (source.side === DoubleSide ? DoubleSide : source.side === FrontSide ? BackSide : FrontSide);
            this.shadowMaterials.set(source, depth);
          }
          return depth;
        };
        copy.material = Array.isArray(mesh.material) ? mesh.material.map(shadowMaterial) : shadowMaterial(mesh.material);
        batch.add(copy);
        await this.yield();
        await this.compileBatch(batch, camera, stage, `${destination}.shadow`);
        await this.yield();
        stage.add(batch);
        this.offscreen(stage, camera, `${destination}.shadow`);
        stage.remove(batch);
        batch.clear();
      }
      complete = true;
    } finally {
      if (!complete) {
        for (const [source, material] of this.warmMaterials) if (!existingWarm.has(source)) { material.dispose(); this.warmMaterials.delete(source); }
        for (const [source, material] of this.shadowMaterials) if (!existingShadow.has(source)) { material.dispose(); this.shadowMaterials.delete(source); }
      }
      for (const [mesh, saved] of original) { mesh.visible = saved.visible; mesh.frustumCulled = saved.culled; }
      stage.remove(root, rig); if (terrace) stage.remove(terrace);
      if (!this.disposed && parent) parent.add(root);
      stage.environment = null;
    }
  }
  private dispose() {
    this.disposed = true;
    for (const material of this.warmMaterials.values()) material.dispose();
    this.warmMaterials.clear();
    for (const material of this.shadowMaterials.values()) material.dispose();
    this.shadowMaterials.clear();
    for (const rig of this.rigs.values()) rig.traverse((object) => { if (object instanceof DirectionalLight) object.shadow.dispose(); });
    for (const slot of Object.values(this.slots)) slot.reject?.(new Error('Renderer closed'));
    this.listeners.clear();
  }
}
