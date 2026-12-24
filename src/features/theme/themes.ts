/**
 * Theme presets for the `theme` feature. Shared by the content script (builds the CSS) and the
 * popup (draws the pickers). Every theme has a light and a dark palette; the user picks one theme
 * for YouTube's light mode and one for its dark mode (the same one unless they split them), and
 * an Appearance mode that follows YouTube's own setting or forces light or dark.
 */

export interface Palette {
  /** Page background (`base-background`). */
  bg: string;
  /** Cards, header, panels (`raised-background`). */
  raised: string;
  /** Dropdowns and popup menus (`menu-background`). */
  menu: string;
  /** Primary text and icons. */
  text: string;
  /** Metadata, captions, inactive icons. */
  textMuted: string;
  /** Dividers and borders. */
  outline: string;
  /** Translucent fill for chips, hover and pressed states; usually rgba of `text`. */
  additive: string;
  /** Links, focus, primary buttons (`call-to-action`); `bg` is the text on it, so they must contrast. */
  accent: string;
}

export type Mode = 'light' | 'dark';
/** `auto` follows YouTube's Appearance setting; `light` / `dark` force that mode. */
export type ThemeMode = 'auto' | Mode;

export interface Theme {
  id: string;
  name: string;
  /** A few words for the picker card. */
  tag: string;
  light: Palette;
  dark: Palette;
  /** CSS font-family stack (system fonts only). Omit to keep YouTube's Roboto. */
  font?: string;
  /** Corner radius in px for thumbnails, chips, buttons, menus. Omit to keep YouTube's. */
  radius?: number;
}

/** A theme slot holds a `THEMES` id, or `off` for YouTube's own colors in that mode. */
export const OFF = 'off';

/** The stored `config:theme` (see FEATURE_CONFIG_DEFAULTS). */
export type ThemeConfig = {
  mode: ThemeMode;
  light: string;
  dark: string;
  /** The dark slot follows whatever is picked for light. */
  linked: boolean;
};

// System fonts only (modernfontstacks.com). Chrome ignores the ui-* keywords, hence the named fallbacks.
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, Cantarell, 'Noto Sans', sans-serif";
const ROUNDED = "ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Quicksand, Comfortaa, Manjari, 'Arial Rounded MT', 'Arial Rounded MT Bold', Calibri, source-sans-pro, sans-serif";
const BOOK = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'URW Palladio L', P052, Georgia, serif";

// Ordered by hue so the grid reads as a spectrum: neutral, cool, green, warm, pink, violet.
export const THEMES: Theme[] = [
  {
    // Crisp white by day, true black for OLED panels by night. YouTube's own font and corners.
    id: 'pure',
    name: 'Pure',
    tag: 'White · OLED black',
    light: {
      bg: '#ffffff', raised: '#f6f6f6', menu: '#ffffff', text: '#000000', textMuted: '#4d4d4d',
      outline: 'rgba(0,0,0,0.14)', additive: 'rgba(0,0,0,0.06)', accent: '#0b57d0',
    },
    dark: {
      bg: '#000000', raised: '#000000', menu: '#121212', text: '#f1f1f1', textMuted: '#aaaaaa',
      outline: 'rgba(255,255,255,0.2)', additive: 'rgba(255,255,255,0.1)', accent: '#3ea6ff',
    },
  },
  {
    // Arctic Ice Studio's Nord: Polar Night / Snow Storm / Frost.
    id: 'nord',
    name: 'Nord',
    tag: 'Arctic slate',
    font: SANS,
    radius: 12,
    light: {
      bg: '#eceff4', raised: '#e5e9f0', menu: '#ffffff', text: '#2e3440', textMuted: '#4c566a',
      outline: 'rgba(46,52,64,0.15)', additive: 'rgba(46,52,64,0.08)', accent: '#476a94',
    },
    dark: {
      bg: '#2e3440', raised: '#353c4a', menu: '#434c5e', text: '#eceff4', textMuted: '#c0c8d6',
      outline: 'rgba(236,239,244,0.15)', additive: 'rgba(236,239,244,0.1)', accent: '#93c9d8',
    },
  },
  {
    // Sea glass and deep water: aqua-tinted paper by day, an abyssal teal night. Soft, round corners.
    id: 'tide',
    name: 'Tide',
    tag: 'Sea glass teal',
    font: SANS,
    radius: 18,
    light: {
      bg: '#f1f7f7', raised: '#e5f0f0', menu: '#ffffff', text: '#0e2a2e', textMuted: '#44656a',
      outline: 'rgba(14,42,46,0.14)', additive: 'rgba(14,42,46,0.07)', accent: '#00717a',
    },
    dark: {
      bg: '#0b1b1f', raised: '#102429', menu: '#173238', text: '#dff1f1', textMuted: '#93b5b8',
      outline: 'rgba(223,241,241,0.14)', additive: 'rgba(223,241,241,0.09)', accent: '#5fd6d6',
    },
  },
  {
    // Sage paper with pine ink; a night canopy with moss-lit links.
    id: 'forest',
    name: 'Forest',
    tag: 'Sage and pine',
    font: SANS,
    radius: 8,
    light: {
      bg: '#f2f4ee', raised: '#e8ece2', menu: '#ffffff', text: '#1d2a21', textMuted: '#4d5e51',
      outline: 'rgba(29,42,33,0.15)', additive: 'rgba(29,42,33,0.07)', accent: '#2d6a45',
    },
    dark: {
      bg: '#111914', raised: '#17211a', menu: '#223027', text: '#e2ebe3', textMuted: '#a1b3a5',
      outline: 'rgba(226,235,227,0.14)', additive: 'rgba(226,235,227,0.09)', accent: '#7fc79b',
    },
  },
  {
    // A paperback: cream stock and brown ink by day; reading by lamplight, amber on umber, at night.
    id: 'paper',
    name: 'Paper',
    tag: 'Book serif, sepia',
    font: BOOK,
    radius: 4,
    light: {
      bg: '#f4ecd8', raised: '#ece1c6', menu: '#fbf6ea', text: '#3b2e20', textMuted: '#69573f',
      outline: 'rgba(59,46,32,0.16)', additive: 'rgba(59,46,32,0.08)', accent: '#8a4a1c',
    },
    dark: {
      bg: '#1c1814', raised: '#231e19', menu: '#2e2721', text: '#ece2cf', textMuted: '#b3a48b',
      outline: 'rgba(236,226,207,0.14)', additive: 'rgba(236,226,207,0.08)', accent: '#e0a46a',
    },
  },
  {
    // Warm stone and graphite with a glowing-coal orange.
    id: 'ember',
    name: 'Ember',
    tag: 'Graphite, coal glow',
    font: SANS,
    radius: 10,
    light: {
      bg: '#f7f5f2', raised: '#efebe6', menu: '#ffffff', text: '#26211d', textMuted: '#5f554c',
      outline: 'rgba(38,33,29,0.14)', additive: 'rgba(38,33,29,0.07)', accent: '#b2440f',
    },
    dark: {
      bg: '#171513', raised: '#1f1c19', menu: '#2a2622', text: '#efe9e3', textMuted: '#b0a69c',
      outline: 'rgba(239,233,227,0.14)', additive: 'rgba(239,233,227,0.09)', accent: '#ff9a5c',
    },
  },
  {
    // Blush paper and wine ink by day; a plum-black evening with petal-pink links.
    id: 'rose',
    name: 'Rosé',
    tag: 'Blush, rounded type',
    font: ROUNDED,
    radius: 16,
    light: {
      bg: '#fbf4f5', raised: '#f5e8eb', menu: '#ffffff', text: '#3a2229', textMuted: '#74515c',
      outline: 'rgba(58,34,41,0.14)', additive: 'rgba(58,34,41,0.07)', accent: '#a8336a',
    },
    dark: {
      bg: '#1d1418', raised: '#251a1f', menu: '#33242b', text: '#f7e6ec', textMuted: '#c8a7b3',
      outline: 'rgba(247,230,236,0.15)', additive: 'rgba(247,230,236,0.1)', accent: '#f2a2c0',
    },
  },
  {
    // Lilac morning, indigo midnight, a violet accent.
    id: 'iris',
    name: 'Iris',
    tag: 'Lilac and indigo',
    font: SANS,
    radius: 14,
    light: {
      bg: '#f6f4fb', raised: '#eeeaf7', menu: '#ffffff', text: '#231d3a', textMuted: '#5b5275',
      outline: 'rgba(35,29,58,0.14)', additive: 'rgba(35,29,58,0.07)', accent: '#5b3fc4',
    },
    dark: {
      bg: '#15121f', raised: '#1c1829', menu: '#282239', text: '#ebe7f7', textMuted: '#aea6c6',
      outline: 'rgba(235,231,247,0.14)', additive: 'rgba(235,231,247,0.09)', accent: '#b6a2ff',
    },
  },
];

/** YouTube's own look, for the `off` card and previews. */
export const YOUTUBE: Record<Mode, Palette> = {
  light: {
    bg: '#ffffff', raised: '#ffffff', menu: '#ffffff', text: '#0f0f0f', textMuted: '#606060',
    outline: 'rgba(0,0,0,0.1)', additive: 'rgba(0,0,0,0.05)', accent: '#065fd4',
  },
  dark: {
    bg: '#0f0f0f', raised: '#0f0f0f', menu: '#282828', text: '#f1f1f1', textMuted: '#aaaaaa',
    outline: 'rgba(255,255,255,0.2)', additive: 'rgba(255,255,255,0.1)', accent: '#3ea6ff',
  },
};

/** A theme's look (or YouTube's own) in `mode`, for the popup's miniature YouTube. */
export const lookOf = (id: string, mode: Mode) => {
  const t = slotTheme(id);
  return { ...(t?.[mode] ?? YOUTUBE[mode]), font: t?.font ?? 'Roboto, Arial, sans-serif', radius: t?.radius ?? 12 };
};
export type Look = ReturnType<typeof lookOf>;

/** What a fresh install starts on, and what an unknown id reads as. */
export const DEFAULT_THEME = 'nord';

export const themeById = (id: string): Theme =>
  THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;

/** A slot's theme; null = YouTube's own colors. */
export const slotTheme = (id: string): Theme | null => (id === OFF ? null : themeById(id));

/** Recolors nothing: YouTube's own colors in both modes, following its Appearance. */
export const NO_THEME: ThemeConfig = { mode: 'auto', light: OFF, dark: OFF, linked: true };
export const isNoTheme = (c: ThemeConfig) => c.mode === 'auto' && c.light === OFF && c.dark === OFF;

/** The modes YouTube can show under `c`: both for auto, else just the forced one. */
export const activeModes = (c: ThemeConfig): Mode[] => (c.mode === 'auto' ? ['light', 'dark'] : [c.mode]);

/** The theme name shown for a slot. */
export const slotName = (id: string) => (id === OFF ? 'YouTube' : themeById(id).name);

/** The palette drawn for a slot. */
export const slotPalette = (id: string, mode: Mode): Palette => slotTheme(id)?.[mode] ?? YOUTUBE[mode];

/**
 * Helm 1.0 stored one `preset`, and some presets were light-only or dark-only (they forced that
 * mode). Retired presets map to their closest successor.
 */
const LEGACY: Record<string, { id: string; mode?: Mode }> = {
  sepia: { id: 'paper', mode: 'light' },
  oled: { id: 'pure', mode: 'dark' },
  terminal: { id: 'forest', mode: 'dark' },
  solarized: { id: 'tide' },
};

/** A slot id the pickers can show: `off`, a `THEMES` id, or else the default. */
const knownSlot = (id: unknown) =>
  id === OFF || THEMES.some((t) => t.id === id) ? (id as string) : DEFAULT_THEME;

/**
 * Reads a stored `config:theme`: upgrades the 1.0 `{ preset }` shape, and maps ids that no longer
 * (or never did) name a theme to the default, so the page and the pickers agree on what's applied.
 * Runs on every read (getConfig / watchConfig) and on backup import.
 */
export function normalizeThemeConfig(v: Partial<ThemeConfig> & { preset?: string }): Partial<ThemeConfig> {
  const { preset, ...out } = v;
  if (preset !== undefined && out.light === undefined) {
    const old = LEGACY[preset] ?? { id: preset };
    Object.assign(out, { mode: old.mode ?? 'auto', light: old.id, dark: old.id, linked: true });
  }
  if (out.mode !== undefined && !['auto', 'light', 'dark'].includes(out.mode)) delete out.mode;
  if (out.light !== undefined) out.light = knownSlot(out.light);
  if (out.dark !== undefined) out.dark = knownSlot(out.dark);
  return out;
}
