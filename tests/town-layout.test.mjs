import assert from 'node:assert/strict';
import test from 'node:test';
import { blocked, PLAYER_RADIUS, townBounds, townObstacles } from '../src/world/collision.ts';
import { decorationCollisions, lanterns, plazaPlanters, plazaPlantingBands, postBox, townTrees } from '../src/world/townDecorationLayout.ts';
import { pavedClearance, pavedRoutes, plazaCenter } from '../src/world/townPaths.ts';

test('solid decoration footprints stay synchronized with placement and clear the paving', () => {
  for (const footprint of decorationCollisions) assert.ok(townObstacles.includes(footprint));
  for (const decoration of [...plazaPlanters, ...lanterns, ...townTrees]) {
    const [x, , z] = decoration.position;
    assert.equal(blocked(x, z, 0, townObstacles, townBounds), true, `solid prop at ${x},${z}`);
    assert.ok(pavedClearance(x, z, decoration.visualRadius ?? decoration.footprint.radius) >= PLAYER_RADIUS + 0.15,
      `prop footprint crowds paving at ${x},${z}`);
  }
  for (const band of plazaPlantingBands) {
    const visualRadius = Math.hypot(0.35, band.length / 2) + 0.25;
    assert.ok(pavedClearance(band.x, band.z, visualRadius) >= PLAYER_RADIUS + 0.15,
      `planting band crowds paving at ${band.x},${band.z}`);
  }
  assert.equal(blocked(postBox.anchor.x, postBox.anchor.z, PLAYER_RADIUS, townObstacles, townBounds), false);
  // Former planter positions and low beds no longer leave invisible blockers.
  for (const [x, z] of [[-3.3, -0.7], [3.3, 3.4], [-3.2, 8.5], [8.9, 7.85]]) {
    assert.equal(blocked(x, z, PLAYER_RADIUS, townObstacles, townBounds), false, `stale collider at ${x},${z}`);
  }
});

test('both sides of every paved exterior route and the fountain ring remain walkable', () => {
  for (const [routeIndex, route] of pavedRoutes.entries()) {
    for (let segmentIndex = 1; segmentIndex < route.points.length; segmentIndex++) {
      const from = route.points[segmentIndex - 1];
      const to = route.points[segmentIndex];
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      for (let step = 0; step <= 20; step++) {
        const t = step / 20;
        for (const lane of [-0.25, 0, 0.25]) {
          const x = from[0] + dx * t + dz / length * route.width * lane;
          const z = from[1] + dz * t - dx / length * route.width * lane;
          assert.equal(blocked(x, z, PLAYER_RADIUS, townObstacles, townBounds), false,
            `route ${routeIndex} segment ${segmentIndex} lane ${lane} at ${t}`);
        }
      }
    }
  }
  for (const radius of [2.1, 2.7, 3.3]) {
    for (let step = 0; step < 72; step++) {
      const angle = step * Math.PI / 36;
      const x = plazaCenter.x + radius * Math.cos(angle);
      const z = plazaCenter.z + radius * Math.sin(angle);
      assert.equal(blocked(x, z, PLAYER_RADIUS, townObstacles, townBounds), false,
        `fountain ring radius ${radius} angle ${step}`);
    }
  }
});
