import type { Mode } from './themes';

/**
 * YouTube writes some text and link colors straight onto elements (`style="color: rgb(19, 19, 19);"`),
 * in the shade for its own mode. A theme's tokens can't reach those, so a dark theme over light YouTube
 * would leave them dark on dark. They are matched by value, wherever they are on the page.
 */

type Token = 'text-primary' | 'text-secondary' | 'call-to-action';

/** The colors YouTube inlines in each of its modes, by the token that stands for them. */
const INLINED: Record<Mode, Record<Token, string[]>> = {
  light: {
    'text-primary': ['rgb(15, 15, 15)', 'rgb(19, 19, 19)'],
    'text-secondary': ['rgb(96, 96, 96)'],
    'call-to-action': ['rgb(6, 95, 212)'],
  },
  dark: {
    'text-primary': ['rgb(255, 255, 255)', 'rgb(241, 241, 241)'],
    'text-secondary': ['rgb(170, 170, 170)'],
    'call-to-action': ['rgb(62, 166, 255)'],
  },
};

/** Text on a picture or video, where YouTube's own color is the readable one. */
const ON_PICTURE = [
  '#movie_player',
  'ytd-shorts',
  'yt-thumbnail-view-model',
  'ytd-thumbnail',
  '[class*="Overlay"]',
  // A playlist's header sits on its artwork; a channel's sits on the page.
  'ytd-browse:not([page-subtype="channels"]) yt-page-header-view-model',
];

/** `color` only: a bare `*="color: …"` would also match `background-color: …`. */
const hasColor = (value: string) => [`[style^="color: ${value}"]`, `[style*="; color: ${value}"]`];

/** For each token, the elements YouTube (in `mode`) gave that color inline. Those with their own background keep both. */
export const inlineColorRules = (mode: Mode): { token: Token; selector: string }[] =>
  Object.entries(INLINED[mode]).map(([token, values]) => ({
    token: token as Token,
    selector: `:is(${values.flatMap(hasColor).join(',')}):not([style*="background"],${ON_PICTURE.map((s) => `${s} *`).join(',')})`,
  }));
