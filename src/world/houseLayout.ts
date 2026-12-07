export const houseBounds = { minX: -4.35, maxX: 4.35, minZ: -3.45, maxZ: 3.4 };
export const houseSpawn = { x: 0, z: 1.5 };
export const houseReturnSpawn = { x: 6.5, z: 1.55 };
export const houseCamera = { height: 9, depth: 10, targetHeight: 0.7, targetZ: -0.2, viewWidth: 11.3, viewHeight: 10.5 };
export const housePoints = {
  music: { x: -2.65, z: -0.55 },
  games: { x: 2.65, z: -0.55 },
  experience: { x: 0, z: -1.3 },
  exit: { x: 0, z: 3.05 },
};
export const houseObstacles = [
  { minX: -4.15, maxX: -1.35, minZ: -3.35, maxZ: -1.75 }, // cello stand, chair and music shelf
  { minX: -3.95, maxX: -3.3, minZ: -1.7, maxZ: -0.9 }, // music stand
  { minX: 1.65, maxX: 4.15, minZ: -3.35, maxZ: -2.15 }, // gaming desk and PC
  { minX: 2.42, maxX: 3.08, minZ: -2.05, maxZ: -1.35 }, // desk chair
  { minX: -1.02, maxX: 1.02, minZ: -3.35, maxZ: -2.4 }, // journal console, below back-wall timeline
  { minX: -4.35, maxX: -0.95, minZ: 2.95, maxZ: 3.4 }, // cutaway front wall, clear exit gap
  { minX: 0.95, maxX: 4.35, minZ: 2.95, maxZ: 3.4 },
];
