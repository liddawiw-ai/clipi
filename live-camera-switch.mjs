export async function switchAndroidLiveCamera({
  track, getUserMedia, isCurrent, onReplaced, timeout = 4500
}){
  const previous = track.mediaStreamTrack;
  const {facingMode, width, height, frameRate} = previous.getSettings();
  const next = facingMode === 'environment' ? 'user' : 'environment';
  let timer;
  let expired = false;
  let capture;
  let replaced = false;

  // Some Android camera drivers require the active camera to be released
  // before a second camera can open. Disabling capture is reversible.
  previous.enabled = false;
  try {
    const opening = getUserMedia({audio: false, video: {facingMode: next, width, height, frameRate}})
      .then(stream => {
        if (expired) {
          stream.release();
          return;
        }
        capture = stream;
      });
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        reject(new Error('Camera capture timed out'));
      }, timeout);
    });
    await Promise.race([opening, deadline]);
    const replacement = capture.getVideoTracks()[0];
    if (!isCurrent() || track.isMuted) return;
    if (!replacement || replacement.getSettings().facingMode !== next) {
      throw new Error('Requested camera is unavailable');
    }

    // Use the newly opened capture directly. Android WebRTC keeps the initial
    // camera direction in applyConstraints. Replacing preserves publication.
    await track.replaceTrack(replacement, false);
    replaced = true;
    onReplaced(track);
    previous.release();
  } finally {
    clearTimeout(timer);
    capture?.release(!replaced);
    if (!replaced && isCurrent() && !track.isMuted && previous.readyState === 'live') {
      previous.enabled = true;
    }
  }
}
