<script lang="ts">
  import { onMount } from 'svelte';
  import { activeModes, isNoTheme, lookOf, NO_THEME, OFF, slotPalette, THEMES, type Mode, type ThemeConfig } from '../../features/theme/themes';
  import { ALL_FEATURES, type FeatureId } from '../../lib/feature-catalog';
  import { FEATURE_CONFIG_DEFAULTS, getConfig, getFlags, setFlag, watchFlags, type FeatureFlags } from '../../lib/settings';
  import { saveTheme, TILES } from './lib';
  import Mark from './Mark.svelte';
  import Preview, { SCENE, type Scene } from './Preview.svelte';
  import Tile from './Tile.svelte';

  /**
   * First-time setup, a full page: a welcome that plays what Helm does on a miniature YouTube, then
   * one screen of choices with the same miniature reacting to each. Every choice saves at once, so
   * both screens can go straight to YouTube.
   */

  let step = $state<'welcome' | 'choose'>('welcome');
  let heading = $state<HTMLElement>();
  const device: Mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Welcome: a short demo, played through once ----
  const DEMO: { id: FeatureId; label: string }[] = [
    { id: 'hide-shorts', label: 'Shorts, gone' },
    { id: 'sponsorblock', label: 'Sponsors, skipped' },
    { id: 'read-later-queue', label: 'One queue for every tab' },
    { id: 'theme', label: 'Your colors' },
  ];
  let at = $state(0);
  /** The current part's "after": each one starts as plain YouTube for a beat. */
  let after = $state(still);
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stopDemo = () => timers.forEach(clearTimeout);
  function play(i: number, onward = false) {
    stopDemo();
    at = i;
    after = still;
    timers = [setTimeout(() => (after = true), 900)];
    if (onward && i < DEMO.length - 1) timers.push(setTimeout(() => play(i + 1, true), 3600));
  }
  const demoFlags = $derived<FeatureFlags>(
    Object.fromEntries(DEMO.filter((_, i) => i < at || (i === at && after)).map((d) => [d.id, true])),
  );

  // ---- Choices ----
  let flags = $state<FeatureFlags>({});
  let cfg = $state<ThemeConfig>(FEATURE_CONFIG_DEFAULTS.theme);
  let ready = $state(false);
  let scene = $state<Scene>('home');
  let hot = $state<FeatureId | null>(null);
  /** Helm's icon is on the toolbar; null while unknown. */
  let pinned = $state<boolean | null>(null);

  const theme = $derived(flags.theme ? cfg : NO_THEME);
  const mode = $derived<Mode>(theme.mode === 'auto' ? device : theme.mode);
  /** The one theme in use; '' when light and dark have different ones (set in the popup). */
  const picked = $derived(new Set(activeModes(theme).map((m) => theme[m])).size === 1 ? theme[mode] : '');
  const LOOKS = [{ id: OFF, name: 'YouTube' }, ...THEMES.map((t) => ({ id: t.id, name: t.name }))];

  function point(id: FeatureId) {
    hot = id;
    scene = SCENE[id] ?? scene;
  }

  function toggle(id: FeatureId) {
    point(id);
    flags[id] = !flags[id];
    void setFlag(id, !!flags[id]);
  }

  function pickLook(id: string) {
    hot = null;
    cfg = { ...theme, light: id, dark: id, linked: true };
    flags.theme = !isNoTheme(cfg);
    saveTheme(cfg);
  }

  function choose() {
    stopDemo();
    step = 'choose';
    requestAnimationFrame(() => heading?.focus());
  }

  const openYouTube = () => location.assign('https://www.youtube.com/');
  function allSettings() {
    location.hash = '#settings';
    location.reload();
  }

  onMount(() => {
    document.title = 'Set up Helm';
    void Promise.all([getFlags(), getConfig('theme')]).then(([f, t]) => {
      flags = f;
      cfg = t;
      ready = true;
    });
    if (still) play(0);
    else play(0, true);
    // No event before Chrome 130, and pinning happens in the browser's own menu: look while this page is open.
    const look = async () => {
      if (!document.hidden) pinned = (await browser.action.getUserSettings()).isOnToolbar ?? null;
    };
    void look();
    const timer = setInterval(look, 1000);
    const off = watchFlags((f) => (flags = f));
    return () => {
      stopDemo();
      clearInterval(timer);
      off();
    };
  });
</script>

{#snippet arrow()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>
{/snippet}

<main class="wrap">
  <div class="cols">
    {#if step === 'welcome'}
      <section class="side">
        <div class="brand"><Mark size={36} /><span>Helm</span></div>
        <h1>Welcome. YouTube just got better.</h1>
        <ul class="demo">
          {#each DEMO as d, i (d.id)}
            <li>
              <button class:now={i === at} aria-pressed={i === at} onclick={() => play(i)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ALL_FEATURES.find((f) => f.id === d.id)!.icon}></path></svg>
                {d.label}
              </button>
            </li>
          {/each}
        </ul>
        <div class="go">
          <button class="pill big" onclick={choose}>Make it yours{@render arrow()}</button>
          <button class="pill ghost big" onclick={openYouTube}>Use it as is</button>
        </div>
      </section>
      <div class="view">
        <Preview
          flags={demoFlags}
          look={lookOf(DEMO[at].id === 'theme' && after ? 'tide' : OFF, device)}
          scene={SCENE[DEMO[at].id] ?? 'home'}
          hot={DEMO[at].id}
        />
      </div>
    {:else}
      <section class="side">
        <div class="brand small"><Mark size={24} /><span class="badge">First-time setup</span></div>
        <h1 bind:this={heading} tabindex="-1">Tap what you want</h1>
        {#if ready}
          <div class="tiles" role="group" aria-label="Features">
            {#each TILES as f (f.id)}
              <Tile {f} on={!!flags[f.id]} onclick={() => toggle(f.id)} onpoint={() => point(f.id)} />
            {/each}
          </div>
          <div class="looks" role="radiogroup" aria-label="Colors">
            {#each LOOKS as l (l.id)}
              <label class="look">
                <input class="sr-only" type="radio" name="look" checked={picked === l.id} onchange={() => pickLook(l.id)} />
                <span class="dot" style:--a={slotPalette(l.id, mode).bg} style:--b={slotPalette(l.id, mode).accent}></span>
                <span class="lname">{l.name}</span>
              </label>
            {/each}
          </div>
        {/if}
        <div class="go">
          <button class="pill big" onclick={openYouTube}>Open YouTube{@render arrow()}</button>
          <button class="txtbtn" onclick={allSettings}>All {ALL_FEATURES.length} features</button>
        </div>
      </section>
      <div class="view">
        <Preview {flags} look={lookOf(theme[mode], mode)} {scene} {hot} />
        {#if pinned !== null}
          <!-- Where to change all this later, drawn as the browser's toolbar. -->
          <div class="pin" class:done={pinned}>
            <span class="tools" aria-hidden="true">
              <span class="addr"></span>
              {#if pinned}
                <span class="spot"><Mark size={22} /></span>
              {:else}
                <span class="spot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10 4a2 2 0 0 1 4 0v2h4v4h-1.5a2 2 0 0 0 0 4H18v5H6v-5H4.5a2 2 0 0 1 0-4H6V6h4z"></path></svg></span>
                <svg class="to" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"></path></svg>
                <Mark size={22} />
                <svg class="thumb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"></path></svg>
              {/if}
            </span>
            <span role="status">{pinned ? 'Change anything here, any time' : 'Pin Helm to change this any time'}</span>
          </div>
        {/if}
      </div>
    {/if}
  </div>
</main>

<style>
  .wrap {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 32px clamp(20px, 5vw, 72px);
  }
  .cols {
    width: 100%;
    max-width: 1240px;
    display: grid;
    grid-template-columns: minmax(340px, 400px) minmax(0, 1fr);
    align-items: center;
    gap: clamp(28px, 5vw, 72px);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .badge {
    padding: 0 10px;
    border-radius: 999px;
    background: var(--s2);
    font-size: 12px;
    line-height: 24px;
    letter-spacing: 0;
  }
  h1 {
    margin: 20px 0 24px;
    font-size: 34px;
    line-height: 40px;
    font-weight: 600;
    letter-spacing: -0.025em;
    text-wrap: balance;
    outline: none;
  }
  .small + h1 {
    margin: 14px 0 18px;
    font-size: 28px;
    line-height: 34px;
  }

  .demo {
    list-style: none;
    margin: 0 0 0 -12px;
    padding: 0;
  }
  .demo button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border-radius: 14px;
    color: var(--faint);
    font-size: 16px;
    font-weight: 500;
    line-height: 24px;
    text-align: left;
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  .demo button:hover {
    color: var(--text);
  }
  .demo .now {
    background: var(--s2);
    color: var(--text);
  }
  .demo svg {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
  }

  .go {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 28px;
  }
  .big {
    height: 46px;
    padding: 0 22px;
    font-size: 15px;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .looks {
    display: grid;
    grid-template-columns: repeat(9, minmax(0, 1fr));
    gap: 4px;
    margin-top: 20px;
  }
  .look {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: var(--muted);
    font-size: 11px;
    line-height: 14px;
    cursor: pointer;
  }
  .dot {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--a) 58%, var(--b) 58%);
    box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.4);
    transition: transform 0.15s ease;
  }
  .look:hover .dot {
    transform: scale(1.08);
  }
  .look:has(input:checked) {
    color: var(--text);
    font-weight: 600;
  }
  .look:has(input:checked) .dot {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
  .look:has(input:focus-visible) .dot {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .view {
    min-width: 0;
  }
  .pin {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 14px;
    margin-top: 20px;
    color: var(--muted);
    font-size: 13px;
  }
  .tools {
    order: 1;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 40px;
    padding: 0 12px 0 8px;
    border-radius: 12px;
    background: var(--s1);
    color: var(--text);
  }
  .addr {
    width: 72px;
    height: 20px;
    margin-right: 4px;
    border-radius: 999px;
    background: var(--s3);
  }
  .tools svg {
    width: 20px;
    height: 20px;
  }
  .tools .to,
  .tools .thumb {
    width: 16px;
    height: 16px;
    color: var(--muted);
  }
  .spot {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--s3);
  }

  @media (max-width: 860px) {
    .wrap {
      place-items: start center;
      padding: 20px 16px;
    }
    .cols {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
      max-width: 560px;
    }
    /* The picture first: it says what the page is about. */
    .view {
      order: -1;
    }
    /* The way out stays in reach. */
    .go {
      position: sticky;
      bottom: 0;
      margin-top: 16px;
      padding: 12px 0;
      background: var(--bg);
    }
    h1 {
      font-size: 28px;
      line-height: 34px;
    }
  }
</style>
