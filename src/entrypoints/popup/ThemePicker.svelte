<script lang="ts">
  import { OFF, THEMES, YOUTUBE, type Mode, type Palette } from '../../features/theme/themes';

  /** Swatch-card radiogroup over `THEMES` in one mode, led by YouTube's own look (id `off`). */
  let {
    mode,
    selected,
    onpick,
    label,
  }: { mode: Mode; selected: string; onpick: (id: string) => void; label: string } = $props();

  type Card = { id: string; name: string; tag: string; p: Palette; font?: string; radius?: number };

  const ROBOTO = 'Roboto, Arial, sans-serif';
  const cards: Card[] = $derived([
    { id: OFF, name: 'YouTube', tag: 'Its own colors', p: YOUTUBE[mode] },
    ...THEMES.map((t) => ({ id: t.id, name: t.name, tag: t.tag, p: t[mode], font: t.font, radius: t.radius })),
  ]);
  // One radio group per picker instance (Settings and the sheet can both be in the DOM).
  const name = `theme-${Math.random().toString(36).slice(2, 8)}`;
</script>

<div class="themes slider" role="radiogroup" aria-label={label}>
  {#each cards as t (t.id)}
    <label class="theme">
      <input type="radio" {name} checked={selected === t.id} onchange={() => onpick(t.id)} />
      <span
        class="swatch"
        aria-hidden="true"
        style:--tr={t.radius == null ? undefined : `${t.radius}px`}
        style:background={t.p.bg}
        style:color={t.p.text}
      >
        <!-- No font = YouTube's Roboto. -->
        <span class="aa" style:font-family={t.font ?? ROBOTO}>Aa<span class="dot" style:background={t.p.accent}></span></span>
        <span class="lines">
          <span class="ln" style:background={t.p.textMuted}></span>
          <span class="ln short" style:background={t.p.additive}></span>
        </span>
      </span>
      <span class="t-name">{t.name}</span>
      <span class="t-tag">{t.tag}</span>
    </label>
  {/each}
</div>

<style>
  .themes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .theme {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 5px 5px 8px;
    border-radius: 14px;
    background: var(--raised);
    font-size: 12px;
    line-height: 16px;
    cursor: pointer;
  }
  .theme:has(input:checked) {
    box-shadow: inset 0 0 0 2px var(--text);
  }
  @supports (anchor-scope: --on) {
    .theme:has(input:checked) {
      box-shadow: none;
    }
    .themes::before {
      z-index: 1;
      border-radius: 14px;
      box-shadow: inset 0 0 0 2px var(--text);
    }
  }
  .theme:has(input:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .theme input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
    margin: 0;
    pointer-events: none;
  }
  .swatch {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 48px;
    padding: 7px 8px;
    /* The theme's own corner radius, scaled to swatch size; unset → YouTube's 12px. */
    border-radius: min(10px, calc(var(--tr, 12px) / 2));
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  .swatch::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.22);
  }
  .aa {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
  }
  .dot {
    width: 9px;
    height: 5px;
    border-radius: 3px;
  }
  .lines {
    display: flex;
    gap: 4px;
  }
  .ln {
    width: 18px;
    height: 3px;
    border-radius: 2px;
  }
  .ln.short {
    width: 10px;
  }
  .t-name,
  .t-tag {
    padding: 0 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .t-name {
    margin-top: 6px;
    font-weight: 600;
  }
  .t-tag {
    font-size: 11px;
    line-height: 14px;
    color: var(--muted);
  }
</style>
