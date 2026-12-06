import assert from 'node:assert/strict';
import test from 'node:test';
import { initialEntry, townEntry, advanceMelody, melody } from '../src/townEntry.ts';
import { validSession } from '../src/world/worldSession.ts';
import { townSpawn, observatorySpawn } from '../src/world/collision.ts';

test('readiness alone enables entry without entering; manual entry is idempotent', () => {
  const ready = townEntry(initialEntry, 'ready');
  assert.equal(ready.entered, false);
  const entered = townEntry(ready, 'request');
  assert.equal(entered.entered, true);
  assert.deepEqual(townEntry(entered, 'request'), entered);
});
test('a completed melody requests entry before or after readiness', () => {
  const waiting = townEntry(initialEntry, 'request');
  assert.equal(waiting.entered, false);
  assert.equal(townEntry(waiting, 'ready').entered, true);
  assert.equal(townEntry(townEntry(initialEntry, 'ready'), 'request').entered, true);
});
test('a scene still preparing on departure requires readiness again on return', () => {
  const entered = townEntry(townEntry(initialEntry, 'ready'), 'request');
  const loading = townEntry(entered, 'loading');
  assert.equal(loading.entered, true, 'in-world scene transitions retain their own cover');
  const left = townEntry(loading, 'leave');
  assert.equal(left.entered, false);
  assert.equal(townEntry(left, 'ready').entered, false, 'no forced entry after background scene preparation');
  assert.equal(townEntry(townEntry(left, 'request'), 'ready').entered, true);
});
test('leaving cancels pending entry; a background completion permits a warm return', () => {
  const left = townEntry(townEntry(initialEntry, 'request'), 'leave');
  const loaded = townEntry(left, 'ready');
  assert.equal(loaded.requested, false);
  assert.equal(loaded.entered, false);
  assert.equal(townEntry(loaded, 'leave').entered, true);
  assert.deepEqual(townEntry(loaded, 'retry'), initialEntry);
});
test('melody has no rhythm constraint, resets on wrong note, and completes once', () => {
  assert.equal(advanceMelody(1, 'ArrowRight'), 0);
  const complete = melody.reduce(advanceMelody, 0);
  assert.equal(complete, 6);
  assert.equal(advanceMelody(complete, 'ArrowLeft'), 6);
});
test('valid page-session snapshots preserve scene, position and facing without aliasing', () => {
  for (const [scene, position] of [['town', { x: 1, z: 9 }], ['observatory', { x: 0, z: 1 }]]) {
    const saved = { scene, position, facing: -1.25 };
    const restored = validSession(saved);
    assert.deepEqual(restored, saved);
    assert.notEqual(restored.position, position);
  }
});
test('invalid saved locations use the safe spawn for their scene', () => {
  for (const position of [{ x: NaN, z: 1 }, { x: 200, z: 0 }, { x: 0, z: -3 }]) {
    assert.deepEqual(validSession({ scene: 'town', position, facing: Infinity }), { scene: 'town', position: townSpawn, facing: 0 });
  }
  assert.deepEqual(validSession({ scene: 'observatory', position: { x: 50, z: 0 }, facing: 3 }), { scene: 'observatory', position: observatorySpawn, facing: 0 });
});
