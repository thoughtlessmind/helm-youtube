<script lang="ts">
  import type { CatalogEntry } from '../../lib/feature-catalog';

  /** A feature as a picture button: lit while on. */
  let { f, on, onclick, onpoint }: { f: CatalogEntry; on: boolean; onclick: () => void; onpoint?: () => void } = $props();
</script>

<button class="tile" class:on role="switch" aria-checked={on} title={f.desc} {onclick} onpointerenter={onpoint} onfocus={onpoint}>
  <span class="cue">
    <svg class="draw" class:on viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={f.icon} pathLength="1"></path></svg>
    <span class="knob" aria-hidden="true"></span>
  </span>
  <span class="name">{f.name}</span>
</button>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    padding: 12px;
    border-radius: 16px;
    background: var(--s1);
    color: var(--muted);
    text-align: left;
    transition: background-color 0.15s ease, color 0.15s ease, transform 0.35s var(--spring);
  }
  .tile:hover {
    background: var(--s2);
  }
  .tile:active {
    transform: scale(0.97);
  }
  .tile.on {
    background: var(--s3);
    color: var(--text);
  }
  .cue {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  svg {
    width: 22px;
    height: 22px;
  }
  .knob {
    position: relative;
    width: 28px;
    height: 16px;
    border-radius: 999px;
    background: var(--sw-off);
    transition: background-color 0.15s ease;
  }
  .knob::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--knob-off);
    transition: transform 0.4s var(--spring), background-color 0.15s ease;
  }
  .on .knob {
    background: var(--ctl);
  }
  .on .knob::after {
    transform: translateX(12px);
    background: var(--ctl-on);
  }
  .name {
    font-size: 13px;
    line-height: 18px;
    font-weight: 600;
  }
</style>
