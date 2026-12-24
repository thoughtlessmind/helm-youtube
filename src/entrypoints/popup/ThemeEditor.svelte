<script lang="ts">
  import { activeModes, isNoTheme, slotName, slotPalette, type Mode, type ThemeConfig, type ThemeMode } from '../../features/theme/themes';
  import { untrack } from 'svelte';
  import ThemePicker from './ThemePicker.svelte';

  /**
   * The whole theme setting: Appearance (follow YouTube / force light / force dark), then a theme
   * for each mode. Picking a light theme brings its dark version along until the user picks a
   * different dark one (or turns "Dark follows light" off). `editing` is the slot shown in the grid.
   */
  let {
    value,
    onchange,
    editing = $bindable(),
  }: { value: ThemeConfig; onchange: (next: ThemeConfig) => void; editing?: Mode } = $props();

  // A forced mode opens on its slot; auto on the device's mode (YouTube's default Appearance follows it).
  untrack(() => {
    editing ??= value.mode === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value.mode;
  });
  const slot = $derived(editing ?? 'light');

  const uid = Math.random().toString(36).slice(2, 8);
  const MODES: { id: ThemeMode; label: string; icon: string }[] = [
    { id: 'auto', label: 'Auto', icon: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18' },
    { id: 'light', label: 'Light', icon: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' },
    { id: 'dark', label: 'Dark', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z' },
  ];
  const HINT: Record<ThemeMode, string> = {
    auto: 'Follows YouTube’s own Appearance setting.',
    light: 'YouTube stays light, whatever its own setting.',
    dark: 'YouTube stays dark, whatever its own setting.',
  };
  const SLOTS: { id: Mode; label: string }[] = [
    { id: 'light', label: 'Light mode' },
    { id: 'dark', label: 'Dark mode' },
  ];

  const used = $derived(activeModes(value));
  const set = (patch: Partial<ThemeConfig>) => onchange({ ...value, ...patch });

  function setMode(mode: ThemeMode) {
    if (mode !== 'auto') editing = mode;
    set({ mode });
  }

  function pick(id: string) {
    // Light picks carry a linked dark along; so does a first pick on the Dark tab from no theme at all.
    if (slot === 'light' || (value.linked && isNoTheme(value))) set({ light: id, ...(value.linked ? { dark: id } : {}) });
    // A dark pick that differs from light splits the pair; picking light's own theme rejoins it.
    else set({ dark: id, linked: id === value.light });
  }

  function setLinked(linked: boolean) {
    set(linked ? { linked, dark: value.light } : { linked });
  }

  /** Arrows, Home and End move between the two slot tabs (WAI-ARIA tabs pattern). */
  function tabKeys(e: KeyboardEvent) {
    const to: Mode | undefined =
      e.key === 'Home' ? 'light'
      : e.key === 'End' ? 'dark'
      : e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? (slot === 'light' ? 'dark' : 'light')
      : undefined;
    if (!to) return;
    e.preventDefault();
    editing = to;
    document.getElementById(`${uid}-tab-${editing}`)?.focus();
  }
</script>

<div class="editor">
  <div>
    <span class="olab" id="{uid}-mode">Appearance</span>
    <div class="seg slider" role="group" aria-labelledby="{uid}-mode">
      {#each MODES as m (m.id)}
        <button aria-pressed={value.mode === m.id} onclick={() => setMode(m.id)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d={m.icon} fill={m.id === 'auto' ? undefined : 'none'}></path>
            {#if m.id === 'auto'}<path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"></path>{/if}
          </svg>
          {m.label}
        </button>
      {/each}
    </div>
    <p class="hint">{HINT[value.mode]}</p>
  </div>

  <div>
    <div class="mtabs slider" role="tablist" aria-label="Theme for each mode">
      {#each SLOTS as s (s.id)}
        {@const p = slotPalette(value[s.id], s.id)}
        <button
          id="{uid}-tab-{s.id}"
          class="mtab"
          class:unused={!used.includes(s.id)}
          role="tab"
          aria-selected={slot === s.id}
          aria-controls="{uid}-panel"
          tabindex={slot === s.id ? 0 : -1}
          title={used.includes(s.id) ? undefined : `Not used while Appearance is ${value.mode === 'light' ? 'Light' : 'Dark'}`}
          onclick={() => (editing = s.id)}
          onkeydown={tabKeys}
        >
          <span class="mini" aria-hidden="true" style:background={p.bg} style:color={p.text}>
            Aa<span class="dot" style:background={p.accent}></span>
          </span>
          <span class="stext">
            <span class="slab">{s.label}</span>
            <span class="sname">{slotName(value[s.id])}</span>
          </span>
        </button>
      {/each}
    </div>
    <label class="follow">
      <span class="ftext">
        <span class="fname">Dark follows light</span>
        <span class="fdesc">{value.linked ? 'Each theme’s own dark version.' : 'Pick any theme for dark mode.'}</span>
      </span>
      <input class="sw" type="checkbox" role="switch" checked={value.linked} onchange={(e) => setLinked(e.currentTarget.checked)} />
    </label>
  </div>

  <div id="{uid}-panel" role="tabpanel" aria-labelledby="{uid}-tab-{slot}">
    <ThemePicker
      mode={slot}
      label="{slot === 'light' ? 'Light' : 'Dark'} mode theme"
      selected={value[slot]}
      onpick={pick}
    />
  </div>
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .seg svg {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
  }
  .hint {
    margin: 6px 4px 0;
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
  }

  .mtabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .mtab {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 6px 10px 6px 6px;
    border-radius: 14px;
    background: var(--raised);
    text-align: left;
    transition: opacity 0.15s ease;
  }
  .mtab[aria-selected='true'] {
    box-shadow: inset 0 0 0 2px var(--text);
  }
  @supports (anchor-scope: --on) {
    .mtab[aria-selected='true'] {
      box-shadow: none;
    }
    .mtabs::before {
      z-index: 1;
      border-radius: 14px;
      box-shadow: inset 0 0 0 2px var(--text);
    }
  }
  .mtab.unused:not([aria-selected='true']) {
    opacity: 0.55;
  }
  .mini {
    position: relative;
    flex-shrink: 0;
    width: 40px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    font-family: Roboto, Arial, sans-serif;
  }
  .mini::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.22);
  }
  .dot {
    width: 7px;
    height: 4px;
    border-radius: 2px;
  }
  .stext {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .slab,
  .sname {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .slab {
    font-size: 11px;
    line-height: 14px;
    color: var(--muted);
  }
  .sname {
    font-size: 13px;
    line-height: 18px;
    font-weight: 600;
  }

  .follow {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 10px;
    padding: 0 4px;
    cursor: pointer;
  }
  .ftext {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .fname {
    font-size: 13px;
    line-height: 18px;
  }
  .fdesc {
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
  }
</style>
