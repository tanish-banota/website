import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene } from 'three';
import { DestinationPreparation } from '../src/world/DestinationPreparation.ts';

globalThis.window = { location: { search: '' } };
const tick = () => new Promise((done) => setImmediate(done));

test('background preparation includes the house once and shares an early door request', async () => {
  const service = new DestinationPreparation({}, new Scene());
  service.yield = async () => {};
  const earlyHouse = service.request('house');
  service.startBackground(); service.startBackground();
  await tick();
  for (const destination of ['moon', 'observatory', 'house']) {
    assert.deepEqual(service.getSnapshot()[destination], { phase: 'loading', attempt: 1 });
  }
  assert.equal(service.request('house'), earlyHouse);
  // Background errors are observed even without an active visitor intent.
  for (const destination of ['moon', 'observatory', 'house']) service.fail(destination, new Error('offline'));
  await assert.rejects(earlyHouse, /offline/);
});

test('background and interaction requests share work, with independent destination readiness', async () => {
  const service = new DestinationPreparation({}, new Scene());
  let finish;
  let calls = 0;
  service.prepare = () => { calls++; return new Promise((done) => { finish = done; }); };
  const moon = service.request('moon');
  assert.equal(service.request('moon'), moon);
  const interior = service.request('observatory');
  assert.notEqual(interior, moon);
  assert.equal(service.getSnapshot().moon.phase, 'loading');
  service.loaded('moon', new Group()); service.loaded('moon', new Group());
  await tick();
  assert.equal(calls, 1);
  assert.equal(service.getSnapshot().moon.phase, 'preparing');
  finish(); await moon;
  assert.equal(service.getSnapshot().moon.phase, 'ready');
  assert.equal(service.getSnapshot().observatory.phase, 'loading');
  assert.equal(service.request('moon'), moon, 'revisits do not restart preparation');
  service.fail('observatory', new Error('download failed'));
  await assert.rejects(interior, /download failed/);
});

test('preparation failure rejects safely and a retry gets one fresh attempt', async () => {
  const service = new DestinationPreparation({}, new Scene());
  service.prepare = async () => { throw new Error('GPU setup failed'); };
  const initial = service.request('moon');
  service.loaded('moon', new Group());
  await assert.rejects(initial, /GPU setup failed/);
  assert.equal(service.getSnapshot().moon.phase, 'failed');
  service.prepare = async () => {};
  const retry = service.request('moon');
  assert.notEqual(retry, initial);
  assert.equal(service.getSnapshot().moon.attempt, 2);
  assert.equal(service.request('moon'), retry);
  service.loaded('moon', new Group()); await retry;
  assert.equal(service.getSnapshot().moon.phase, 'ready');
});

test('snapshot identity changes only on phase updates; cleanup rejects pending requests', async () => {
  const service = new DestinationPreparation({}, new Scene());
  const first = service.getSnapshot();
  assert.equal(service.getSnapshot(), first);
  let updates = 0;
  const unsubscribe = service.subscribe(() => updates++);
  const pending = service.request('moon');
  assert.notEqual(service.getSnapshot(), first);
  assert.equal(updates, 1);
  service.request('moon'); assert.equal(updates, 1);
  unsubscribe();
  const release = service.retain(); release();
  await assert.rejects(pending, /Renderer closed/);
  await assert.rejects(service.request('observatory'), /no longer available/);
});
