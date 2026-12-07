import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { type OrthographicCamera, Vector3 } from 'three';
import { northLookout } from './collision';
import type { Point } from './collision';
import type { SceneId } from './interactions';
import { interiorCameraOffset, interiorCameraPreset } from './interiorCamera';
import { townCameraFocus, townCameraZoom } from './townCamera';
import { duskCamera } from './dusk';
import { houseCamera } from './houseLayout';

const lookoutPosition = new Vector3(northLookout.x, 5.1, northLookout.z + 4.1);
const lookoutTarget = new Vector3(northLookout.x, 10.5, northLookout.z - 20.2);

function approach(current: Vector3, target: Vector3, amount: number) {
  const distance = current.distanceToSquared(target);
  if (distance === 0) return false;
  if (distance < 1e-8) current.copy(target);
  else current.lerp(target, amount);
  return true;
}

export function FollowCamera({ position, spawn, scene, active, lookoutActive }: {
  position: MutableRefObject<Point>; spawn: Point; scene: SceneId; active: boolean; lookoutActive: boolean;
}) {
  const { camera, size } = useThree();
  const destination = useRef(new Vector3());
  const townTarget = useRef(new Vector3());
  const focus = useRef(new Vector3());
  const reduceMotion = useRef(false);
  const zoom = useMemo(() => scene === 'house' ? Math.min(size.width / houseCamera.viewWidth, size.height / houseCamera.viewHeight)
    : scene === 'observatory' ? Math.min(size.width / 9.3, size.height / 8.2)
    : lookoutActive ? Math.min(size.width / 19, size.height / 18)
      : townCameraZoom(size.width, size.height), [scene, lookoutActive, size.width, size.height]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Resizing is handled by the smooth per-frame follow.
  useLayoutEffect(() => {
    if (scene === 'house') {
      camera.position.set(0, houseCamera.height, houseCamera.depth);
      camera.lookAt(0, houseCamera.targetHeight, houseCamera.targetZ);
      focus.current.set(0, houseCamera.targetHeight, houseCamera.targetZ);
    } else if (scene === 'observatory') {
      camera.position.set(0, interiorCameraPreset.height, interiorCameraPreset.depth);
      camera.lookAt(0, interiorCameraPreset.targetHeight, interiorCameraPreset.targetZ);
      focus.current.set(0, interiorCameraPreset.targetHeight, interiorCameraPreset.targetZ);
    } else {
      const target = townCameraFocus(position.current, size.width, size.height, townCameraZoom(size.width, size.height));
      const dusk = duskCamera(position.current.z);
      camera.position.set(target.x, dusk.height + dusk.targetHeight, target.z + dusk.depth);
      camera.lookAt(target.x, dusk.targetHeight, target.z);
      focus.current.set(target.x, dusk.targetHeight, target.z);
    }
  }, [camera, scene, spawn, active]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reduceMotion.current = query.matches; };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useFrame((_, delta) => {
    if (!active) return;
    const follow = reduceMotion.current ? 1 : 1 - Math.exp(-(lookoutActive ? 1.5 : 8) * Math.min(Math.max(0, delta), 0.05));
    const orthographic = camera as OrthographicCamera;
    if (Math.abs(orthographic.zoom - zoom) > 0.01) {
      orthographic.zoom += (zoom - orthographic.zoom) * follow;
      orthographic.updateProjectionMatrix();
    }
    if (scene === 'house') return; // Fixed elevated cutaway view; no outside-shell tracking.
    if (scene === 'observatory') {
      const { x, z } = interiorCameraOffset(position.current, spawn);
      destination.current.set(x, interiorCameraPreset.height, interiorCameraPreset.depth + z);
      if (approach(camera.position, destination.current, follow)) {
        camera.lookAt(camera.position.x, interiorCameraPreset.targetHeight,
          camera.position.z - interiorCameraPreset.depth + interiorCameraPreset.targetZ);
      }
      return;
    }
    if (lookoutActive) {
      destination.current.copy(lookoutPosition);
      const moved = approach(camera.position, destination.current, follow);
      const aimed = approach(focus.current, lookoutTarget, follow);
      if (moved || aimed) camera.lookAt(focus.current);
      return;
    }
    const target = townCameraFocus(position.current, size.width, size.height, zoom);
    const dusk = duskCamera(position.current.z);
    destination.current.set(target.x, dusk.height + dusk.targetHeight, target.z + dusk.depth);
    townTarget.current.set(target.x, dusk.targetHeight, target.z);
    const moved = approach(camera.position, destination.current, follow);
    const aimed = approach(focus.current, townTarget.current, follow);
    if (moved || aimed) camera.lookAt(focus.current);
  });

  return null;
}
