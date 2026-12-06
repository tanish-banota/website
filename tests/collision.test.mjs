import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blocked,
  MAX_FRAME_DELTA,
  moveOnGround,
  PLAYER_RADIUS,
  SPRINT_MULTIPLIER,
  townBounds,
  townObstacles,
  townSpawn,
  WALK_SPEED,
} from '../src/world/collision.ts';

const openBounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };

test('diagonal movement has the same speed as cardinal movement', () => {
  const straight = moveOnGround({ x: 0, z: 0 }, { x: 1, z: 0 }, MAX_FRAME_DELTA, [], openBounds);
  const diagonal = moveOnGround({ x: 0, z: 0 }, { x: 1, z: 1 }, MAX_FRAME_DELTA, [], openBounds);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - straight.x) < 1e-10);
  assert.equal(straight.x, WALK_SPEED * MAX_FRAME_DELTA);
});

test('expanded rectangle blocks its corner and allows a wall slide', () => {
  const wall = [{ minX: 1, maxX: 2, minZ: 1, maxZ: 2 }];
  assert.equal(blocked(1 - PLAYER_RADIUS + 0.01, 1 - PLAYER_RADIUS + 0.01, PLAYER_RADIUS, wall, openBounds), true);
  assert.equal(blocked(1 - PLAYER_RADIUS, 1 - PLAYER_RADIUS, PLAYER_RADIUS, wall, openBounds), false);

  const next = moveOnGround({ x: 0.69, z: 0.8 }, { x: 1, z: 1 }, MAX_FRAME_DELTA, wall, openBounds);
  assert.equal(next.x, 0.69);
  assert.ok(next.z > 0.8);
  assert.equal(blocked(next.x, next.z, PLAYER_RADIUS, wall, openBounds), false);
});

test('fountain collider follows its stone rim without blocking empty square corners', () => {
  assert.equal(blocked(0, 1.35, PLAYER_RADIUS, townObstacles, townBounds), true);
  assert.equal(blocked(1.7, 1.35, PLAYER_RADIUS, townObstacles, townBounds), true);
  assert.equal(blocked(1.85, 1.35, PLAYER_RADIUS, townObstacles, townBounds), false);
  assert.equal(blocked(1.35, 2.7, PLAYER_RADIUS, townObstacles, townBounds), false);
  const next = moveOnGround({ x: 1.85, z: 1.35 }, { x: 0, z: -1 }, MAX_FRAME_DELTA, townObstacles, townBounds);
  assert.ok(next.z < 1.35);
  assert.equal(blocked(next.x, next.z, PLAYER_RADIUS, townObstacles, townBounds), false);
});

test('ground edge blocks outward motion while allowing motion along the edge', () => {
  const start = { x: townBounds.maxX - PLAYER_RADIUS - 0.02, z: 0 };
  const next = moveOnGround(start, { x: 1, z: 1 }, MAX_FRAME_DELTA, [], townBounds);
  assert.equal(next.x, start.x);
  assert.ok(next.z > start.z);
  assert.equal(blocked(townBounds.maxX - PLAYER_RADIUS + 0.001, 0, PLAYER_RADIUS, [], townBounds), true);
  assert.equal(blocked(townBounds.minX + PLAYER_RADIUS - 0.001, 0, PLAYER_RADIUS, [], townBounds), true);
  assert.equal(blocked(0, townBounds.maxZ - PLAYER_RADIUS + 0.001, PLAYER_RADIUS, [], townBounds), true);
  assert.equal(blocked(0, townBounds.minZ + PLAYER_RADIUS - 0.001, PLAYER_RADIUS, [], townBounds), true);
});

test('long frames are clamped and the town spawn starts clear', () => {
  assert.equal(blocked(townSpawn.x, townSpawn.z, PLAYER_RADIUS, townObstacles, townBounds), false);
  const normal = moveOnGround(townSpawn, { x: 1, z: 0 }, MAX_FRAME_DELTA, townObstacles, townBounds);
  const stalled = moveOnGround(townSpawn, { x: 1, z: 0 }, 2, townObstacles, townBounds);
  assert.deepEqual(stalled, normal);
});

test('sprinting is exactly twice normalized walking speed, including diagonal and analog input', () => {
  for (const delta of [1 / 120, 1 / 60, MAX_FRAME_DELTA, 2]) {
    for (const input of [{ x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0.3, z: 0.4 }]) {
      const walk = moveOnGround({ x: 0, z: 0 }, input, delta, [], openBounds);
      const sprint = moveOnGround({ x: 0, z: 0 }, input, delta, [], openBounds, PLAYER_RADIUS, SPRINT_MULTIPLIER);
      assert.ok(Math.abs(sprint.x - walk.x * 2) < 1e-12);
      assert.ok(Math.abs(sprint.z - walk.z * 2) < 1e-12);
      const expected = WALK_SPEED * Math.min(delta, MAX_FRAME_DELTA) * 2 * Math.min(1, Math.hypot(input.x, input.z));
      assert.ok(Math.abs(Math.hypot(sprint.x, sprint.z) - expected) < 1e-12);
    }
  }
  assert.deepEqual(moveOnGround(townSpawn, { x: 0, z: 0 }, 1, [], openBounds, PLAYER_RADIUS, 2), townSpawn);
});

test('maximum-step sprinting cannot cross any authored solid, including the fountain and thin walls', () => {
  const wideBounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  const solids = [...townObstacles, { minX: 0, maxX: 0.001, minZ: -5, maxZ: 5 }];
  for (const obstacle of solids) {
    const minX = 'radius' in obstacle ? obstacle.x - obstacle.radius : obstacle.minX;
    const z = 'radius' in obstacle ? obstacle.z : (obstacle.minZ + obstacle.maxZ) / 2;
    let position = { x: minX - PLAYER_RADIUS - 1, z };
    for (let frame = 0; frame < 120; frame++) {
      position = moveOnGround(position, { x: 1, z: 0 }, 2, [obstacle], wideBounds, PLAYER_RADIUS, SPRINT_MULTIPLIER);
      assert.equal(blocked(position.x, position.z, PLAYER_RADIUS, [obstacle], wideBounds), false);
      assert.ok(position.x <= minX - PLAYER_RADIUS + 1e-10, JSON.stringify(obstacle));
    }
    assert.ok(position.x > minX - PLAYER_RADIUS - 0.2, 'approaches the solid before stopping');
  }
});

test('sprinting preserves wall sliding and the ground boundary', () => {
  const wall = [{ minX: 1, maxX: 2, minZ: 1, maxZ: 2 }];
  const next = moveOnGround({ x: 0.69, z: 0.8 }, { x: 1, z: 1 }, MAX_FRAME_DELTA, wall, openBounds, PLAYER_RADIUS, 2);
  assert.equal(next.x, 0.69);
  assert.ok(next.z > 0.8);
  let edge = { x: 0, z: 10 };
  for (let frame = 0; frame < 100; frame++) {
    edge = moveOnGround(edge, { x: 1, z: 1 }, MAX_FRAME_DELTA, [], townBounds, PLAYER_RADIUS, 2);
    assert.equal(blocked(edge.x, edge.z, PLAYER_RADIUS, [], townBounds), false);
  }
});

test('southern entrance and northern lookout gap stay walkable beside solid scenery', () => {
  for (const z of [10, 9.45, 8, 6]) {
    assert.equal(blocked(0, z, PLAYER_RADIUS, townObstacles, townBounds), false, `southern route blocked at z=${z}`);
  }
  assert.equal(blocked(2.8, 9.45, PLAYER_RADIUS, townObstacles, townBounds), true, 'entrance pier is solid');
  assert.ok(townSpawn.z > 9, 'entry spawn sits in the southern gateway');
  assert.equal(blocked(-4.1, -11.15, PLAYER_RADIUS, townObstacles, townBounds), false, 'lookout opening stays clear');
  assert.equal(blocked(-1.0, -10.35, PLAYER_RADIUS, townObstacles, townBounds), true, 'rear wall is solid');
});
