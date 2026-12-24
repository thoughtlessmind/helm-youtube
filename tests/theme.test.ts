import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { inlineColorRules } from '../src/features/theme/inline-colors';

/** Marks each `data-t` element of `html` with the token its inline color becomes, or '-' if it's left alone. */
function recolored(mode: 'light' | 'dark', html: string): Record<string, string> {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  const out: Record<string, string> = {};
  for (const el of document.querySelectorAll('[data-t]')) out[el.getAttribute('data-t')!] = '-';
  for (const { token, selector } of inlineColorRules(mode)) {
    for (const el of document.querySelectorAll(selector)) out[el.getAttribute('data-t') ?? '(unmarked)'] = token;
  }
  return out;
}

// Markup recorded from youtube.com in light mode, 24 December 2026, cut down to what carries the colors.
const DESCRIPTION = `
<ytd-text-inline-expander><span id="snippet-text"><yt-attributed-string><span class="ytAttributedStringHost">
  <span data-t="text" class="ytAttributedStringLinkInheritColor" style="color: rgb(19, 19, 19);">UHD High Frame rate</span>
  <span data-t="link" class="ytAttributedStringLinkInheritColor" style="color: rgb(6, 95, 212);"><a class="ytAttributedStringLink">https://studio.blender.org</a></span>
  <span data-t="chip text" class="ytAttributedStringLinkInheritColor" style="color: rgb(19, 19, 19);"><span data-t="chip" style="background-color: rgba(0, 0, 0, 0.05); border-radius: 8px;"><a>• Video</a></span></span>
</span></yt-attributed-string></span></ytd-text-inline-expander>`;

const header = (page: string) => `
<ytd-browse page-subtype="${page}"><yt-page-header-view-model>
  <span data-t="tick" class="ytAttributedStringLinkInheritColor" style="color: rgb(19, 19, 19);"></span>
  <span data-t="handle" class="ytAttributedStringHost" style="font: 500 1.4rem / 2rem Roboto, Arial, sans-serif; color: rgb(15, 15, 15);">@NASA</span>
  <span data-t="icon" class="ytIconWrapperHost" style="width: 12px; height: 12px; color: rgb(15, 15, 15);"></span>
  <span data-t="link" class="ytAttributedStringLinkInheritColor" style="font-weight: 400; color: rgb(6, 95, 212);"><a>nasa.gov</a></span>
</yt-page-header-view-model></ytd-browse>`;

describe('colors YouTube inlines', () => {
  it('recolors a video description, and leaves the chip its background', () => {
    expect(recolored('light', DESCRIPTION)).toEqual({
      text: 'text-primary', link: 'call-to-action', 'chip text': 'text-primary', chip: '-',
    });
  });

  it('recolors a channel header, but not a playlist header on its artwork', () => {
    expect(recolored('light', header('channels'))).toEqual({
      tick: 'text-primary', handle: 'text-primary', icon: 'text-primary', link: 'call-to-action',
    });
    expect(recolored('light', header('playlist'))).toEqual({ tick: '-', handle: '-', icon: '-', link: '-' });
  });

  it('works anywhere on the page, in both of YouTube’s modes', () => {
    const at = (c: string) => `<ytd-search><i data-t="x" style="color: ${c};"></i></ytd-search>`;
    expect(recolored('light', at('rgb(96, 96, 96)'))).toEqual({ x: 'text-secondary' });
    expect(recolored('dark', at('rgb(255, 255, 255)'))).toEqual({ x: 'text-primary' });
    expect(recolored('dark', at('rgb(241, 241, 241)'))).toEqual({ x: 'text-primary' });
    expect(recolored('dark', at('rgb(170, 170, 170)'))).toEqual({ x: 'text-secondary' });
    expect(recolored('dark', at('rgb(62, 166, 255)'))).toEqual({ x: 'call-to-action' });
    // The other mode's shade is there on purpose (say, white on a dark badge).
    expect(recolored('light', at('rgb(255, 255, 255)'))).toEqual({ x: '-' });
    // A creator's or brand's own color.
    expect(recolored('light', at('rgb(200, 30, 30)'))).toEqual({ x: '-' });
  });

  it.each(['<div id="movie_player">', '<ytd-shorts>', '<yt-thumbnail-view-model>', '<ytd-thumbnail>', '<div class="ytLockupMetadataViewModelOverlay">'])(
    'leaves text on a picture alone: %s',
    (open) => {
      const close = open.replace('<', '</').replace(/ .*/, '>');
      expect(recolored('dark', `${open}<b data-t="x" style="color: rgb(255, 255, 255);"></b>${close}`)).toEqual({ x: '-' });
    },
  );

  it('ignores backgrounds, and text that brings its own', () => {
    expect(recolored('light', `
      <b data-t="background" style="background-color: rgb(15, 15, 15);"></b>
      <b data-t="later background" style="width: 1px; background-color: rgb(15, 15, 15);"></b>
      <b data-t="badge" style="color: rgb(15, 15, 15); background-color: rgb(255, 255, 255);"></b>`),
    ).toEqual({ background: '-', 'later background': '-', badge: '-' });
  });
});
