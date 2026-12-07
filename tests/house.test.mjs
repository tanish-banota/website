import assert from 'node:assert/strict';
import test from 'node:test';
import { houseBounds, houseObstacles, housePoints, houseSpawn, houseReturnSpawn } from '../src/world/houseLayout.ts';
import { blocked, moveOnGround, PLAYER_RADIUS, sceneMovement, SPRINT_MULTIPLIER } from '../src/world/collision.ts';
import { anchors, nearestAnchor } from '../src/world/interactions.ts';
import { validSession } from '../src/world/worldSession.ts';

test('house interaction zones are clear, distinct, and reachable from spawn', () => {
  const points = anchors.filter((anchor) => anchor.scene === 'house');
  assert.equal(points.length, 4);
  assert.equal(nearestAnchor(houseSpawn.x, houseSpawn.z, 'house', anchors), null, 'spawn does not trigger exit');
  assert.notEqual(nearestAnchor(houseReturnSpawn.x, houseReturnSpawn.z, 'town', anchors)?.id, 'town-hall', 'return is outside entrance trigger');
  for (const point of points) {
    assert.equal(blocked(point.x, point.z, PLAYER_RADIUS, houseObstacles, houseBounds), false, point.id);
    assert.equal(nearestAnchor(point.x, point.z, 'house', anchors)?.id, point.id);
    for (const other of points.filter((other) => other !== point)) assert.ok(Math.hypot(point.x - other.x, point.z - other.z) > point.radius + other.radius);
    // Each area has a clear L-shaped approach through the center aisle.
    for (let step = 0; step <= 50; step++) {
      const t = step / 50;
      assert.equal(blocked(0, houseSpawn.z + (point.z - houseSpawn.z) * t, PLAYER_RADIUS, houseObstacles, houseBounds), false);
      assert.equal(blocked(point.x * t, point.z, PLAYER_RADIUS, houseObstacles, houseBounds), false, point.id);
    }
  }
  assert.deepEqual(anchors.find((anchor) => anchor.id === 'town-hall').target, { type: 'scene', id: 'house' });
  assert.deepEqual(anchors.find((anchor) => anchor.id === 'house-experience').target, { type: 'panel', id: 'experience' });
  assert.ok(housePoints.exit.z > houseSpawn.z);
});

test('house furniture and walls stop normal movement and maximum-step sprinting', () => {
  for (const speed of [1, SPRINT_MULTIPLIER]) {
    for (const obstacle of houseObstacles) {
      const x = (obstacle.minX + obstacle.maxX) / 2;
      const z = (obstacle.minZ + obstacle.maxZ) / 2;
      let east = { x: obstacle.minX - PLAYER_RADIUS - 0.1, z };
      let north = { x, z: obstacle.maxZ + PLAYER_RADIUS + 0.1 };
      for (let step = 0; step < 100; step++) {
        east = moveOnGround(east, { x: 1, z: 0 }, 0.033, [obstacle], { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, PLAYER_RADIUS, speed);
        north = moveOnGround(north, { x: 0, z: -1 }, 0.033, [obstacle], { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, PLAYER_RADIUS, speed);
      }
      assert.ok(east.x <= obstacle.minX - PLAYER_RADIUS);
      assert.ok(north.z >= obstacle.maxZ + PLAYER_RADIUS);
    }
    let edge = { x: 0, z: 0 };
    for (let step = 0; step < 200; step++) edge = moveOnGround(edge, { x: -1, z: 0 }, 0.033, houseObstacles, houseBounds, PLAYER_RADIUS, speed);
    assert.ok(edge.x >= houseBounds.minX + PLAYER_RADIUS);
  }
});

test('house session preserves location/facing and uses an inward-facing safe fallback', () => {
  const saved = { scene: 'house', position: { ...housePoints.music }, facing: -0.8 };
  assert.deepEqual(validSession(saved), saved);
  assert.deepEqual(validSession({ scene: 'house', position: { x: 0, z: -2.85 }, facing: NaN }), { scene: 'house', position: houseSpawn, facing: Math.PI });
  assert.deepEqual(sceneMovement('house'), { bounds: houseBounds, obstacles: houseObstacles });
});
