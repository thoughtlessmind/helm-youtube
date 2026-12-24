/**
 * One MutationObserver shared by every feature.
 *
 * Why: YouTube mutates the DOM aggressively (lazy-loaded video cards,
 * route transitions, comment lazy-render). A separate observer per
 * feature would mean N callbacks running on every mutation. Instead,
 * features subscribe to coarse events here and we batch-dispatch on the
 * next idle tick.
 *
 * Subscribers run together inside requestIdleCallback to keep the main
 * thread free for YouTube's video player, 100 ms after the first change of
 * a burst. A throttle, not a debounce: a page that never stops changing
 * still gets its callbacks.
 */
export function createPageObserver() {
  const listeners = new Set<() => void>();
  let scheduled = false;

  const flush = () => {
    scheduled = false;
    for (const l of listeners) {
      try {
        l();
      } catch (err) {
        console.error('[helm] page observer listener failed', err);
      }
    }
  };

  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => requestIdleCallback(flush, { timeout: 200 }), 100);
  });

  // Scope to YouTube's main app root if available, falling back to body.
  const target = document.querySelector('ytd-app') ?? document.querySelector('#content') ?? document.body;
  observer.observe(target, { childList: true, subtree: true });

  return {
    /** For features that just want "the DOM changed, re-scan", batched. */
    onChange(listener: () => void): () => void {
      const own = () => listener(); // the same function may subscribe twice
      listeners.add(own);
      return () => listeners.delete(own);
    },
    destroy() {
      observer.disconnect();
      listeners.clear();
    },
  };
}
