// Shared by the exported source kit, interaction, and tightly fitted colliders.
export const trainingGrounds = {
  position: [10.55, 0, -0.9] as [number, number, number],
  // Center the interaction on the two weights, rather than the patch entrance.
  anchor: { x: 11.24, z: -0.54 },
  interactionRadius: 1.4,
  outline: [[-1.3, -1.5], [-0.6, -1.65], [0.5, -1.5], [1.2, -1.15], [1.35, -0.25], [1.2, 1.25], [0.45, 1.55], [-0.6, 1.45], [-1.35, 0.9], [-1.4, -0.35]] as [number, number][],
  dummy: { x: -0.65, z: -0.85 },
  rack: { x: 0.7, z: -1.05 },
};

// Only the upright props are solid. Earth, weights and loose detail are not.
export const trainingCollisions = [
  { minX: trainingGrounds.position[0] + trainingGrounds.dummy.x - 0.49, maxX: trainingGrounds.position[0] + trainingGrounds.dummy.x + 0.49,
    minZ: trainingGrounds.position[2] + trainingGrounds.dummy.z - 0.23, maxZ: trainingGrounds.position[2] + trainingGrounds.dummy.z + 0.23 },
  { minX: trainingGrounds.position[0] + trainingGrounds.rack.x - 0.5, maxX: trainingGrounds.position[0] + trainingGrounds.rack.x + 0.5,
    minZ: trainingGrounds.position[2] + trainingGrounds.rack.z - 0.22, maxZ: trainingGrounds.position[2] + trainingGrounds.rack.z + 0.22 },
];
