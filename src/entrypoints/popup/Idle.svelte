<script lang="ts">
  import { ALL_FEATURES, type FeatureId } from '../../lib/feature-catalog';
  import { thumbUrl, type QueueItem } from '../../lib/queue';
  import type { FeatureFlags } from '../../lib/settings';
  import { TILES, fmtClock, focusTab, openYouTube, type Page } from './lib';
  import Tile from './Tile.svelte';

  /** Nothing playing: a way to YouTube, the main switches, the keys. The same every time. */

  let {
    flags,
    queue,
    tab,
    stale,
    go,
    onPlay,
    onToggle,
  }: {
    flags: FeatureFlags;
    queue: QueueItem[];
    /** The most recently used YouTube tab, if any. */
    tab: { id?: number; windowId?: number; url?: string; title?: string } | null;
    /** The tab runs without Helm until it is reloaded. */
    stale: boolean;
    go: (p: Page) => void;
    onPlay: (videoId: string) => void;
    onToggle: (id: FeatureId, on: boolean) => void;
  } = $props();

  /** Where the tab is, in the words of YouTube's own page titles. */
  const place = $derived.by(() => {
    if (!tab) return '';
    const u = new URL(tab.url ?? 'https://www.youtube.com/');
    if (u.pathname === '/') return 'Home';
    const q = u.searchParams.get('search_query');
    if (q) return `Search: ${q}`;
    return tab.title?.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '') || 'YouTube';
  });

  const KEYS: { id: FeatureId; caps: string[]; text: string }[] = [
    { id: 'read-later-queue', caps: ['Q'], text: 'Queue' },
    { id: 'screenshot-current-frame', caps: ['S'], text: 'Save frame' },
    { id: 'loop-section', caps: ['[', ']'], text: 'Loop' },
  ];
  const keys = $derived(KEYS.filter((k) => flags[k.id]));

  const watched = $derived(
    flags['read-later-queue']
      ? queue
          .filter((i) => i.playedAt)
          .sort((a, b) => b.playedAt! - a.playedAt!)
          .slice(0, 3)
      : [],
  );
  const playedAt = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  function reload() {
    if (tab?.id == null) return;
    void browser.tabs.reload(tab.id);
    void focusTab(tab);
  }
</script>

{#snippet chevron()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"></path></svg>
{/snippet}

{#if tab}
  <section aria-label="Nothing playing" class="st">
    <div class="st-text">
      <span class="lab">Nothing playing</span>
      <h2>YouTube is open on {place}</h2>
    </div>
    {#if stale}
      <button class="pill" onclick={reload}>Reload to start Helm</button>
    {:else}
    <button class="pill" onclick={() => focusTab(tab)}>
      Go to tab
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"></path><path d="M20 4l-9 9"></path><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"></path></svg>
    </button>
    {/if}
  </section>
{:else}
  <section aria-label="Nothing playing" class="empty">
    <span class="lab">Nothing playing</span>
    <h2>No YouTube tab is open</h2>
    <button class="pill" onclick={() => openYouTube()}>
      Open YouTube
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"></path></svg>
    </button>
  </section>
{/if}

<div class="scroll more">
  <div class="tiles" role="group" aria-label="Features">
    {#each TILES as f (f.id)}
      <Tile {f} on={!!flags[f.id]} onclick={() => onToggle(f.id, !flags[f.id])} />
    {/each}
  </div>
  <button class="txtbtn all" onclick={() => go('settings')}>All {ALL_FEATURES.length} features{@render chevron()}</button>
  {#if keys.length}
    <section class="keys" aria-label="Keys on any video">
      {#each keys as k (k.caps.join())}
        <span class="key">{#each k.caps as c (c)}<kbd class="kbd">{c}</kbd>{/each}{k.text}</span>
      {/each}
    </section>
  {/if}
  {#if watched.length}
    <section aria-labelledby="watched-h">
      <h2 id="watched-h" class="sh">Watched from your queue</h2>
      <ul>
        {#each watched as w (w.videoId)}
          <li class="wrow">
            <div class="qthumb">
              <img src={thumbUrl(w.videoId)} alt="" />
              {#if w.duration}<span class="dur">{fmtClock(w.duration)}</span>{/if}
            </div>
            <div class="qtext">
              <div class="qtitle">{w.title}</div>
              <div class="qsub"><span>{w.channelName} · {playedAt(w.playedAt!)}</span></div>
            </div>
            <button class="ib sm quiet" aria-label="Play again: {w.title}" title="Play again" onclick={() => onPlay(w.videoId)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"></path><path d="M3.5 4v4.5H8"></path><path d="M10 8.8v6.4l5.2-3.2z" fill="currentColor" stroke="none"></path></svg>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

<style>
  /* Status: a YouTube tab to go back to, else open one. */
  .st,
  .empty {
    margin: 0 12px;
    border-radius: 20px;
    background: var(--s1);
    flex-shrink: 0;
  }
  .st {
    padding: 14px 14px 14px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .st-text {
    flex-grow: 1;
    min-width: 0;
  }
  .empty {
    padding: 16px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  h2 {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  .st h2,
  .empty h2 {
    margin-top: 2px;
    font-size: 15px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .empty h2 {
    margin: 4px 0 14px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .more {
    margin-bottom: 10px;
    padding: 10px 0 4px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding: 0 12px;
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    padding: 8px 16px 12px;
  }
  .key {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted);
  }
  .key .kbd {
    margin: 0;
  }
  .sh {
    padding: 0 16px 2px;
  }
  .wrow {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 48px;
    padding: 0 8px 0 16px;
  }
  .quiet {
    color: var(--muted);
  }
  .all {
    margin: 8px 0 0 14px;
  }
</style>
