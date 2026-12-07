import assert from 'node:assert/strict';
import test from 'node:test';
import { trainingGrounds, trainingCollisions } from '../src/world/trainingGroundsLayout.ts';
import { blocked, moveOnGround, PLAYER_RADIUS, SPRINT_MULTIPLIER, townBounds, townObstacles } from '../src/world/collision.ts';
import { anchors, nearestAnchor } from '../src/world/interactions.ts';
import { pavedClearance } from '../src/world/townPaths.ts';

test('training patch is on grass east of town hall, within playable bounds, with solid props off paving', () => {
  const [x, , z] = trainingGrounds.position;
  for (const [dx, dz] of trainingGrounds.outline) {
    assert.ok(x + dx > 8.76, 'patch stays outside the unchanged building');
    assert.ok(x + dx < townBounds.maxX && z + dz > townBounds.minZ);
    assert.ok(z + dz < townBounds.maxZ);
    assert.ok(pavedClearance(x + dx, z + dz) > 0.45, 'earth stays off existing paving');
  }
  for (const footprint of trainingCollisions) {
    assert.ok(townObstacles.includes(footprint));
    const cx = (footprint.minX + footprint.maxX) / 2;
    const cz = (footprint.minZ + footprint.maxZ) / 2;
    const radius = Math.hypot(footprint.maxX - footprint.minX, footprint.maxZ - footprint.minZ) / 2;
    assert.ok(pavedClearance(cx, cz, radius) > PLAYER_RADIUS + 0.15);
    assert.equal(blocked(cx, cz, PLAYER_RADIUS, townObstacles, townBounds), true);
  }
  assert.equal(blocked(x, z, PLAYER_RADIUS, townObstacles, townBounds), false, 'no whole-patch collider');
});

test('plaza and building entrance have comfortable unobstructed approaches, including sprinting', () => {
  for (const points of [[[3.6, 2.3], [7.1, 4.1], [8, 5.5]], [[6.5, 0.85], [6.5, 1.65], [9, 1.65], [trainingGrounds.anchor.x, trainingGrounds.anchor.z]]]) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1]; const [bx, bz] = points[i];
      const dx = bx - ax; const dz = bz - az; const length = Math.hypot(dx, dz);
      for (let t = 0; t <= 1; t += 0.025) {
        for (const lane of [-0.15, 0, 0.15]) {
          const position = { x: ax + dx * t - dz / length * lane, z: az + dz * t + dx / length * lane };
          assert.equal(blocked(position.x, position.z, PLAYER_RADIUS, townObstacles, townBounds), false);
          const moved = moveOnGround(position, { x: dx / length, z: dz / length }, 0.016, townObstacles, townBounds, PLAYER_RADIUS, SPRINT_MULTIPLIER);
          assert.ok(Math.abs(Math.hypot(moved.x - position.x, moved.z - position.z) - 0.096) < 0.00001);
        }
      }
    }
  }
});

test('training interaction has a clear standing area and does not overlap other prompt radii', () => {
  const training = anchors.find((anchor) => anchor.id === 'training-grounds');
  assert.equal(nearestAnchor(11.24, -0.54, 'town', anchors)?.id, 'training-grounds');
  assert.equal(nearestAnchor(10.8, 0.65, 'town', anchors)?.id, 'training-grounds', 'reachable from in front of the weights');
  assert.notEqual(nearestAnchor(10.55, 0.7, 'town', anchors)?.id, 'training-grounds', 'old patch-entrance trigger is inactive');
  for (const other of anchors.filter((anchor) => anchor.scene === 'town' && anchor !== training)) {
    assert.ok(Math.hypot(training.x - other.x, training.z - other.z) > training.radius + other.radius, other.id);
  }
  for (let x = -0.35; x <= 0.35; x += 0.1) for (let z = -0.35; z <= 0.35; z += 0.1) {
    assert.equal(blocked(training.x + x, training.z + z, PLAYER_RADIUS, townObstacles, townBounds), false);
  }
});
