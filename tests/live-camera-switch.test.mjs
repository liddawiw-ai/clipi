import assert from 'node:assert/strict';
import test from 'node:test';
import {switchAndroidLiveCamera} from '../live-camera-switch.mjs';

function setup({facingMode = 'environment', openCamera, isCurrent = () => true, timeout} = {}) {
  const previous = {
    enabled: true,
    readyState: 'live',
    getSettings: () => ({facingMode: 'user', width: 640, height: 480, frameRate: 24}),
    release() { this.released = true; }
  };
  const replacement = {getSettings: () => ({facingMode})};
  const stream = {
    getVideoTracks: () => [replacement],
    release(releaseTracks = true) { this.releasedTracks = releaseTracks; }
  };
  const track = {
    mediaStreamTrack: previous,
    async replaceTrack(next, providedByUser) {
      assert.equal(providedByUser, false);
      this.mediaStreamTrack = next;
    }
  };
  const run = () => switchAndroidLiveCamera({
    track, timeout, isCurrent,
    getUserMedia: constraints => {
      assert.equal(previous.enabled, false);
      assert.deepEqual(constraints, {
        audio: false, video: {facingMode: 'environment', width: 640, height: 480, frameRate: 24}
      });
      return openCamera ? openCamera(stream) : Promise.resolve(stream);
    },
    onReplaced: () => { track.previewUpdated = true; }
  });
  return {run, track, previous, replacement, stream};
}

test('replaces the video on the existing publication and refreshes the local preview', async () => {
  const {run, track, previous, replacement, stream} = setup();
  await run();
  assert.equal(track.mediaStreamTrack, replacement);
  assert.equal(track.previewUpdated, true);
  assert.equal(previous.released, true);
  assert.equal(stream.releasedTracks, false);
});

test('restores the initial camera when Android opens the wrong camera', async () => {
  const {run, track, previous, stream} = setup({facingMode: 'user'});
  await assert.rejects(run(), /unavailable/);
  assert.equal(track.mediaStreamTrack, previous);
  assert.equal(stream.releasedTracks, true);
  assert.equal(previous.enabled, true);
});

test('restores the initial camera after timeout and disposes late acquisitions', async () => {
  let completeOpening;
  const {run, track, previous, stream} = setup({
    timeout: 5,
    openCamera: capture => new Promise(resolve => { completeOpening = () => resolve(capture); })
  });
  await assert.rejects(run(), /timed out/);
  assert.equal(track.mediaStreamTrack, previous);
  assert.equal(previous.enabled, true);
  completeOpening();
  await Promise.resolve();
  assert.equal(stream.releasedTracks, true);
});

test('discards a capture after the room has closed', async () => {
  const {run, track, previous, stream} = setup({isCurrent: () => false});
  await run();
  assert.equal(track.mediaStreamTrack, previous);
  assert.equal(stream.releasedTracks, true);
  assert.equal(previous.enabled, false);
});
