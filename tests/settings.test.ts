import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { importBackup } from '../src/lib/backup';
import { DEFAULT_THEME, normalizeThemeConfig } from '../src/features/theme/themes';
import { getConfig, getFlags, setFlag, updateConfig } from '../src/lib/settings';

beforeEach(() => fakeBrowser.reset());

it('keeps every switch flipped at the same moment', async () => {
  await Promise.all([setFlag('focus-mode', true), setFlag('hide-shorts', false), setFlag('theme', true)]);
  expect(await getFlags()).toMatchObject({ 'focus-mode': true, 'hide-shorts': false, theme: true });
});

it('keeps two options of one feature changed at the same moment', async () => {
  await Promise.all([
    updateConfig('read-later-queue', { autoAdvance: false }),
    updateConfig('read-later-queue', { panelCollapsed: true }),
  ]);
  expect(await getConfig('read-later-queue')).toEqual({ autoAdvance: false, panelCollapsed: true });
});

it('leaves Video notes off until someone turns it on', async () => {
  expect((await getFlags())['video-notes']).toBe(false);
});

describe('theme settings from Helm 1.0', () => {
  it.each([
    ['nord', { mode: 'auto', light: 'nord', dark: 'nord', linked: true }],
    ['sepia', { mode: 'light', light: 'paper', dark: 'paper', linked: true }],
    ['oled', { mode: 'dark', light: 'pure', dark: 'pure', linked: true }],
    ['terminal', { mode: 'dark', light: 'forest', dark: 'forest', linked: true }],
    ['solarized', { mode: 'auto', light: 'tide', dark: 'tide', linked: true }],
  ])('%s keeps its look', (preset, expected) => {
    expect(normalizeThemeConfig({ preset })).toEqual(expected);
  });

  it('are upgraded when read from storage and from a backup', async () => {
    const upgraded = { mode: 'dark', light: 'pure', dark: 'pure', linked: true };
    await fakeBrowser.storage.sync.set({ 'config:theme': { preset: 'oled' } });
    expect(await getConfig('theme')).toEqual(upgraded);
    fakeBrowser.reset();
    await importBackup({ version: 1, exportedAt: '', local: {}, sync: { 'config:theme': { preset: 'oled' } } });
    expect(await getConfig('theme')).toEqual(upgraded);
  });

  it('falls back to the default for a theme that does not exist', () => {
    expect(normalizeThemeConfig({ light: 'gone', dark: 'off', mode: 'dim' as never })).toEqual({ light: DEFAULT_THEME, dark: 'off' });
  });
});
