import type { FeatureId } from '../../lib/feature-catalog';
import { fmtDuration } from '../../lib/format';
import { isNoTheme, type ThemeConfig } from '../../features/theme/themes';
import { setConfig, setFlag } from '../../lib/settings';
import { isoDate, type WatchLog } from '../../lib/yt/watch-tracker';

/** Small helpers shared by the popup pages. */

export { fmtClock } from '../../lib/format';
export { getLog, isoDate, logItem, type WatchLog } from '../../lib/yt/watch-tracker';

/** `settings:<tab>` opens Settings on that tab. */
export type Page = 'main' | 'settings' | `settings:${string}` | 'stats' | 'notes' | 'firstrun';

export const FIRST_RUN_KEY = 'local:helm:first-run-seen' as const;

/** Features to suggest while they're off: first run lists the ones off by default, the idle popup any that are off. */
export const SUGGESTIONS: { id: FeatureId; name: string; desc: string }[] = [
  { id: 'read-later-queue', name: 'Global queue', desc: 'One queue shared by every YouTube tab.' },
  { id: 'watch-time', name: 'Watch time', desc: 'Daily stats with a gentle limit.' },
  { id: 'sponsorblock', name: 'SponsorBlock auto-skip', desc: 'Skips sponsor reads and filler.' },
  { id: 'theme', name: 'YouTube theme', desc: 'Recolor YouTube, light and dark mode each their own.' },
  { id: 'focus-mode', name: 'Focus mode', desc: 'Hides feeds and recommendations.' },
  { id: 'channel-groups', name: 'Channel groups', desc: 'Pick a group on Home to see just its videos.' },
  { id: 'video-notes', name: 'Video notes', desc: 'Keep a private note on any video.' },
];

/** The date `back` days before today (0 = today). */
export function dayAgo(back: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return d;
}

/** Whole minutes watched on `d`. */
export const minutesOn = (log: WatchLog, d: Date) => Math.round((log[isoDate(d)]?.totalSeconds ?? 0) / 60);

/** Minutes watched over the `days` days ending `endBack` days ago (0 = through today). */
export function minutesOver(log: WatchLog, days: number, endBack = 0): number {
  let sum = 0;
  for (let i = endBack; i < endBack + days; i++) sum += minutesOn(log, dayAgo(i));
  return sum;
}

/** Whole minutes: 72 → "1h 12m", 120 → "2h", 48 → "48m". */
export const fmtMin = (min: number) => fmtDuration(min * 60);

/** Every YouTube tab, most recently used first. Host permission gives url/title. */
export async function youtubeTabs() {
  const tabs = await browser.tabs.query({ url: 'https://www.youtube.com/*' });
  return tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
}

export async function focusTab(tab: { id?: number; windowId?: number }) {
  if (tab.id == null) return;
  await browser.tabs.update(tab.id, { active: true });
  if (tab.windowId != null) await browser.windows.update(tab.windowId, { focused: true });
}

/**
 * The theme sheet and first run's writes: the config, then the flag, which is on unless the config
 * recolors nothing (YouTube's own colors in both modes, Appearance Auto). Returns that flag at once,
 * for the caller's UI; the writes finish in the background.
 */
export function saveTheme(cfg: ThemeConfig): boolean {
  const on = !isNoTheme(cfg);
  void (on ? setConfig('theme', cfg) : Promise.resolve()).then(() => setFlag('theme', on));
  return on;
}

/** Opens youtube.com in a new tab. */
export const openYouTube = (active = true) => browser.tabs.create({ url: 'https://www.youtube.com/', active });
