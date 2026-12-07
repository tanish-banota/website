import { boundaryCollision } from './townBoundaryLayout.ts';
import { fountainPosition } from './fountainLayout.ts';
import { decorationCollisions } from './townDecorationLayout.ts';
import { northLookoutPoint } from './townPaths.ts';
import { houseBounds, houseObstacles } from './houseLayout.ts';

export type Point = { x: number; z: number };
export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Circle = Point & { radius: number };
export type Obstacle = Rect | Circle;

export const PLAYER_RADIUS = 0.3;
export const WALK_SPEED = 3;
export const SPRINT_MULTIPLIER = 2;
export const MAX_FRAME_DELTA = 0.033;

// Walkable ground has authored bounds; decorative terrain extends beyond it.
export const townBounds: Rect = { minX: -12.9, maxX: 12.9, minZ: -14, maxZ: 10.4 };
export const townSpawn: Point = { x: 0, z: 9.6 };
export const townReturnSpawn: Point = { x: -7.1, z: -3.25 };
export const northLookout: Point = northLookoutPoint;
export const lookoutMoonZ = northLookout.z - 23.2;
export const observatorySpawn: Point = { x: 0, z: 1.4 };
export const observatoryBounds: Rect = { minX: -2.4, maxX: 2.4, minZ: -2.65, maxZ: 2.75 };
export const observatoryObstacles: Rect[] = [
  { minX: -1.6, maxX: -0.2, minZ: -1.75, maxZ: -0.45 }, // telescope mount
  { minX: 0.55, maxX: 1.65, minZ: -2.55, maxZ: -1.45 }, // decorative display pedestal
];

// Structural ground footprints plus shared solid decoration footprints.
export const townObstacles: Obstacle[] = [
  ...boundaryCollision,
  { x: fountainPosition[0], z: fountainPosition[2], radius: 1.48 }, // fountain's outer stone plinth
  { minX: -3.2, maxX: 3.2, minZ: -5.05, maxZ: -2.38 }, // clock tower and side walls
  { minX: 4.24, maxX: 8.76, minZ: -3.31, maxZ: 0.01 }, // rounded town hall foundation
  { x: -8.3, z: -6.45, radius: 2.42 }, // faceted observatory base, not its empty bounding-box corners
  { minX: -8.9, maxX: -7.7, minZ: -4.3, maxZ: -4.05 }, // observatory door, set back from its paved approach
  { minX: -5.84, maxX: -5.46, minZ: northLookout.z - 1.14, maxZ: northLookout.z + 0.54 }, // north lookout side walls
  { minX: -1.94, maxX: -1.56, minZ: northLookout.z - 1.14, maxZ: northLookout.z + 0.54 },
  { minX: -5.75, maxX: -4.615, minZ: northLookout.z - 1.31, maxZ: northLookout.z - 0.99 }, // lookout rear opening
  { minX: -2.785, maxX: -1.65, minZ: northLookout.z - 1.31, maxZ: northLookout.z - 0.99 },
  ...decorationCollisions,
];

export function blocked(x: number, z: number, radius: number, obstacles: Obstacle[], bounds: Rect): boolean {
  if (x - radius < bounds.minX || x + radius > bounds.maxX || z - radius < bounds.minZ || z + radius > bounds.maxZ) {
    return true;
  }
  return obstacles.some((obstacle) => {
    if ('radius' in obstacle) return Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + radius;
    return x > obstacle.minX - radius && x < obstacle.maxX + radius &&
      z > obstacle.minZ - radius && z < obstacle.maxZ + radius;
  });
}

const movementByScene = {
  town: { bounds: townBounds, obstacles: townObstacles },
  observatory: { bounds: observatoryBounds, obstacles: observatoryObstacles },
  house: { bounds: houseBounds, obstacles: houseObstacles },
};
export function sceneMovement(scene: keyof typeof movementByScene) { return movementByScene[scene]; }

export function moveOnGround(position: Point, input: Point, delta: number, obstacles: Obstacle[], bounds: Rect, radius = PLAYER_RADIUS, speedMultiplier = 1): Point {
  const length = Math.hypot(input.x, input.z);
  if (length === 0 || delta <= 0) return position;

  // Normalize before applying sprint, retaining analog joystick magnitudes.
  const distance = WALK_SPEED * Math.min(delta, MAX_FRAME_DELTA) * speedMultiplier;
  // Keep collision checks no farther apart than an ordinary walking frame.
  const steps = Math.max(1, Math.ceil(distance / (WALK_SPEED * MAX_FRAME_DELTA)));
  const step = distance / Math.max(1, length) / steps;
  let { x, z } = position;
  for (let i = 0; i < steps; i++) {
    const nextX = x + input.x * step;
    if (!blocked(nextX, z, radius, obstacles, bounds)) x = nextX;
    const nextZ = z + input.z * step;
    if (!blocked(x, nextZ, radius, obstacles, bounds)) z = nextZ;
  }
  return { x, z };
}
