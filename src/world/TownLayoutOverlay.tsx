import { useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group } from 'three';
import { PLAYER_RADIUS, townObstacles } from './collision';
import type { Point } from './collision';
import { pavedJunctions, pavedRoutes, plazaCenter, plazaPavedRadius } from './townPaths';

// Opt-in authoring aid: ?layout-debug=1. It is outside the exported Town kit.
export function TownLayoutOverlay({ player }: { player: MutableRefObject<Point> }) {
  const radiusMarker = useRef<Group>(null);
  useFrame(() => {
    radiusMarker.current?.position.set(player.current.x, 0.18, player.current.z);
  });
  return <group name="TownLayoutOverlay">
    <mesh position={[plazaCenter.x, 0.13, plazaCenter.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[plazaPavedRadius, 64]} />
      <meshBasicMaterial color="#23B8E6" transparent opacity={0.18} depthWrite={false} side={DoubleSide} />
    </mesh>
    {pavedRoutes.flatMap((route) => route.points.slice(1).map((to, segmentIndex) => {
      const from = route.points[segmentIndex];
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      return <group key={`${from.join(',')}-${to.join(',')}`} position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]}
        rotation={[0, Math.atan2(dx, dz), 0]}>
        <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[route.width, Math.hypot(dx, dz)]} />
          <meshBasicMaterial color="#23B8E6" transparent opacity={0.2} depthWrite={false} side={DoubleSide} />
        </mesh>
      </group>;
    }))}
    {pavedJunctions.map(({ point, radius }) => <mesh key={point.join(',')} position={[point[0], 0.145, point[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[radius, 24]} />
      <meshBasicMaterial color="#23B8E6" transparent opacity={0.2} depthWrite={false} side={DoubleSide} />
    </mesh>)}
    {townObstacles.map((obstacle) => {
      const circle = 'radius' in obstacle;
      const x = circle ? obstacle.x : (obstacle.minX + obstacle.maxX) / 2;
      const z = circle ? obstacle.z : (obstacle.minZ + obstacle.maxZ) / 2;
      return <mesh key={circle ? `circle-${x},${z},${obstacle.radius}` : `rect-${obstacle.minX},${obstacle.minZ},${obstacle.maxX},${obstacle.maxZ}`}
        position={[x, 0.16, z]} rotation={[-Math.PI / 2, 0, 0]}>
        {circle ? <circleGeometry args={[obstacle.radius, 24]} />
          : <planeGeometry args={[obstacle.maxX - obstacle.minX, obstacle.maxZ - obstacle.minZ]} />}
        <meshBasicMaterial color="#ED594F" transparent opacity={0.35} depthWrite={false} side={DoubleSide} />
      </mesh>;
    })}
    <group ref={radiusMarker} position={[player.current.x, 0.18, player.current.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[PLAYER_RADIUS - 0.04, PLAYER_RADIUS, 24]} />
        <meshBasicMaterial color="#F9E15B" side={DoubleSide} />
      </mesh>
    </group>
  </group>;
}
