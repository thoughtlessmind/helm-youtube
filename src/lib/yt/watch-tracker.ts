import { storage } from '#imports';
import { locked } from '../locked';
import type { YTContext } from './context';
import { getWatchChannel, type ChannelRef } from './video';
import { getVideo, isAdShowing, miniplayerChannel, onVideoEvent, playerVideoId, watchMetaCurrent } from './player';

/**
 * Measures real watch time: wall-clock seconds while YouTube's main player
 * (on `/watch` or in the miniplayer) is playing AND the tab is visible.
 * Hover/inline previews (home, search) and ads never count.
 *
 *   local:helm:watch-tracker:log      { [YYYY-MM-DD]: DayStats } — last 90 days (the popup reads it)
 *   local:helm:watch-tracker:channels { [channelId]: { name, seconds } } — all time, no cap
 *
 * Flushed every 15 s, when the video changes and on pagehide.
 */

export interface DayStats {
  /** YYYY-MM-DD (local time) */
  date: string;
  totalSeconds: number;
  perChannel: Record<string, { name: string; seconds: number }>;
}

/** Full log keyed by YYYY-MM-DD. */
export type WatchLog = Record<string, DayStats>;
/** All-time seconds per channel id (`UC…` or `@handle`, see lib/yt/video.ts). */
export type ChannelTotals = Record<string, { name: string; seconds: number }>;

export const LOG_KEY = 'local:helm:watch-tracker:log' as const;
export const CHANNELS_KEY = 'local:helm:watch-tracker:channels' as const;
const FLUSH_INTERVAL_MS = 15_000;
const MAX_DAYS = 90;

let pendingSeconds = 0;
/** Channel of the video being watched — may arrive after playback starts. */
let channel: ChannelRef | null = null;
/** Start of the current counting stretch; null while not counting. */
let lastTick: number | null = null;

/** The watch page's channel (null while its metadata still shows the previous video's), else the miniplayer's. */
const currentChannel = () => (watchMetaCurrent() ? getWatchChannel() : miniplayerChannel());

export function isoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function tick(): void {
  if (lastTick === null) return;
  const now = Date.now();
  pendingSeconds += Math.max(0, now - lastTick) / 1000;
  lastTick = now;
}

function stopCounting(): void {
  tick();
  lastTick = null;
}

/** Adds watched seconds to today and to the channel. Exported for tests. */
export async function record(seconds: number, ch: ChannelRef | null): Promise<void> {
  const [logItem, chItem] = await storage.getItems([LOG_KEY, CHANNELS_KEY]);
  const log: WatchLog = logItem.value ?? {};
  const totals: ChannelTotals = chItem.value ?? {};

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - MAX_DAYS);
  const oldest = isoDate(cutoff);
  for (const key of Object.keys(log)) if (key < oldest) delete log[key];

  const date = isoDate();
  const day = (log[date] ??= { date, totalSeconds: 0, perChannel: {} });
  day.totalSeconds += seconds;
  if (ch) {
    for (const map of [day.perChannel, totals]) {
      const entry = (map[ch.id] ??= { name: ch.name, seconds: 0 });
      entry.seconds += seconds;
      if (ch.name) entry.name = ch.name;
    }
  }
  await storage.setItems([
    { key: LOG_KEY, value: log },
    { key: CHANNELS_KEY, value: totals },
  ]);
}

/** Writes pending seconds. Seconds and channel are captured synchronously. */
function flush(unloading = false): void {
  tick();
  if (pendingSeconds <= 0) return;
  const seconds = pendingSeconds;
  const ch = channel;
  pendingSeconds = 0;
  const write = () => record(seconds, ch);
  // Tab closing: no time to wait for a turn.
  void (unloading ? write() : locked(write)).catch((err) => console.error('[helm] watch-tracker: write failed', err));
}

const stop = () => {
  stopCounting();
  flush();
};
const onPageHide = () => {
  stopCounting();
  flush(true);
};

/** Starts tracking; returns stop (flushes and removes every listener). */
export function startTracking(ctx: YTContext): () => void {
  /** Video the counted time belongs to: the watch page's or the miniplayer's, never a hover preview's. */
  let videoId: string | null = null;
  /** Count exactly while that video plays in a visible tab. */
  const sync = () => {
    const id = playerVideoId();
    if (id !== videoId) {
      stop(); // time so far belongs to the previous video's channel
      videoId = id;
      channel = currentChannel();
    } else {
      channel ??= currentChannel(); // watch metadata (channel) renders late
    }
    const video = id ? getVideo() : null;
    const counting = !!video && !video.paused && !document.hidden && !isAdShowing();
    if (counting && lastTick === null) lastTick = Date.now();
    else if (!counting) stopCounting();
  };

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', onPageHide);
  // The miniplayer moves on (queue, autoplay) without a navigation: play catches that.
  const offNav = ctx.navigation.onNavigate(sync);
  // YouTube may swap the <video>; watch metadata (channel) renders late.
  const offChange = ctx.observer.onChange(sync);
  const offPlay = onVideoEvent('play', sync);
  // An ad and the video swap src on one <video>: playing marks either one starting.
  const offPlaying = onVideoEvent('playing', sync);
  const offPause = onVideoEvent('pause', sync);
  const flushTimer = setInterval(() => flush(), FLUSH_INTERVAL_MS);

  sync();

  return () => {
    offPlay();
    offPlaying();
    offPause();
    stop();
    channel = null;
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('pagehide', onPageHide);
    offNav();
    offChange();
    clearInterval(flushTimer);
  };
}

export const logItem = storage.defineItem<WatchLog>(LOG_KEY, { fallback: {} });

// Readers don't flush: a reader reacting to LOG_KEY changes would otherwise write on every
// change it sees. Up to 15 s of this tab's time may be missing — fine for stats.
export const getLog = () => logItem.getValue();

export async function getChannelTotals(): Promise<ChannelTotals> {
  return (await storage.getItem<ChannelTotals>(CHANNELS_KEY)) ?? {};
}
