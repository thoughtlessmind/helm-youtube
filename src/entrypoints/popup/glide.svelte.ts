import { tick } from 'svelte';

/**
 * Rows slide to their new places when `ids` changes; new ones fade in. (FLIP, on the compositor.)
 * Call while a component sets up. Rows must be keyed children of `root`.
 */
export function glide(root: () => Element | undefined, ids: () => string[]) {
  const key = $derived(ids().join());
  $effect.pre(() => {
    void key;
    const el = root();
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const was = new Map([...el.children].map((c) => [c, c.getBoundingClientRect().top]));
    void tick().then(() => {
      for (const c of el.children) {
        const from = was.get(c);
        const by = from === undefined ? 0 : from - c.getBoundingClientRect().top;
        if (by || from === undefined)
          c.animate(from === undefined ? { opacity: [0, 1] } : { transform: [`translateY(${by}px)`, 'none'] }, {
            duration: 260,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          });
      }
    });
  });
}
