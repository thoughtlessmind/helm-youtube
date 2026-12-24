<script lang="ts">
  import { ALL_FEATURES } from '../../lib/feature-catalog';
  import type { FeatureConfig } from '../../lib/settings';
  import { fmtMin, type Page } from './lib';

  /** Focus mode in the header: one click turns it on and opens its card, for a timer or to end it. */
  let {
    on,
    cfg,
    now,
    onset,
    go,
  }: {
    on: boolean;
    cfg: FeatureConfig['focus-mode'];
    now: number;
    onset: (on: boolean, until?: number) => void;
    go: (p: Page) => void;
  } = $props();

  const f = ALL_FEATURES.find((x) => x.id === 'focus-mode')!;
  const TIMES = [
    { min: 30, label: '30 min' },
    { min: 60, label: '1 hour' },
    { min: 0, label: 'No timer' },
  ];

  let card = $state<HTMLDivElement>();
  let open = $state(false);
  /** The time last picked here, to light its button; one set earlier shows only as time left. */
  let picked = $state<number | null>(null);

  const left = $derived(on && cfg.until ? fmtMin(Math.max(1, Math.ceil((cfg.until - now) / 60_000))) : '');
  const chosen = $derived(cfg.until ? picked : 0);
  const hidden = $derived(
    [
      cfg.homeFeed && 'Home feed',
      cfg.recommendations && 'recommendations',
      cfg.comments && 'comments',
      cfg.metadata && 'view counts',
    ].filter((x) => typeof x === 'string'),
  );
  const list = $derived(new Intl.ListFormat('en', { type: 'conjunction' }).format(hidden));

  // It ended (here, by the timer or in another Helm page) while the card was open.
  $effect(() => {
    if (!on) card?.hidePopover();
  });

  function pick(min: number) {
    picked = min;
    onset(true, min ? Date.now() + min * 60_000 : 0);
  }
</script>

<button
  class="chip"
  class:on
  popovertarget="focus-card"
  aria-label="Focus mode: {on ? `on${left ? `, ${left} left` : ''}` : 'off. Turn on'}"
  title={on ? 'Focus mode is on' : f.desc}
  onclick={() => {
    if (!on) onset(true);
  }}
>
  <svg class="draw" class:on viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={f.icon} pathLength="1"></path></svg>
  <span>Focus{#if left}<span class="left">{left}</span>{/if}</span>
</button>

<div bind:this={card} id="focus-card" class="card" popover role="dialog" aria-labelledby="focus-h" ontoggle={(e) => (open = e.newState === 'open')}>
  <div class="head">
    <div>
      <h2 id="focus-h">Focus is on</h2>
      <p>{hidden.length ? `Hidden: ${list}` : 'Nothing is set to hide yet'}</p>
    </div>
    <button class="pill" onclick={() => onset(false)}>Turn off</button>
  </div>
  <div class="seg slider" role="group" aria-label="Turn off after">
    {#each TIMES as t (t.min)}
      <button aria-pressed={chosen === t.min} onclick={() => pick(t.min)}>{t.label}</button>
    {/each}
  </div>
  <button class="txtbtn" tabindex={open ? 0 : -1} onclick={() => go('settings:Clean up')}>
    Choose what to hide
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"></path></svg>
  </button>
</div>

<style>
  .chip {
    height: 32px;
    padding: 0 12px 0 8px;
    border-radius: 999px;
    background: var(--s1);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.35s var(--spring);
  }
  .chip:hover {
    background: var(--s2);
  }
  .chip:active {
    transform: scale(0.96);
  }
  .chip.on {
    background: var(--ctl);
    color: var(--ctl-on);
    font-weight: 600;
  }
  .chip svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }

  .left {
    margin-left: 5px;
    font-weight: 500;
    opacity: 0.75;
  }

  /* Under the header (Main names it --top), over the page, also when the popup is open in a tab. */
  .card {
    position: fixed;
    inset: auto;
    position-anchor: --top;
    top: anchor(bottom);
    left: calc(anchor(left) + 12px);
    right: calc(anchor(right) + 12px);
    margin: 0;
    padding: 14px 14px 8px;
    border: 0;
    border-radius: 20px;
    background: var(--sheet);
    color: var(--text);
    box-shadow: 0 0 0 1px var(--rule), 0 16px 40px rgba(0, 0, 0, 0.45);
    transform-origin: 50% 0;
    transition: transform 0.25s var(--ease), opacity 0.2s ease, display 0.25s allow-discrete, overlay 0.25s allow-discrete;
  }
  .card:not(:popover-open) {
    opacity: 0;
    transform: translateY(-8px) scale(0.97);
  }
  @starting-style {
    .card:popover-open {
      opacity: 0;
      transform: translateY(-8px) scale(0.97);
    }
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }
  h2 {
    margin: 0;
    font-size: 15px;
    line-height: 20px;
    font-weight: 600;
  }
  p {
    margin: 2px 0 0;
    font-size: 12px;
    line-height: 17px;
    color: var(--muted);
  }
  .head .pill {
    height: 32px;
    padding: 0 14px;
    font-size: 12px;
  }
  .txtbtn {
    margin: 6px 0 0 -10px;
  }
  .txtbtn:hover {
    background: var(--s2);
  }
</style>
