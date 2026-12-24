/**
 * Stored data is changed by reading it, editing it and writing it all back. Two changes that overlap
 * would both start from the same copy, and the second write would drop the first. So every such change
 * in Helm runs inside `locked()`: one at a time across all YouTube tabs, the popup and the service worker.
 *
 * Extension pages and the SW share an origin, so a Web Lock covers them. Content scripts have
 * youtube.com's: they hold a port open while the SW holds the lock for them, and a closed tab lets go.
 *
 * Never call `locked()` inside `locked()`: it would wait for itself.
 */

const NAME = 'helm-storage';
/** Changes take milliseconds. A SW that stays silent this long is gone (say, Helm was just updated). */
const GIVE_UP_MS = 3000;

/** This context's own order, which holds even when the SW can't be reached. */
let tail: Promise<unknown> = Promise.resolve();

export function locked<T>(change: () => Promise<T>): Promise<T> {
  const run = tail.then(async () => (browser.tabs ? await navigator.locks.request(NAME, change) : await viaWorker(change)));
  tail = run.catch(() => {});
  return run;
}

/** Content scripts have no `browser.tabs`. */
async function viaWorker<T>(change: () => Promise<T>): Promise<T> {
  const port = browser.runtime.connect({ name: NAME });
  try {
    await new Promise<void>((go) => {
      port.onMessage.addListener(() => go());
      port.onDisconnect.addListener(() => go());
      setTimeout(go, GIVE_UP_MS);
    });
    return await change();
  } finally {
    port.disconnect();
  }
}

/** Service worker: takes the lock for each content script that asks, until its port closes. */
export function serveLocks(): void {
  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== NAME) return;
    const closed = new Promise<void>((done) => port.onDisconnect.addListener(() => done()));
    let gone = false;
    void closed.then(() => (gone = true));
    void navigator.locks.request(NAME, async () => {
      if (gone) return;
      port.postMessage('go');
      await closed;
    });
  });
}
