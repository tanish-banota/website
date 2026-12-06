import assert from 'node:assert/strict';
import test from 'node:test';
import { startSongSuccess, songSuccessDurationMs, songSuccessDeadlineMs } from '../src/songSuccess.ts';

class Recording extends EventTarget {
  muted = false;
  loop = true;
  plays = 0;
  pauses = 0;
  released = false;
  loads = 0;
  reject = false;
  play() { this.plays++; return this.reject ? Promise.reject(new Error('blocked')) : Promise.resolve(); }
  pause() { this.pauses++; }
  removeAttribute(name) { if (name === 'src') this.released = true; }
  load() { this.loads++; }
}
async function withClock(run) {
  const originalSet = globalThis.setTimeout;
  const originalClear = globalThis.clearTimeout;
  const jobs = new Map();
  let sequence = 0;
  globalThis.setTimeout = (fn, delay) => { const id = ++sequence; jobs.set(id, { fn, delay }); return id; };
  globalThis.clearTimeout = (id) => jobs.delete(id);
  const tick = (duration) => {
    const found = [...jobs].find(([, job]) => Math.abs(job.delay - duration) < 100);
    assert.ok(found, `timer for ${duration}ms exists`);
    jobs.delete(found[0]); found[1].fn();
  };
  try { await run({ jobs, tick }); }
  finally { globalThis.setTimeout = originalSet; globalThis.clearTimeout = originalClear; }
}
test('success waits for recording end, finishes once, releases media and timers', () => withClock(({ jobs }) => {
  const audio = new Recording();
  let finished = 0;
  startSongSuccess(audio, false, () => finished++);
  assert.equal(audio.plays, 1);
  assert.equal(audio.loop, false);
  assert.equal(finished, 0);
  audio.dispatchEvent(new Event('ended'));
  audio.dispatchEvent(new Event('ended'));
  audio.dispatchEvent(new Event('error'));
  assert.equal(finished, 1);
  assert.equal(audio.released, true);
  assert.equal(jobs.size, 0);
}));
test('muted playback and mute changes keep the same presentation', () => withClock(() => {
  const audio = new Recording();
  let finished = false;
  const playback = startSongSuccess(audio, true, () => { finished = true; });
  assert.equal(audio.muted, true);
  assert.equal(finished, false);
  playback.setMuted(false);
  assert.equal(audio.muted, false);
  playback.setMuted(true);
  audio.dispatchEvent(new Event('ended'));
  assert.equal(finished, true);
  assert.equal(audio.plays, 1);
}));
test('play rejection and media errors retain a bounded visual success duration', () => withClock(async ({ tick, jobs }) => {
  const audio = new Recording(); audio.reject = true;
  let finished = 0;
  startSongSuccess(audio, false, () => finished++);
  await Promise.resolve();
  audio.dispatchEvent(new Event('error'));
  assert.equal(jobs.size, 2, 'one fallback and one absolute deadline');
  assert.equal(finished, 0);
  tick(songSuccessDurationMs);
  assert.equal(finished, 1);
  assert.equal(jobs.size, 0);
}));
test('a missing ended/error event cannot wait forever', () => withClock(({ tick }) => {
  const audio = new Recording();
  let finished = false;
  startSongSuccess(audio, false, () => { finished = true; });
  tick(songSuccessDeadlineMs);
  assert.equal(finished, true);
  assert.equal(audio.released, true);
}));
test('manual skip or departure cancels late audio events and timers', () => withClock(({ jobs }) => {
  const audio = new Recording();
  let finished = 0;
  const playback = startSongSuccess(audio, false, () => finished++);
  audio.dispatchEvent(new Event('error'));
  playback.cancel(); playback.cancel();
  audio.dispatchEvent(new Event('ended'));
  assert.equal(finished, 0);
  assert.equal(jobs.size, 0);
  assert.equal(audio.loads, 1);
}));
