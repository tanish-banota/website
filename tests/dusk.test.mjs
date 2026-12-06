import assert from 'node:assert/strict';
import test from 'node:test';
import { duskCamera, duskLight, duskSun, northernReveal } from '../src/world/dusk.ts';
import { townCameraFocus, townCameraZoom } from '../src/world/townCamera.ts';

test('dusk sun and key light stay aligned on one fixed northward ray', () => {
  assert.ok(duskSun[2] < -14 && duskSun[1] > 0);
  for (let axis = 0; axis < 3; axis++) assert.equal(duskLight[axis], duskSun[axis] * 2);
  assert.ok(Math.atan2(duskSun[1], Math.hypot(duskSun[0], duskSun[2])) < Math.PI / 12);
});
test('northern reveal blends monotonically and reversibly, with flat endpoints', () => {
  assert.equal(northernReveal(9.6), 0);
  assert.equal(northernReveal(-14), 1);
  let previous = 0;
  for (let z = 5; z >= -14; z -= 0.01) {
    const value = northernReveal(z);
    assert.ok(value >= previous && value <= 1);
    assert.ok(value - previous < 0.002);
    previous = value;
  }
  assert.ok(northernReveal(-2.5001) < 1e-8);
  assert.ok(1 - northernReveal(-10.4999) < 1e-8);
  assert.deepEqual(duskCamera(0), { height: 18, depth: 20, targetHeight: 0 });
});
test('the complete player stays in the frustum across map edges and camera blend', () => {
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
    const zoom = townCameraZoom(width, height);
    for (const x of [-12.6, -3.7, 0, 12.6]) for (let z = 10; z >= -13.6; z -= 0.2) {
      const camera = duskCamera(z);
      const focus = townCameraFocus({ x, z }, width, height, zoom);
      const length = Math.hypot(camera.height, camera.depth);
      for (const y of [0, 1.82]) {
        const screenY = ((y - camera.targetHeight) * camera.depth - (z - focus.z) * camera.height) / length;
        assert.ok(Math.abs(screenY) < height / (2 * zoom) * 0.95, `player y=${y} z=${z} in ${width}x${height}`);
      }
      assert.ok(Math.abs(x - focus.x) < width / (2 * zoom) * 0.95);
    }
  }
});
