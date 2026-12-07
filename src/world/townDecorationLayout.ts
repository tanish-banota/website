import { trainingCollisions } from './trainingGroundsLayout.ts';

export type DecorationPosition = [number, number, number];
export type SolidFootprint = { x: number; z: number; radius: number } |
  { minX: number; maxX: number; minZ: number; maxZ: number };

type PlacedDecoration = { position: DecorationPosition; footprint: SolidFootprint; visualRadius: number };

// World positions are used by both the export scene and collision data. In
// particular, these are not offsets inside the fountain's transform.
export const plazaPlanters: PlacedDecoration[] = [
  { position: [-8.3, 0, -1.1], footprint: { x: -8.3, z: -1.1, radius: 0.4 }, visualRadius: 0.43 },
  { position: [8.8, 0, -5.25], footprint: { x: 8.8, z: -5.25, radius: 0.4 }, visualRadius: 0.43 },
  { position: [-4.7, 0, 4.8], footprint: { x: -4.7, z: 4.8, radius: 0.4 }, visualRadius: 0.43 },
  { position: [4.6, 0, 5.1], footprint: { x: 4.6, z: 5.1, radius: 0.4 }, visualRadius: 0.43 },
];

export const lanterns: PlacedDecoration[] = [
  { position: [-5.4, 0, 6.5], footprint: { x: -5.4, z: 6.5, radius: 0.08 }, visualRadius: 0.08 },
  { position: [-8.8, 0, 1.5], footprint: { x: -8.8, z: 1.5, radius: 0.08 }, visualRadius: 0.08 },
  { position: [-9.25, 0, -2.1], footprint: { x: -9.25, z: -2.1, radius: 0.08 }, visualRadius: 0.08 },
  { position: [5.2, 0, 5.65], footprint: { x: 5.2, z: 5.65, radius: 0.08 }, visualRadius: 0.08 },
];

export const townTrees = [
  { position: [-11.25, 0, 2.6] as DecorationPosition, scale: 0.9, variant: 1, footprint: { x: -11.25, z: 2.6, radius: 0.22 } },
  { position: [11.3, 0, 3.5] as DecorationPosition, scale: 0.85, variant: 2, footprint: { x: 11.3, z: 3.5, radius: 0.22 } },
  { position: [4.8, 0, -7.5] as DecorationPosition, scale: 0.9, variant: 3, footprint: { x: 4.8, z: -7.5, radius: 0.22 } },
  { position: [10.6, 0, 7.4] as DecorationPosition, scale: 1.1, variant: 5, footprint: { x: 10.6, z: 7.4, radius: 0.25 } },
  { position: [-11.35, 0, -6.9] as DecorationPosition, scale: 0.82, variant: 4, footprint: { x: -11.35, z: -6.9, radius: 0.2 } },
];

export const noticeBench = {
  position: [-9, 0, 3.05] as DecorationPosition,
  footprint: { minX: -9.74, maxX: -8.26, minZ: 2.7, maxZ: 3.4 },
};

export const noticeBoard = {
  position: [-6.1, 0, 0.5] as DecorationPosition,
  posts: [-0.95, 0.95],
  anchor: { x: -6.1, z: 1.4 },
};

export const postBox = {
  position: [9.2, 0, 4.6] as DecorationPosition,
  footprint: { minX: 8.69, maxX: 9.71, minZ: 4.185, maxZ: 5.015 },
  anchor: { x: 8.6, z: 5.6 },
};

export const townHallEntrancePlanters = [-1.14, 1.14].map((offset) => ({
  offset,
  footprint: { minX: 6.5 + offset - 0.33, maxX: 6.5 + offset + 0.33, minZ: 0.22, maxZ: 0.8 },
}));

// Low planting bands and loose flowers remain visual-only.
export const plazaPlantingBands = [
  { x: -6.7, z: 4.85, angle: -0.33, length: 2.2 },
  { x: 6.6, z: 7.5, angle: 0.4, length: 1.9 },
  { x: -7.8, z: -0.7, angle: 0.35, length: 1.4 },
  { x: 10.8, z: -6.4, angle: -0.32, length: 1.2 },
];

export const decorationCollisions: SolidFootprint[] = [
  ...trainingCollisions,
  ...plazaPlanters.map((item) => item.footprint),
  ...lanterns.map((item) => item.footprint),
  ...townTrees.map((item) => item.footprint),
  noticeBench.footprint,
  ...noticeBoard.posts.map((offset) => ({ x: noticeBoard.position[0] + offset, z: noticeBoard.position[2], radius: 0.1 })),
  postBox.footprint,
  ...townHallEntrancePlanters.map((item) => item.footprint),
];
