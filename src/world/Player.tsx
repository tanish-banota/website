import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { AnimationMixer, Box3, Group, SkinnedMesh, Vector3 } from 'three';
import type { AnimationAction, AnimationClip, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { moveOnGround, observatoryBounds, observatoryObstacles, PLAYER_RADIUS, SPRINT_MULTIPLIER, townBounds, townObstacles, WALK_SPEED } from './collision';
import type { Point } from './collision';
import type { SceneId } from './interactions';
import { useInput } from './useInput';
import { validSession, type WorldSession } from './worldSession';

const characterHeight = 1.82;
const characterFile = `${import.meta.env.BASE_URL}models/toon_link_animated.glb`;
let characterLoad: ReturnType<GLTFLoader['loadAsync']> | null = null;

function loadCharacter() {
  if (!characterLoad) {
    // The parsed GLB owns shared geometry, materials, and textures for this page session.
    // Keep a successful load for later portfolio returns, including one that finishes
    // while no player is mounted. A rejected load can be retried on the next mount.
    characterLoad = new GLTFLoader().loadAsync(characterFile).catch((error: unknown) => {
      characterLoad = null;
      throw error;
    });
  }
  return characterLoad;
}

type CharacterVisual = { object: Object3D; root: Object3D; mixer: AnimationMixer; idle: AnimationAction; walk: AnimationAction };

function disposeInstanceSkeletons(root: Object3D) {
  const skeletons = new Set<SkinnedMesh['skeleton']>();
  root.traverse((object) => {
    if (object instanceof SkinnedMesh) skeletons.add(object.skeleton);
  });
  for (const skeleton of skeletons) skeleton.dispose();
  // SkeletonUtils.clone shares geometry, materials, and textures with the cached GLB.
  // Those resources must not be disposed with an instance.
}

function disposeCharacter(character: CharacterVisual) {
  character.mixer.stopAllAction();
  character.mixer.uncacheRoot(character.root);
  disposeInstanceSkeletons(character.root);
}

function prepareCharacter(root: Object3D, clips: AnimationClip[]): CharacterVisual {
  const idleClip = clips.find((clip) => clip.name === 'Idle');
  const walkClip = clips.find((clip) => clip.name === 'Walk');
  if (!idleClip || !walkClip) throw new Error('Character model needs Idle and Walk clips');
  const mixer = new AnimationMixer(root);
  try {
    const idle = mixer.clipAction(idleClip).play();
    const walk = mixer.clipAction(walkClip).play();
    idle.setEffectiveWeight(1);
    walk.setEffectiveWeight(0);
    mixer.update(0);
    root.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(root);
    const size = bounds.getSize(new Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Character model has no usable height');
    const scale = characterHeight / size.y;
    const center = bounds.getCenter(new Vector3());
    const wrapper = new Group();
    wrapper.name = 'LinkVisual';
    root.position.set(-center.x, -bounds.min.y, -center.z);
    wrapper.scale.setScalar(scale);
    wrapper.add(root);
    root.traverse((object) => {
      if (object.type !== 'SkinnedMesh') return;
      // The source has several small skinned accessories with bind-pose bounds.
      object.frustumCulled = false;
      const material = (object as Object3D & { material?: { name?: string } }).material;
      object.castShadow = ['skin', 'clothes', 'hair'].includes(material?.name ?? '');
    });
    return { object: wrapper, root, mixer, idle, walk };
  } catch (error) {
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    throw error;
  }
}

export function Player({ position, spawn, scene, session, enabled, touchMovement, onVisualState }: { position: MutableRefObject<Point>; spawn: Point; scene: SceneId; session: MutableRefObject<WorldSession | null>; enabled: boolean; touchMovement: MutableRefObject<Point>; onVisualState: (state: 'ready' | 'failed') => void }) {
  const model = useRef<Group>(null);
  const walkingBlend = useRef(0);
  const appliedBlend = useRef(0);
  const [character, setCharacter] = useState<CharacterVisual | null>(null);
  const [failed, setFailed] = useState(false);
  const keys = useInput(enabled);
  const reducedMotion = useRef(false);
  const initialFacing = useRef(session.current?.facing ?? 0);
  const initialSpawn = useRef(spawn);
  const initialScene = useRef(scene);

  useEffect(() => {
    let active = true;
    let visual: CharacterVisual | null = null;
    loadCharacter().then((gltf) => {
      if (!active) return;
      const instanceRoot = clone(gltf.scene);
      try {
        visual = prepareCharacter(instanceRoot, gltf.animations);
      } catch (error) {
        disposeInstanceSkeletons(instanceRoot);
        characterLoad = null;
        throw error;
      }
      if (!active) {
        disposeCharacter(visual);
        visual = null;
        return;
      }
      setCharacter(visual);
      onVisualState('ready');
    }).catch((error: unknown) => {
      if (!active) return;
      console.warn('Character asset could not be loaded; using small fallback', error);
      setFailed(true);
      onVisualState('failed');
    });
    return () => {
      active = false;
      if (visual) disposeCharacter(visual);
    };
  }, [onVisualState]);

  useEffect(() => {
    if (!import.meta.env.DEV && !new URLSearchParams(window.location.search).has('diagnostics')) return;
    (window as Window & { __twilightPlayerPosition?: MutableRefObject<Point> }).__twilightPlayerPosition = position;
    return () => { delete (window as Window & { __twilightPlayerPosition?: MutableRefObject<Point> }).__twilightPlayerPosition; };
  }, [position]);

  useEffect(() => {
    if (!import.meta.env.DEV && !new URLSearchParams(window.location.search).has('diagnostics')) return;
    (window as Window & { __twilightPlayerVisualLoaded?: boolean }).__twilightPlayerVisualLoaded = Boolean(character);
    return () => { delete (window as Window & { __twilightPlayerVisualLoaded?: boolean }).__twilightPlayerVisualLoaded; };
  }, [character]);

  useEffect(() => {
    if (!import.meta.env.DEV && !new URLSearchParams(window.location.search).has('diagnostics')) return;
    (window as Window & { __twilightPlayerAnimation?: CharacterVisual | null }).__twilightPlayerAnimation = character;
    return () => { delete (window as Window & { __twilightPlayerAnimation?: CharacterVisual | null }).__twilightPlayerAnimation; };
  }, [character]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion.current = query.matches; };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    position.current = { ...spawn };
    model.current?.position.set(spawn.x, 0, spawn.z);
    const facing = spawn === initialSpawn.current && scene === initialScene.current ? initialFacing.current : 0;
    if (model.current) model.current.rotation.y = facing;
    session.current = validSession({ scene, position: spawn, facing });
    walkingBlend.current = 0;
    appliedBlend.current = Number.NaN;
  }, [position, spawn, scene, session]);

  useLayoutEffect(() => {
    if (enabled) return;
    touchMovement.current = { x: 0, z: 0 };
    walkingBlend.current = 0;
    appliedBlend.current = 0;
    if (character) {
      character.walk.setEffectiveWeight(0);
      character.idle.setEffectiveWeight(1);
      character.mixer.update(0);
    }
  }, [enabled, character, touchMovement]);

  useFrame((_, delta) => {
    const held = keys.current;
    const touch = touchMovement.current;
    const inputX = enabled ? Number(held.right) - Number(held.left) + touch.x : 0;
    const inputZ = enabled ? Number(held.down) - Number(held.up) + touch.z : 0;
    const before = position.current;
    if (inputX !== 0 || inputZ !== 0) {
      const obstacles = scene === 'town' ? townObstacles : observatoryObstacles;
      const bounds = scene === 'town' ? townBounds : observatoryBounds;
      position.current = moveOnGround(before, { x: inputX, z: inputZ }, delta, obstacles, bounds, PLAYER_RADIUS, held.sprint ? SPRINT_MULTIPLIER : 1);
    }
    const displacement = Math.hypot(position.current.x - before.x, position.current.z - before.z);
    const moving = displacement > 0.0001;
    if (!model.current) return;
    if (moving) {
      model.current.position.set(position.current.x, 0, position.current.z);
      model.current.rotation.y = Math.atan2(position.current.x - before.x, position.current.z - before.z);
    }
    if (moving) session.current = validSession({ scene, position: position.current, facing: model.current.rotation.y });
    const targetBlend = moving && !reducedMotion.current ? Math.min(1, displacement / Math.max(delta, 0.001) / 3.2) : 0;
    walkingBlend.current = reducedMotion.current ? 0
      : walkingBlend.current + (targetBlend - walkingBlend.current) * Math.min(1, delta * 14);
    if (Math.abs(targetBlend - walkingBlend.current) < 0.001) walkingBlend.current = targetBlend;
    if (character) {
      const walkWeight = reducedMotion.current ? 0 : walkingBlend.current;
      const weightChanged = walkWeight !== appliedBlend.current;
      if (weightChanged) {
        character.walk.setEffectiveWeight(walkWeight);
        character.idle.setEffectiveWeight(1 - walkWeight);
        appliedBlend.current = walkWeight;
      }
      const walkTimeScale = moving
        ? Math.min(3 * SPRINT_MULTIPLIER, Math.max(0.35, displacement / Math.max(delta, 0.001) / WALK_SPEED * 2.5)) : 0.35;
      if (Math.abs(character.walk.timeScale - walkTimeScale) > 0.001) character.walk.timeScale = walkTimeScale;
      if (reducedMotion.current) {
        if (weightChanged) character.mixer.update(0);
      } else character.mixer.update(Math.min(delta, 0.05));
    }
  });

  return <group name="Player" ref={model} position={[spawn.x, 0, spawn.z]}>
    {character && <primitive object={character.object} />}
    {failed && <group name="PlayerFallback">
      <mesh position={[0, 0.67, 0]} castShadow><capsuleGeometry args={[0.25, 0.72, 4, 8]} /><meshStandardMaterial color="#665087" /></mesh>
      <mesh position={[0, 1.43, 0]} castShadow><sphereGeometry args={[0.27, 8, 6]} /><meshStandardMaterial color="#F3EBDD" /></mesh>
    </group>}
  </group>;
}
