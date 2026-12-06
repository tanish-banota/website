export type GroundPoint = [number, number];
export type PavedRoute = { points: GroundPoint[]; width: number };

export const northLookoutPoint = { x: -3.7, z: -12.4 };
export const plazaCenter = { x: 0, z: 1.35 };
export const plazaPavedRadius = 4.3;

export const pavedRoutes: PavedRoute[] = [
  { points: [[-3.2, 0], [-5.15, -2.65], [-7.1, -3.25], [-8.3, -3.4]], width: 1.25 },
  { points: [[-5.15, -2.65], [-4.25, -6.25], [northLookoutPoint.x, northLookoutPoint.z + 1.75]], width: 1.2 },
  { points: [[-4, 2], [-6.2, 2]], width: 1.2 },
  { points: [[3.6, 1.2], [4.7, 1.65], [6.5, 1.65], [6.5, 0.85]], width: 1.2 },
  { points: [[3.6, 2.3], [7.1, 4.1], [8, 5.5]], width: 1.18 },
  { points: [[0, 5], [0, 10.1]], width: 2.1 },
];

export const pavedJunctions: { point: GroundPoint; radius: number }[] = [
  { point: [-5.15, -2.65], radius: 0.92 },
  { point: [-7.1, -3.25], radius: 0.69 },
  { point: [-4.25, -6.25], radius: 0.68 },
];

function distanceToSegment(x: number, z: number, from: GroundPoint, to: GroundPoint): number {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const t = Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - from[0] - t * dx, z - from[1] - t * dz);
}

// Positive means the object's ground footprint is outside every paved surface.
export function pavedClearance(x: number, z: number, footprintRadius = 0): number {
  let clearance = Math.hypot(x - plazaCenter.x, z - plazaCenter.z) - plazaPavedRadius - footprintRadius;
  for (const route of pavedRoutes) {
    for (let index = 1; index < route.points.length; index++) {
      clearance = Math.min(clearance, distanceToSegment(x, z, route.points[index - 1], route.points[index]) - route.width / 2 - footprintRadius);
    }
  }
  for (const junction of pavedJunctions) {
    clearance = Math.min(clearance, Math.hypot(x - junction.point[0], z - junction.point[1]) - junction.radius - footprintRadius);
  }
  return clearance;
}
