/** Web Locks, as far as Helm uses them (Node has none before 24): one exclusive holder per name, in order. */
const held = new Map<string, Promise<unknown>>();
Object.defineProperty(navigator, 'locks', {
  configurable: true,
  value: {
    request(name: string, fn: () => unknown) {
      const run = (held.get(name) ?? Promise.resolve()).then(fn);
      held.set(name, run.catch(() => {}));
      return run;
    },
  },
});
