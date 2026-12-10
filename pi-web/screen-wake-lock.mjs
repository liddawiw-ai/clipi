export function keepScreenAwake(page, wakeLock) {
  if (typeof wakeLock?.request !== 'function') return;

  let active = true;
  let pending = false;
  let lock;

  function release() {
    const previous = lock;
    lock = undefined;
    if (previous && !previous.released) void previous.release().catch(() => {});
  }

  async function sync() {
    if (!active || page.visibilityState !== 'visible') {
      release();
      return;
    }
    if (pending || (lock && !lock.released)) return;

    pending = true;
    try {
      lock = await wakeLock.request('screen');
      // The page can become hidden or unmount while the request is pending.
      if (!active || page.visibilityState !== 'visible') release();
    } catch {
      // Embedded browsers and device power settings can deny the request.
    } finally {
      pending = false;
    }
  }

  page.addEventListener('visibilitychange', sync);
  void sync();
  return () => {
    active = false;
    page.removeEventListener('visibilitychange', sync);
    release();
  };
}
