import { storage } from '#imports';
import { DEFAULT_THEME, normalizeThemeConfig, type ThemeConfig } from '../features/theme/themes';

/**
 * Per-feature enabled flags live in chrome.storage.sync so they roam
 * across the user's devices. Bulky data (notes, analytics, queue) lives
 * in chrome.storage.local, owned by each feature.
 */
export const FEATURE_DEFAULTS = {
  'hide-shorts': true,
  'hide-playables': true,
  'focus-mode': false,
  'feed-filters': false,
  'customize-grid': false,
  'channel-groups': false,
  'playback-speed': true,
  'sponsorblock': true,
  'read-later-queue': true,
  'auto-dismiss-still-watching': true,
  'volume-boost': false,
  'loop-section': true,
  'video-notes': false,
  'watch-time': true,
  'download-transcript': true,
  'screenshot-current-frame': true,
  'theme': false,
};

export type FeatureFlags = Partial<Record<keyof typeof FEATURE_DEFAULTS, boolean>>;

/**
 * Per-feature config blobs (separate from on/off flag). Each feature
 * owns its own key under `sync:config:<id>`.
 */
export const FEATURE_CONFIG_DEFAULTS = {
  'focus-mode': { homeFeed: true, recommendations: true, comments: false, metadata: false },
  'feed-filters': {
    /** Comma-separated, case-insensitive title substrings. */
    keywords: '',
    /** 0 = no limit. */
    minMinutes: 0,
    maxMinutes: 0,
    hideWatched: true,
  },
  /** Home's chip strip shows YouTube's own topic chips instead of the group switcher. */
  'channel-groups': { youtubeChips: false },
  'customize-grid': { columnsPerRow: 5 },
  /** 1×: a fresh install shouldn't speed every video up; what's on by default is the per-channel memory. */
  'playback-speed': { rate: 1, perChannel: true },
  /** SponsorBlock categories to auto-skip. */
  'sponsorblock': { sponsor: true, selfpromo: true, interaction: true, intro: false, outro: false },
  'read-later-queue': {
    autoAdvance: true,
    panelCollapsed: false,
  },
  'volume-boost': { multiplier: 1.5 },
  /** 0 = no limit. */
  'watch-time': { dailyLimitMinutes: 120 },
  /** `THEMES` ids (or `off`) per YouTube mode, and the Appearance mode; see features/theme/themes.ts. */
  'theme': { mode: 'auto', light: DEFAULT_THEME, dark: DEFAULT_THEME, linked: true } as ThemeConfig,
};

export type FeatureConfig = typeof FEATURE_CONFIG_DEFAULTS;

const cfgKey = (id: keyof FeatureConfig) => `sync:config:${id}` as const;
/** Upgrades an older stored shape (and drops bad values) before defaults fill the gaps. */
const MIGRATE: { [K in keyof FeatureConfig]?: (v: never) => Partial<FeatureConfig[K]> } = {
  'theme': normalizeThemeConfig,
};
/** A stored config in its current shape (still partial; defaults not applied). */
export const migrateConfig = <K extends keyof FeatureConfig>(id: K, v: unknown): Partial<FeatureConfig[K]> | null =>
  v && typeof v === 'object' && MIGRATE[id] ? MIGRATE[id](v as never) : (v as Partial<FeatureConfig[K]> | null);
const withDefaults = <K extends keyof FeatureConfig>(id: K, v: FeatureConfig[K] | null): FeatureConfig[K] => ({
  ...FEATURE_CONFIG_DEFAULTS[id],
  ...migrateConfig(id, v),
});

export const getConfig = async <K extends keyof FeatureConfig>(id: K) =>
  withDefaults(id, await storage.getItem<FeatureConfig[K]>(cfgKey(id)));

/**
 * Read-modify-write updates run one at a time: two quick clicks would otherwise both start from the
 * same stored value, and the second write would undo the first.
 */
let updates: Promise<unknown> = Promise.resolve();
const inTurn = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = updates.then(fn);
  updates = run.catch(() => {});
  return run;
};

/** Merges `patch` into the stored config; resolves to the result. */
export const updateConfig = <K extends keyof FeatureConfig>(id: K, patch: Partial<FeatureConfig[K]>) =>
  inTurn(async () => {
    const next = { ...(await getConfig(id)), ...patch };
    await setConfig(id, next);
    return next;
  });

export const setConfig = <K extends keyof FeatureConfig>(id: K, value: FeatureConfig[K]) =>
  storage.setItem(cfgKey(id), value);

export const watchConfig = <K extends keyof FeatureConfig>(id: K, cb: (value: FeatureConfig[K]) => void) =>
  storage.watch<FeatureConfig[K]>(cfgKey(id), (v) => cb(withDefaults(id, v)));

const FLAGS_KEY = 'sync:featureFlags';

export const getFlags = async (): Promise<FeatureFlags> => ({
  ...FEATURE_DEFAULTS,
  ...(await storage.getItem<FeatureFlags>(FLAGS_KEY)),
});

export const setFlag = (id: keyof FeatureFlags, on: boolean): Promise<void> =>
  inTurn(async () => storage.setItem(FLAGS_KEY, { ...(await getFlags()), [id]: on }));

/** Every switch's state, whenever one changes here or in another Helm page. */
export const watchFlags = (cb: (flags: FeatureFlags) => void): (() => void) =>
  storage.watch<FeatureFlags>(FLAGS_KEY, (f) => cb({ ...FEATURE_DEFAULTS, ...f }));

/** The popup's master switch (kill switch). */
export const extensionEnabled = storage.defineItem<boolean>('sync:extensionEnabled', { fallback: true });

export async function getEnabledFeatures(): Promise<string[]> {
  if (!(await extensionEnabled.getValue())) return [];
  return Object.entries(await getFlags())
    .filter(([, on]) => on)
    .map(([id]) => id);
}

export function watchEnabledFeatures(cb: (ids: string[]) => void): () => void {
  const emit = () => void getEnabledFeatures().then(cb);
  const offs = [storage.watch(FLAGS_KEY, emit), extensionEnabled.watch(emit)];
  return () => offs.forEach((off) => off());
}
