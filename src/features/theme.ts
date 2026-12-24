import type { Feature } from '../lib/features';
import { getConfig, watchConfig } from '../lib/settings';
import { addStyle } from '../lib/yt/ui';
import { slotTheme, type Mode, type Palette, type Theme, type ThemeMode } from './theme/themes';

/**
 * Recolor YouTube with one `THEMES` preset for its light mode and one for its dark mode (or YouTube's
 * own colors for either). YouTube colors come from two layers:
 * - `--yt-sys-color-baseline--*` tokens, read by older components and by our own UI;
 * - hashed `--t<16 hex>` vars, read by newer components. They hold raw colors, not var() refs,
 *   so each one is pointed at the token whose light|dark value pair it shares.
 * Appearance `auto` scopes each palette to YouTube's own mode (`html[dark]` or not). A forced mode
 * never sets `html[dark]`: YouTube hard-reloads (`themeRefresh=1`) on the next navigation when that
 * disagrees with its saved Appearance. Instead it writes the whole var set of the forced mode.
 * `[dark]` / `[light]` islands inside the page are themed too.
 */

const SYS = '--yt-sys-color-baseline--';
const HASHED = /^--t[0-9a-f]{16}$/;

const mix = (a: string, pct: number, b = 'transparent') => `color-mix(in srgb, ${a} ${pct}%, ${b})`;

/** The palette's value for each mode-dependent token YouTube's surfaces read. */
const tokens = (p: Palette): Record<string, string> => ({
  'base-background': p.bg,
  'raised-background': p.raised,
  'menu-background': p.menu,
  'surface-container': p.raised,
  'frosted-glass-desktop': mix(p.bg, 90),
  'text-primary': p.text,
  'text-secondary': p.textMuted,
  'text-disabled': mix(p.textMuted, 60, p.bg),
  'text-primary-inverse': p.bg,
  'text-secondary-inverse': mix(p.bg, 70, p.text),
  'inverted-background': p.text,
  'inverted-background-hover': mix(p.text, 80, p.bg),
  'mono-filled-hover': mix(p.text, 85, p.bg),
  'outline': p.outline,
  'outline-opaque': mix(p.text, 15, p.bg),
  'additive-background': p.additive,
  'tonal-background': p.additive,
  'button-chip-background-hover': mix(p.text, 18),
  'mono-tonal-hover': mix(p.text, 18),
  'state-mono-standard-hovered': mix(p.text, 5),
  'state-mono-standard-pressed': mix(p.text, 10),
  'call-to-action': p.accent,
  'call-to-action-hover': mix(p.accent, 85, p.text),
  'call-to-action-inverse': p.bg, // toast/link text on `inverted-background` (= text)
  'suggested-action': mix(p.accent, 18, p.bg),
  'suggested-action-hover': mix(p.accent, 28, p.bg),
  'touch-response': p.text,
  'wordmark-text': p.text,
  'icon-active-other': p.text,
  'scrim-background-gradient-1': mix(p.bg, 0),
  'scrim-background-gradient-2': mix(p.bg, 30),
  'scrim-background-gradient-3': mix(p.bg, 60),
  'scrim-background-gradient-4': mix(p.bg, 90),
  'scrim-background-gradient-5': p.bg,
});

/** The tokens a palette sets, by name. */
const TOKEN_NAMES = Object.keys(tokens({ bg: '', raised: '', menu: '', text: '', textMuted: '', outline: '', additive: '', accent: '' }));

/** Every custom property as seen by an element carrying YouTube's `[light]` / `[dark]` scope. */
function readVars(mode: 'light' | 'dark'): Map<string, string> {
  const probe = document.createElement('i');
  probe.setAttribute(mode, '');
  probe.hidden = true;
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const vars = new Map<string, string>();
  for (const name of cs) if (name.startsWith('--')) vars.set(name, cs.getPropertyValue(name).trim());
  probe.remove();
  return vars;
}

/** Corners YouTube draws at its card/chip/button radius. Avatars and round icon buttons keep theirs. */
const ROUNDED = [
  'yt-thumbnail-view-model',
  'ytd-thumbnail #thumbnail',
  '.shortsLockupViewModelHostThumbnailParentContainer',
  'ytd-watch-flexy:not([theater]):not([fullscreen]) #ytd-player',
  'ytd-watch-metadata #description',
  'ytd-live-chat-frame#chat',
  '.ytSearchboxComponentSuggestionsContainer',
  'ytd-menu-popup-renderer',
  'ytd-multi-page-menu-renderer',
  '.ytChipShapeChip',
  'yt-chip-cloud-chip-renderer',
  // Rim light over the whole like | dislike pair; the ones inside single buttons inherit their corners.
  '.ytSegmentedLikeDislikeButtonViewModelLightShape',
  '.ytSegmentedLikeDislikeButtonViewModelLightShape *',
  '.ytSpecButtonShapeNextHost:not(.ytSpecButtonShapeNextIconButton,.ytSpecButtonShapeNextIconOnlyDefault,.ytSpecButtonShapeNextSegmentedStart,.ytSpecButtonShapeNextSegmentedEnd)',
  '.yt-spec-button-shape-next:not(.yt-spec-button-shape-next--icon-button,.yt-spec-button-shape-next--segmented-start,.yt-spec-button-shape-next--segmented-end)',
];
/** Joined pairs (like | dislike): only their outer corners round. */
const SEG_START = '.ytSpecButtonShapeNextSegmentedStart,.yt-spec-button-shape-next--segmented-start';
const SEG_END = '.ytSpecButtonShapeNextSegmentedEnd,.yt-spec-button-shape-next--segmented-end';

/** `sel` under each of `scopes`, as one selector list. */
const under = (scopes: string[], sel: string) => scopes.map((s) => `${s} ${sel}`).join(',');

/**
 * Corner rules under `scopes` (`html`, or one YouTube mode's page and islands). Each ROUNDED selector
 * is prefixed on its own, not wrapped in :is(), which would lift them all to the most specific one
 * and outrank the segmented-pair rules below. --ytp-radius reaches lib/yt/ui.ts's shadow roots.
 */
const radiusCss = (r: number, scopes: string[]) => `
${scopes.join(',')}{--ytp-radius:${r}px}
${scopes.flatMap((s) => ROUNDED.map((sel) => `${s} ${sel}`)).join(',')}{border-radius:${r}px!important}
${under(scopes, `:is(${ROUNDED.join(',')},${SEG_START},${SEG_END}) :is(yt-touch-feedback-shape,.ytSpecTouchFeedbackShapeStroke,.ytSpecTouchFeedbackShapeFill,.ytSpecTouchFeedbackShapeHoverEffect)`)}{border-radius:inherit!important}
${under(scopes, `:is(${SEG_START},.ytSearchboxComponentInputBox)`)}{border-radius:${r}px 0 0 ${r}px!important}
${under(scopes, `:is(${SEG_END},.ytSearchboxComponentSearchButton)`)}{border-radius:0 ${r}px ${r}px 0!important}`;

const rule = (selector: string, decls: string[]) => `${selector}{${decls.map((d) => `${d}!important`).join(';')}}`;

/**
 * Selectors for one mode's theme under Appearance `auto`: the page while YouTube is in that mode,
 * and `[light]` / `[dark]` islands of that mode inside a page in the other one. Island selectors are
 * one attribute more specific than page ones, so inside an island its own mode's font and corners win.
 */
const SCOPE: Record<Mode, { page: string; island: string }> = {
  light: { page: 'html:not([dark])', island: 'html[dark] [light]' },
  dark: { page: 'html[dark]', island: 'html:not([dark]) [dark]' },
};

/**
 * Fixes for colors YouTube hard-codes instead of reading tokens, plus the theme's font and corners.
 * Page-level ones go under `page`; the rest also under `island`, when given. Needed whenever tokens
 * differ from YouTube's own for the mode it thinks it's in.
 */
function looks(theme: Theme | null, page: string, island?: string): string {
  const t = (name: string) => `var(${SYS}${name})!important`;
  const scopes = island ? [page, island] : [page];
  const u = (sel: string) => under(scopes, sel);
  // html's own background (YouTube's dark one is on `html[dark]`, which outranks `html`).
  let css = `${page === 'html' ? 'html,html[dark]' : page}{background-color:${t('base-background')}}`;
  // Ambient mode fills its canvas with a hard-coded #0f0f0f (#000 theater, #fff light) under the frame,
  // so once the video plays it paints a box with a hard edge over any other page color.
  css += `${page} :is(#cinematics,#cinematics-container){display:none!important}`;
  // A channel with a video banner: a white (or near-black) light behind the whole page and a cover over the
  // banner until it plays, with the handle, counts, tick and link in colors for YouTube's own mode. Channels
  // only: a playlist's header has the same parts over its artwork, where its own colors are right.
  const channel = `${page} ytd-browse[page-subtype="channels"]`;
  css += `${channel} cinematic-container-view-model .ytLightContainerShapeRelativeContainer{display:none!important}
${channel} .ytCinematicContainerViewModelSeamlessVideoBannerOverlay{background-color:${t('base-background')}}
${channel} yt-page-header-view-model :is(.ytAttributedStringLinkInheritColor,.ytContentMetadataViewModelLeadingIcon)[style*="color"]{color:${t('text-primary')}}
${channel} yt-page-header-view-model yt-attribution-view-model .ytAttributedStringLinkInheritColor[style*="color"]{color:${t('call-to-action')}}`;
  // The search box (light, or `…Dark` classes set by JS), and colors inlined from the thumbnail in a
  // shade for YouTube's own mode: a hovered card's title/metadata, the playlist panel's selected
  // row (watch-page playlist, miniplayer queue), and a search result's key-moments bar.
  css += `${u('.ytLockupMetadataViewModelTitle:not(.ytLockupMetadataViewModelOverlay *)')}{color:${t('text-primary')}}
${u('.ytLockupMetadataViewModelMetadata:not(.ytLockupMetadataViewModelOverlay *)')}{color:${t('text-secondary')}}
${u('ytd-playlist-panel-renderer[use-color-palette]')}{--yt-active-playlist-panel-background-color:${t('additive-background')};--yt-lightsource-primary-title-color:${t('text-primary')};--yt-lightsource-secondary-title-color:${t('text-secondary')}}
${u('ytd-expandable-metadata-renderer')}{background-color:${t('additive-background')};--yt-lightsource-primary-title-color:${t('text-primary')};--yt-lightsource-secondary-title-color:${t('text-secondary')}}
${u('.ytSearchboxComponentInputBox')}{background-color:${t('base-background')};border-color:${t('outline')}}
${u('.ytSearchboxComponentInput')}{color:${t('text-primary')}}
${u('.ytSearchboxComponentInputBox.ytSearchboxComponentInputBoxHasFocus')}{border-color:${t('call-to-action')}}
${u('.ytSearchboxComponentSearchButton')}{background-color:${t('additive-background')};border-color:${t('outline')}}`;
  // Descriptions and comments: text and links with YouTube's own mode's colors inlined.
  const prose = ':is(ytd-text-inline-expander,ytd-comments) yt-attributed-string .ytAttributedStringLinkInheritColor[style*="color"]';
  css += `${u(prose)}{color:${t('text-primary')}}
${u(`${prose}:has(>.ytAttributedStringLinkCallToActionColor)`)}{color:${t('call-to-action')}}`;
  if (theme?.font) {
    const font = [`${page} body`, `${page} body *:not(.ytp-caption-segment)`];
    if (island) font.push(island, `${island} *:not(.ytp-caption-segment)`);
    css += `${font.join(',')}{font-family:${theme.font}!important}`;
  }
  if (theme?.radius !== undefined) css += radiusCss(theme.radius, scopes);
  return css;
}

export interface ThemeSelection {
  mode: ThemeMode;
  /** Theme for YouTube's light mode; null keeps YouTube's own light colors. */
  light: Theme | null;
  dark: Theme | null;
}

export function themeCss({ mode, light: lightTheme, dark: darkTheme }: ThemeSelection): string {
  if (mode === 'auto' && !lightTheme && !darkTheme) return '';
  const vars = { light: readVars('light'), dark: readVars('dark') };
  const pair = (name: string) => `${vars.light.get(name)}|${vars.dark.get(name)}`;

  // Hashed var → the token with the same light|dark values (first match wins; collisions share a value).
  const tokenByPair = new Map<string, string>();
  for (const name of TOKEN_NAMES) {
    if (!tokenByPair.has(pair(SYS + name))) tokenByPair.set(pair(SYS + name), name);
  }
  const aliases: string[] = [];
  for (const name of vars.light.keys()) {
    const token = HASHED.test(name) && tokenByPair.get(pair(name));
    if (token) aliases.push(`${name}:var(${SYS}${token})`);
  }

  const decls = (p: Palette) => [
    ...Object.entries(tokens(p)).map(([name, value]) => `${SYS}${name}:${value}`),
    ...aliases,
    // lib/yt/ui.ts dialogs would vanish into a page that has no raised surface.
    ...(p.raised === p.bg ? [`--ytp-dialog-outline:1px solid ${p.outline}`] : []),
  ];

  const themes = { light: lightTheme, dark: darkTheme };
  if (mode === 'auto') {
    let css = '';
    for (const m of ['light', 'dark'] as const) {
      const theme = themes[m];
      const { page, island } = SCOPE[m];
      // Tokens reach every island of this mode (`html [m]`), even one inside a page of the same mode.
      if (theme) css += rule(`${page},html [${m}]`, decls(theme[m])) + looks(theme, page, island);
    }
    return css;
  }

  // Forced: every mode-dependent var takes the forced mode's value, then the theme's palette on top.
  const theme = themes[mode];
  const [own, other] = mode === 'light' ? [vars.light, vars.dark] : [vars.dark, vars.light];
  const modeVars = [...own]
    .filter(([name, value]) => (name.startsWith(SYS) || HASHED.test(name)) && other.get(name) !== value)
    .map(([name, value]) => `${name}:${value}`);
  return (
    rule('html,html [dark],html [light]', [...modeVars, ...(theme ? decls(theme[mode]) : [])]) +
    `html{color-scheme:${mode}!important}` + // scrollbars, native inputs
    looks(theme, 'html')
  );
}

const feature: Feature = {
  async setup() {
    if (location.hostname !== 'www.youtube.com') return; // Music / Studio have their own tokens
    let style: HTMLStyleElement | undefined;
    // ponytail: hashed vars are read once per theme change; if YouTube lazy-loads CSS that declares
    // new ones, those stay un-themed until reload. Re-run on ctx.navigation.onNavigate if that shows up.
    const apply = (cfg: { mode: ThemeMode; light: string; dark: string }) => {
      style?.remove(); // readVars must see YouTube's values, not the previous theme's.
      style = undefined;
      // getConfig / watchConfig hand over a normalized config: a valid mode and known slot ids.
      const css = themeCss({ mode: cfg.mode, light: slotTheme(cfg.light), dark: slotTheme(cfg.dark) });
      if (css) style = addStyle(css);
    };
    apply(await getConfig('theme'));
    const off = watchConfig('theme', apply);
    return () => {
      off();
      style?.remove();
    };
  },
};

export default feature;
