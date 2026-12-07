import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { MutableRefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { OrthographicCamera, useGLTF } from '@react-three/drei';
import { Mesh, PMREMGenerator, Texture } from 'three';
import type { Group, Object3D } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lookoutMoonZ, northLookout } from './collision';
import type { Point } from './collision';
import { FollowCamera } from './FollowCamera';
import { interiorCameraPreset } from './interiorCamera';
import { InteractionTracker } from './InteractionTracker';
import type { Anchor, SceneId } from './interactions';
import { AssetBoundary } from './AssetBoundary';
import { ObservatoryFallback } from './ObservatoryFallback';
import { Player } from './Player';
import { TownFallback } from './TownFallback';
import { FountainWater } from './FountainWater';
import { AmbientFoliage } from './AmbientFoliage';
import { LookoutHorizon } from './LookoutHorizon';
import { townCameraZoom } from './townCamera';
import { TownLayoutOverlay } from './TownLayoutOverlay';
import type { WorldSession } from './worldSession';
import { DuskAtmosphere } from './DuskAtmosphere';
import { installPreparationDiagnostics, measureAsync, measureWork } from './preparationDiagnostics';
import { DestinationPreparation } from './DestinationPreparation';
import type { PreparedDestination } from './DestinationPreparation';
import { houseCamera } from './houseLayout';

// Prepare the actual world, including the attached skinned player and runtime
// water. One covered render also uploads geometry and builds shadow maps.
function PrepareWorld({ ready, onReady, onError }: { ready: boolean; onReady: () => void; onError: () => void }) {
  const { gl, scene, camera } = useThree();
  const bootPrepared = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (bootPrepared.current) { onReady(); return; }
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      void (async () => {
        measureWork('renderer.textures', () => scene.traverse((object) => {
          if (!(object instanceof Mesh)) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) for (const value of Object.values(material)) {
            if (value instanceof Texture) gl.initTexture(value);
          }
        }));
        await measureAsync('renderer.compile.elapsed', () => gl.compileAsync(scene, camera));
        if (cancelled) return;
        gl.render(scene, camera);
        bootPrepared.current = true;
        onReady();
      })().catch(() => { if (!cancelled) onError(); });
    });
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [ready, gl, scene, camera, onReady, onError]);
  return null;
}

const TownSource = lazy(() => import('./Town').then((module) => ({ default: module.Town })));
const ObservatorySource = lazy(() => import('./Observatory').then((module) => ({ default: module.Observatory })));
const HouseSource = lazy(() => import('./House').then((module) => ({ default: module.House })));
const ModelAsset = lazy(() => import('./ModelAsset').then((module) => ({ default: module.ModelAsset })));
const SketchfabMoon = lazy(() => import('./SketchfabMoon').then((module) => ({ default: module.SketchfabMoon })));

type WorldMetrics = { scene: SceneId; seconds: number; frames: number; fps: number; drawCalls: number; triangles: number; capturedAt: string };

function ReadyScene({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  useEffect(() => { onReady(); }, [onReady]);
  return children;
}

function ReflectionEnvironment({ sceneId }: { sceneId: SceneId }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const reflectionTarget = measureWork('environment.pmrem', () => generator.fromScene(room));
    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    scene.environment = reflectionTarget.texture;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = previousIntensity;
      reflectionTarget.dispose();
    };
  }, [gl, scene]);
  useEffect(() => { scene.environmentIntensity = sceneId === 'town' ? 0.22 : sceneId === 'house' ? 0.3 : 0.35; }, [scene, sceneId]);
  return null;
}

function PerformanceProbe({ scene }: { scene: SceneId }) {
  const { gl, scene: threeScene, camera } = useThree();
  useEffect(() => installPreparationDiagnostics(gl), [gl]);
  const sample = useRef({ started: 0, frames: 0, calls: 0, triangles: 0, scene });
  useFrame(() => {
    (window as Window & { __twilightRenderInfo?: { scene: SceneId; calls: number; triangles: number; geometries: number; textures: number; moon: boolean; water: boolean; camera: number[] } }).__twilightRenderInfo = {
      scene,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      moon: visibleInTree(threeScene.getObjectByName('LookoutMoon')),
      water: visibleInTree(threeScene.getObjectByName('FountainWater')),
      camera: camera.position.toArray(),
    };
    const now = performance.now();
    if (sample.current.scene !== scene) sample.current = { started: now, frames: 0, calls: 0, triangles: 0, scene };
    if (sample.current.started === Infinity) return;
    if (!sample.current.started) sample.current.started = now;
    sample.current.frames++;
    sample.current.calls += gl.info.render.calls;
    sample.current.triangles += gl.info.render.triangles;
    const seconds = (now - sample.current.started) / 1000;
    if (seconds >= 5) {
      const metrics: WorldMetrics = {
        scene, seconds: Number(seconds.toFixed(1)), frames: sample.current.frames,
        fps: Number((sample.current.frames / seconds).toFixed(1)),
        drawCalls: Math.round(sample.current.calls / sample.current.frames),
        triangles: Math.round(sample.current.triangles / sample.current.frames),
        capturedAt: new Date().toISOString(),
      };
      (window as Window & { __twilightMetrics?: WorldMetrics }).__twilightMetrics = metrics;
      console.info('Twilight Town performance sample', metrics);
      sample.current = { started: Infinity, frames: 0, calls: 0, triangles: 0, scene };
    }
  });
  return null;
}

function SceneCamera({ scene, spawn }: { scene: SceneId; spawn: Point }) {
  const { size } = useThree();
  const zoom = scene === 'town'
    ? townCameraZoom(size.width, size.height)
    : scene === 'house' ? Math.min(size.width / houseCamera.viewWidth, size.height / houseCamera.viewHeight) : Math.min(size.width / 9.3, size.height / 8.2);
  const height = scene === 'town' ? 18 : scene === 'house' ? houseCamera.height : interiorCameraPreset.height;
  const depth = scene === 'town' ? 20 : scene === 'house' ? houseCamera.depth : interiorCameraPreset.depth;
  return (
    <OrthographicCamera
      makeDefault
      zoom={zoom}
      position={scene === 'town' ? [spawn.x, height, spawn.z - 4 + depth] : [0, height, depth]}
      near={0.1}
      far={100}
    />
  );
}

type WorldCanvasProps = {
  scene: SceneId;
  spawn: Point;
  spawnFacing: number;
  session: MutableRefObject<WorldSession | null>;
  active: boolean;
  playerReady: boolean;
  onPrepared: () => void;
  onPreparationService: (service: DestinationPreparation | null) => void;
  enabled: boolean;
  paused: boolean;
  sceneReady: boolean;
  touchMovement: MutableRefObject<Point>;
  lookoutActive: boolean;
  onNearestChange: (anchor: Anchor | null) => void;
  onOpenPanel: (anchor: Anchor) => void;
  onAssetError: () => void;
  onSceneReady: () => void;
  onPlayerVisualState: (state: 'ready' | 'failed') => void;
  onFatalError: () => void;
};

function visibleInTree(object?: Object3D) {
  if (!object) return false;
  for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

function DestinationModel({ destination, service, active }: { destination: PreparedDestination; service: DestinationPreparation; active: boolean }) {
  const root = useRef<Group>(null);
  const loaded = useCallback(() => { if (root.current) service.loaded(destination, root.current); }, [service, destination]);
  return <group ref={root} name={`Prepared-${destination}`}>
    {destination === 'moon' ? <>
      <SketchfabMoon position={[northLookout.x, 15.3, lookoutMoonZ]} onReady={loaded} />
      <LookoutHorizon />
    </> : <ReadyScene onReady={loaded}><ModelAsset file={destination === 'house' ? 'house.glb' : 'observatory.glb'} active={active} /></ReadyScene>}
  </group>;
}

function WorldRuntime({ scene, spawn, spawnFacing, session, active, playerReady, onPrepared, onPreparationService, enabled, sceneReady, touchMovement, lookoutActive, onNearestChange, onOpenPanel, onAssetError, onSceneReady, onPlayerVisualState, onFatalError }: WorldCanvasProps) {
  const { gl, scene: world } = useThree();
  const service = useMemo(() => new DestinationPreparation(gl, world), [gl, world]);
  const destinations = useSyncExternalStore(service.subscribe, service.getSnapshot);
  const [townReady, setTownReady] = useState(false);
  const markTownReady = useCallback(() => setTownReady(true), []);
  const townMounted = useRef(scene === 'town');
  if (scene === 'town') townMounted.current = true;
  useEffect(() => {
    const release = service.retain(); onPreparationService(service);
    return () => { onPreparationService(null); release(); };
  }, [service, onPreparationService]);
  const playerPosition = useRef({ ...spawn });
  const exportMode = import.meta.env.DEV && new URLSearchParams(window.location.search).get('asset-export') === scene;
  const diagnostics = new URLSearchParams(window.location.search).has('diagnostics');
  const layoutDebug = import.meta.env.DEV && new URLSearchParams(window.location.search).has('layout-debug');
  useEffect(() => {
    if (scene === 'town' && townReady) onSceneReady();
    if (scene !== 'town' && !exportMode) {
      if (destinations[scene].phase === 'ready') onSceneReady();
      else void service.request(scene).catch(onFatalError);
    }
  }, [scene, townReady, destinations, exportMode, service, onSceneReady, onFatalError]);
  const prepared = useCallback(() => {
    onPrepared();
    if (!exportMode) service.startBackground();
  }, [onPrepared, service, exportMode]);

  return <>
        <SceneCamera scene={scene} spawn={spawn} />
        <ReflectionEnvironment sceneId={scene} />
        {diagnostics && <PerformanceProbe scene={scene} />}
        <primitive object={service.lighting(scene !== 'town' ? scene : lookoutActive ? 'lookout' : 'town')} dispose={null} />
        {townMounted.current && <group visible={scene === 'town'}>
          <DuskAtmosphere visible={!lookoutActive} />
          <AssetBoundary key="town" fallback={<TownFallback />} onError={() => { useGLTF.clear(`${import.meta.env.BASE_URL}models/town.glb`); onAssetError(); }}>
            <Suspense fallback={null}><ReadyScene onReady={markTownReady}>{exportMode ? <TownSource /> : <ModelAsset file="town.glb" lookoutOnly={lookoutActive} active={scene === 'town'} />}</ReadyScene></Suspense>
          </AssetBoundary>
          {townReady && <group visible={!lookoutActive}>
            <FountainWater active={scene === 'town' && !lookoutActive} />
            <AmbientFoliage active={scene === 'town' && !lookoutActive} />
          </group>}
          {layoutDebug && <TownLayoutOverlay player={playerPosition} />}
        </group>}
        {exportMode && scene === 'observatory' && (
          <AssetBoundary key="observatory" fallback={<ObservatoryFallback />} onError={() => { useGLTF.clear(`${import.meta.env.BASE_URL}models/observatory.glb`); onAssetError(); }}>
            <Suspense fallback={null}><ReadyScene onReady={onSceneReady}><ObservatorySource /></ReadyScene></Suspense>
          </AssetBoundary>
        )}
        {exportMode && scene === 'house' && <Suspense fallback={null}><ReadyScene onReady={onSceneReady}><HouseSource /></ReadyScene></Suspense>}
        {(['moon', 'observatory', 'house'] as const).map((destination) => destinations[destination].phase !== 'idle' && <group key={destination}
          visible={destinations[destination].phase === 'ready' && (destination === 'moon' ? scene === 'town' && lookoutActive : scene === destination)}>
          <AssetBoundary key={destinations[destination].attempt} fallback={null} onError={(error) => {
            useGLTF.clear(`${import.meta.env.BASE_URL}models/${destination === 'moon' ? 'majoras-moon' : destination}.glb`);
            service.fail(destination, error);
          }}>
            <Suspense fallback={null}><DestinationModel destination={destination} service={service} active={scene === destination} /></Suspense>
          </AssetBoundary>
        </group>)}
        <Player position={playerPosition} spawn={spawn} spawnFacing={spawnFacing} scene={scene} session={session} enabled={enabled} touchMovement={touchMovement} onVisualState={onPlayerVisualState} />
        <FollowCamera position={playerPosition} spawn={spawn} scene={scene} active={active} lookoutActive={lookoutActive} />
        <PrepareWorld ready={sceneReady && playerReady} onReady={prepared} onError={onFatalError} />
        <InteractionTracker
          position={playerPosition}
          scene={scene}
          enabled={enabled}
          onNearestChange={onNearestChange}
          onActivate={onOpenPanel}
        />
  </>;
}

export function WorldCanvas(props: WorldCanvasProps) {
  return <div className="world-canvas" aria-hidden="true">
    <Canvas frameloop={props.paused ? 'never' : 'always'} shadows dpr={[1, 1.5]} gl={{ alpha: true, antialias: true }}
      onCreated={({ gl }) => {
        gl.setClearColor('#29213F', 0);
        gl.domElement.addEventListener('webglcontextlost', (event) => { event.preventDefault(); props.onFatalError(); }, { once: true });
      }}>
      <WorldRuntime {...props} />
    </Canvas>
  </div>;
}
