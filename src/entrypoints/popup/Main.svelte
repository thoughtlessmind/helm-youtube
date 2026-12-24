<script lang="ts">
  import { onMount } from 'svelte';
  import { fmtDuration } from '../../lib/format';
  import { sendToTab, type PlayerState, type TabMessage } from '../../lib/messages';
  import {
    getPlayerTabId,
    getQueue,
    setPlayerTabId,
    thumbUrl,
    upNext,
    watchQueue,
    watchUrl,
    type QueueItem,
  } from '../../lib/queue';
  import type { FeatureId } from '../../lib/feature-catalog';
  import { FEATURE_CONFIG_DEFAULTS, extensionEnabled, getConfig, getFlags, setFlag, setFocus, watchConfig, watchFlags, endFocusIfOver, focusOver, type FeatureFlags } from '../../lib/settings';
  import Mark from './Mark.svelte';
  import NowPlaying from './NowPlaying.svelte';
  import Idle from './Idle.svelte';
  import Paused from './Paused.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import QueueList from './QueueList.svelte';
  import FocusChip from './FocusChip.svelte';
  import ThemeChip from './ThemeChip.svelte';
  import {
    fmtClock,
    fmtMin,
    focusTab,
    getLog,
    minutesOn,
    openYouTube,
    logItem,
    youtubeTabs,
    type Page,
    type WatchLog,
  } from './lib';

  let { go }: { go: (p: Page) => void } = $props();

  interface Playing {
    id: number;
    windowId: number;
    state: PlayerState;
  }

  let loaded = $state(false);
  let queue = $state<QueueItem[]>([]);
  let flags = $state<FeatureFlags>({});
  let enabled = $state(true);
  let themeCfg = $state(FEATURE_CONFIG_DEFAULTS.theme);
  let focusCfg = $state(FEATURE_CONFIG_DEFAULTS['focus-mode']);
  let now = $state(Date.now());
  let limitMin = $state(0);
  let log = $state<WatchLog>({});
  let playerTabId = $state<number | null>(null);
  /** The most recently used YouTube tab, for "Go to tab" when nothing plays. */
  let lastTab = $state.raw<Awaited<ReturnType<typeof youtubeTabs>>[number] | null>(null);
  /** That tab was open before Helm was installed or updated: it needs a reload to pick Helm up. */
  let stale = $state(false);
  /** The tab the card shows: the player tab, else the most recently used tab with a video. */
  let shown = $state<Playing | null>(null);
  /** Another tab that is playing ("Also playing in another tab"). Sticky once shown. */
  let other = $state<Playing | null>(null);

  let polling = false;
  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const [ptab, tabs] = await Promise.all([getPlayerTabId(), youtubeTabs()]);
      const states = await Promise.all(
        tabs.map(async (t) => ({
          id: t.id!,
          windowId: t.windowId,
          state: await sendToTab<PlayerState | null>(t.id!, { type: 'player-state' }),
        })),
      );
      const live = states.filter((t): t is Playing => !!t.state);
      playerTabId = ptab;
      lastTab = tabs[0] ?? null;
      // No answer at all (a tab without a video answers null).
      stale = tabs[0]?.status === 'complete' && states[0].state === undefined;
      shown = live.find((t) => t.id === ptab) ?? live[0] ?? null;
      const rest = live.filter((t) => t.id !== shown?.id);
      other = rest.find((t) => t.id === other?.id) ?? rest.find((t) => !t.state.paused) ?? null;
    } finally {
      polling = false;
      loaded = true;
    }
  }

  onMount(() => {
    const offs = [
      watchQueue((q) => (queue = q)),
      logItem.watch((l) => (log = l)),
      extensionEnabled.watch((on) => (enabled = on)),
      watchFlags((f) => (flags = f)),
      watchConfig('focus-mode', (c) => (focusCfg = c)),
    ];
    void Promise.all([
      getQueue(),
      getFlags(),
      getConfig('watch-time'),
      getConfig('theme'),
      getConfig('focus-mode'),
      getLog(),
      extensionEnabled.getValue(),
    ]).then(([q, f, wt, th, fo, l, on]) => {
      queue = q;
      flags = f;
      limitMin = wt.dailyLimitMinutes;
      themeCfg = th;
      focusCfg = fo;
      log = l;
      enabled = on;
      void poll();
    });
    const timer = setInterval(() => {
      now = Date.now();
      if (flags['focus-mode'] && focusOver(focusCfg)) void endFocusIfOver();
      void poll();
    }, 1000);
    return () => {
      clearInterval(timer);
      offs.forEach((off) => off());
    };
  });

  const queueOn = $derived(!!flags['read-later-queue']);
  const st = $derived(shown?.state ?? null);
  const currentId = $derived(st?.videoId ?? null);
  const nextItem = $derived(queueOn ? (queue.find((i) => !i.playedAt && i.videoId !== currentId) ?? null) : null);
  const pending = $derived(upNext(queue));
  const pendingSec = $derived(pending.reduce((s, i) => s + i.duration, 0));
  const todayMin = $derived(minutesOn(log, new Date()));

  async function control(msg: TabMessage) {
    if (!shown) return;
    await sendToTab(shown.id, msg);
    void poll();
  }

  function toggle(p: Playing) {
    const action = p.state.paused ? 'play' : 'pause';
    p.state.paused = !p.state.paused; // optimistic; the next poll confirms
    void sendToTab(p.id, { type: 'player-control', action }).then(poll);
  }

  function seek(to: number) {
    if (st) st.currentTime = to;
    void control({ type: 'player-seek', to });
  }

  function prev() {
    if (!st) return;
    if (st.currentTime > 3) return seek(0);
    const i = queueOn ? queue.findIndex((q) => q.videoId === currentId) : -1;
    if (i > 0) void playItem(queue[i - 1].videoId);
    else seek(0);
  }

  /** Plays in the tab the card shows (the player tab while it has a video), else the player tab, else a new tab. */
  async function playItem(videoId: string) {
    // The id outlives the player tab leaving YouTube (cleared only on close): don't navigate another site's tab.
    if (playerTabId != null) {
      const tab = await browser.tabs.get(playerTabId).catch(() => null);
      if (!tab?.url?.startsWith('https://www.youtube.com/')) {
        playerTabId = null;
        await setPlayerTabId(null);
      }
    }
    // Not the player tab first: with another tab on the card, Next would start a second video behind it.
    const target = shown?.id ?? playerTabId ?? null;
    if (target == null) return playInNewTab(videoId);
    const handled = await sendToTab(target, { type: 'play-video', videoId });
    if (handled === undefined) {
      try {
        await browser.tabs.update(target, { url: watchUrl(videoId) });
      } catch {
        return playInNewTab(videoId); // the player tab is gone
      }
    }
    await setPlayerTabId(target);
    void poll();
  }

  async function playInNewTab(videoId: string) {
    // Created in the background first: activating it closes the popup, so record it before.
    const tab = await browser.tabs.create({ url: watchUrl(videoId), active: false });
    if (tab.id == null) return;
    await setPlayerTabId(tab.id);
    await focusTab(tab);
  }

  async function resume() {
    enabled = true;
    await extensionEnabled.setValue(true);
  }

  function focus(on: boolean, until = 0) {
    flags['focus-mode'] = on;
    focusCfg.until = until;
    now = Date.now();
    void setFocus(on, until);
  }

  async function setOn(id: FeatureId, on: boolean) {
    flags[id] = on;
    await setFlag(id, on);
  }
</script>

{#snippet queueOff()}
  <section aria-label="Up next" class="q">
    <div class="q-head"><h2>Up next</h2></div>
    <div class="slot">
      <p>The queue is off. Turn it on to line up videos across every YouTube tab.</p>
      <div><button class="pill ghost" onclick={() => setOn('read-later-queue', true)}>Turn on the queue</button></div>
    </div>
  </section>
{/snippet}

{#snippet openIcon()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"></path></svg>
{/snippet}

{#if loaded}
  <div class="page">
    {#if enabled}<h1 class="sr-only">Helm</h1>{/if}
    <header class="top">
      <span class="brand" class:off={!enabled}><Mark /><span>Helm</span></span>
      {#if enabled}
        <FocusChip on={!!flags['focus-mode'] && !focusOver(focusCfg)} cfg={focusCfg} {now} onset={focus} {go} />
        <ThemeChip small bind:on={flags.theme} bind:cfg={themeCfg} />
      {/if}
      <!-- Watch time doesn't count while paused. -->
      {#if enabled && flags['watch-time']}
        <button
          class="time"
          title="Watch time"
          aria-label="Watched today: {fmtMin(todayMin)}{limitMin ? ` of a ${fmtMin(limitMin)} limit` : ''}. Open watch time."
          onclick={() => go('stats')}
        >
          {fmtMin(todayMin)}
          {#if limitMin}
            <span class="mini" aria-hidden="true"><span style:width="{Math.min(100, (todayMin / limitMin) * 100)}%"></span></span>
          {/if}
        </button>
      {/if}
      {#if enabled && flags['video-notes']}
        <button class="ib" aria-label="Notes" title="Notes" onclick={() => go('notes')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V14l-6 6H6.5A1.5 1.5 0 0 1 5 18.5z"></path><path d="M13 20v-4.5a1.5 1.5 0 0 1 1.5-1.5H19"></path><path d="M8.5 8.5h7M8.5 11.5h4"></path></svg>
        </button>
      {/if}
      <button class="ib gear" aria-label="Settings" title="Settings" onclick={() => go('settings')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
      </button>
    </header>

    {#if !enabled}
      <Paused
        {st}
        {pending}
        {flags}
        onToggle={() => shown && toggle(shown)}
        onGoto={() => shown && focusTab(shown)}
        onResume={resume}
      />
    {:else if st && shown}
      <NowPlaying
        {st}
        big={queueOn && !nextItem}
        fromQueue={queue.some((q) => q.videoId === st.videoId)}
        nextLabel={nextItem ? `Next: ${nextItem.title}` : queueOn ? 'Queue finished. YouTube autoplay takes over.' : 'The queue is off'}
        nextDisabled={!nextItem}
        onToggle={() => shown && toggle(shown)}
        onSeek={seek}
        onSeekBy={(by) => {
          st.currentTime = Math.max(0, st.currentTime + by);
          void control({ type: 'player-seek', by });
        }}
        onRate={(rate) => {
          st.rate = rate; // optimistic; the next poll confirms
          void control({ type: 'player-rate', rate });
        }}
        onPrev={prev}
        onNext={() => nextItem && playItem(nextItem.videoId)}
        onGoto={() => shown && focusTab(shown)}
      />

      {#if other}
        {@const o = other}
        <div class="other in" role="group" aria-label="Another YouTube tab">
          <img src={thumbUrl(o.state.videoId)} alt="" />
          <div class="other-text">
            <span class="other-status">{o.state.paused ? 'Paused in another tab' : 'Also playing in another tab'}</span>
            <span class="other-title">{o.state.title}</span>
          </div>
          <button
            class="ib sm"
            aria-label="{o.state.paused ? 'Play' : 'Pause'} the other tab"
            title="{o.state.paused ? 'Play' : 'Pause'} the other tab"
            onclick={() => toggle(o)}
          >
            <PlayIcon paused={o.state.paused} />
          </button>
          <button class="ib sm quiet" aria-label="Go to that tab" title="Go to that tab" onclick={() => focusTab(o)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"></path><path d="M20 4l-9 9"></path><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"></path></svg>
          </button>
        </div>
      {/if}

      {#if queueOn}
        <QueueList bind:items={queue} {st} onPlay={playItem} />
      {:else}
        {@render queueOff()}
      {/if}
    {:else if queueOn && pending.length}
      {@const first = pending[0]}
      <section aria-label="Nothing playing" class="idle">
        <img class="idle-art" src={thumbUrl(first.videoId)} alt="" />
        <div class="np-status">Nothing playing · {pending.length} queued{pendingSec ? `, ${fmtDuration(pendingSec)}` : ''}</div>
        <div class="np-title">{first.title}</div>
        <div class="np-ch">{first.channelName}{first.duration ? ` · ${fmtClock(first.duration)}` : ''}</div>
        <div class="actions">
          <button class="pill" onclick={() => playItem(first.videoId)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor"></path></svg>
            Play queue
          </button>
          <button class="pill ghost" onclick={() => openYouTube()}>Open YouTube{@render openIcon()}</button>
        </div>
      </section>
      {#if pending.length > 1}
        {@const restSec = pendingSec - first.duration}
        <section aria-label="Then" class="q">
          <div class="q-head">
            <h2>Then</h2>
            <span class="q-sub">{pending.length - 1} more{restSec ? ` · ${fmtDuration(restSec)}` : ''}</span>
          </div>
          <ol class="qlist scroll">
            {#each pending.slice(1) as item (item.videoId)}
              <li class="qrow">
                <div class="qthumb">
                  <img src={thumbUrl(item.videoId)} alt="" />
                  {#if item.duration}<span class="dur">{fmtClock(item.duration)}</span>{/if}
                </div>
                <div class="qtext">
                  <div class="qtitle">{item.title}</div>
                  <div class="qsub"><span>{item.channelName}</span></div>
                </div>
              </li>
            {/each}
          </ol>
        </section>
      {/if}
    {:else}
      <Idle {flags} {queue} tab={lastTab} {stale} {go} onPlay={playItem} onToggle={setOn} />
      {#if queueOn}
        <QueueList bind:items={queue} st={null} onPlay={playItem} />
      {/if}
    {/if}
  </div>
{/if}

<style>
  .top {
    anchor-name: --top;
  }
  /* In a crowded row the word wraps to a second line, which is cut off: the mark stays. */
  .brand {
    flex: 1 1 0;
    min-width: 24px;
    height: 24px;
    overflow: hidden;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    line-height: 24px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  /* Paused: the mark loses its color. */
  .brand.off {
    --mk-bg: var(--s3);
    --mk-fg: var(--muted);
  }
  .time {
    min-width: 0;
    white-space: nowrap;
    height: 32px;
    padding: 0 12px;
    border-radius: 999px;
    background: var(--s1);
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 500;
    transition: background-color 0.15s ease;
  }
  .time:hover {
    background: var(--s2);
  }
  .gear:hover svg {
    transform: rotate(60deg);
  }
  /* Gives way first when the row is crowded. */
  .mini {
    /* Not flex-basis: an empty bar would then add nothing to the button's own width. */
    width: 28px;
    min-width: 0;
    height: 4px;
    border-radius: 999px;
    background: var(--s3);
    overflow: hidden;
  }
  .mini span {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 0.4s var(--ease);
  }

  /* Another tab */
  .other {
    margin: 8px 12px 0;
    padding: 6px 4px 6px 8px;
    border-radius: 14px;
    background: var(--s1);
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .other img {
    width: 48px;
    height: 27px;
    border-radius: 5px;
    object-fit: cover;
    flex-shrink: 0;
    background: var(--s3);
  }
  .other-text {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .other-status {
    font-size: 11px;
    line-height: 14px;
    color: var(--muted);
  }
  .other-title {
    font-size: 13px;
    line-height: 18px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .quiet {
    color: var(--muted);
  }

  /* Nothing playing, queue has items */
  .idle {
    padding: 4px 16px 0;
    flex-shrink: 0;
  }
  .idle-art {
    width: 348px;
    height: 196px;
    border-radius: 12px;
    object-fit: cover;
    display: block;
    background: var(--s3);
  }
  .idle .np-title {
    font-size: 16px;
    line-height: 22px;
  }
  .actions {
    display: flex;
    gap: 8px;
    margin-top: 14px;
  }
</style>
