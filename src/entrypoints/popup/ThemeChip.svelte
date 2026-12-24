<script lang="ts">
  import { activeModes, isNoTheme, NO_THEME, slotName, slotPalette, type ThemeConfig } from '../../features/theme/themes';
  import { saveTheme } from './lib';
  import ThemeEditor from './ThemeEditor.svelte';

  /** The `theme` flag and its config, as Main loaded them; editing writes both back. */
  let { on = $bindable(), cfg = $bindable(), small = false }: { on: boolean | undefined; cfg: ThemeConfig; /** Just the swatch. */ small?: boolean } = $props();

  let dialog = $state<HTMLDialogElement>();
  let open = $state(false);
  /** Kept once built, so the sheet still has its content while it slides away. */
  let built = $state(false);
  /** What YouTube shows now: with the flag off (or a config that recolors nothing), its own colors. */
  const active = $derived(!!on && !isNoTheme(cfg));
  const shown = $derived(active ? cfg : NO_THEME);
  const modes = $derived(activeModes(shown));
  const fills = $derived(modes.map((m) => slotPalette(shown[m], m).bg));
  const names = $derived([...new Set(modes.map((m) => slotName(shown[m])))]);
  const label = $derived(active ? names.join(' / ') : 'Theme');
  const MODE_TEXT = { auto: '', light: ', always light', dark: ', always dark' };

  function change(next: ThemeConfig) {
    cfg = next;
    on = saveTheme(next);
  }
</script>

<button
  class="chip"
  class:small
  aria-haspopup="dialog"
  aria-expanded={open}
  aria-label="YouTube theme: {active ? `${label}${MODE_TEXT[shown.mode]}` : 'Off'}. Change theme"
  title={small && active ? `YouTube theme: ${label}` : 'YouTube theme'}
  onclick={() => {
    dialog?.showModal();
    open = built = true;
  }}
>
  <svg viewBox="0 0 16 16" aria-hidden="true">
    {#if active}
      {#if fills.length === 2}
        <path d="M13.657 2.343A8 8 0 0 0 2.343 13.657Z" fill={fills[0]}></path>
        <path d="M13.657 2.343A8 8 0 0 1 2.343 13.657Z" fill={fills[1]}></path>
      {:else}
        <circle cx="8" cy="8" r="8" fill={fills[0]}></circle>
      {/if}
      <circle class="ring" cx="8" cy="8" r="7.5"></circle>
    {:else}
      <g class="none"><circle cx="8" cy="8" r="6.6"></circle><path d="M3.4 12.6L12.6 3.4"></path></g>
    {/if}
  </svg>
  {#if !small}<span class="name">{label}</span>{/if}
</button>

<!-- Modal: the top layer covers the popup; Esc and a scrim click close it, focus returns to the chip. -->
<dialog bind:this={dialog} class="sheet" closedby="any" aria-labelledby="theme-sheet-title" onclose={() => (open = false)}>
  <div class="sheet-head">
    <h2 id="theme-sheet-title">YouTube theme</h2>
    <button class="ib sm quiet" aria-label="Close" title="Close" onclick={() => dialog?.close()}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"></path></svg>
    </button>
  </div>
  {#if built}<ThemeEditor value={shown} onchange={change} />{/if}
</dialog>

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
    transition: background-color 0.15s ease;
  }
  .small {
    width: 32px;
    padding: 0;
    justify-content: center;
  }
  .chip:hover {
    background: var(--s2);
  }
  .name {
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chip svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
  .ring {
    fill: none;
    stroke: currentColor;
    stroke-opacity: 0.28;
  }
  .none {
    fill: none;
    stroke: var(--muted);
    stroke-width: 1.4;
  }

  .sheet {
    width: 100%;
    max-width: none;
    margin: auto 0 0;
    max-height: calc(100% - 24px);
    padding: 4px 16px 16px;
    border: 0;
    border-radius: 20px 20px 0 0;
    background: var(--sheet);
    color: var(--text);
  }
  /* Slides up on open and back down on close. */
  .sheet,
  .sheet::backdrop {
    transition: transform 0.3s var(--ease), opacity 0.3s ease, display 0.3s allow-discrete, overlay 0.3s allow-discrete;
  }
  .sheet:not([open]) {
    transform: translateY(100%);
  }
  .sheet::backdrop {
    background: rgba(0, 0, 0, 0.6);
  }
  .sheet:not([open])::backdrop {
    opacity: 0;
  }
  @starting-style {
    .sheet[open] {
      transform: translateY(100%);
    }
    .sheet[open]::backdrop {
      opacity: 0;
    }
  }
  .sheet-head {
    display: flex;
    align-items: center;
    height: 44px;
  }
  .sheet-head h2 {
    margin: 0 auto 0 0;
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
    letter-spacing: -0.005em;
  }
  .quiet {
    margin-right: -6px;
    color: var(--muted);
  }
</style>
