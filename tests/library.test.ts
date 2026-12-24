import { beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { storage } from 'wxt/utils/storage';
import { KEY, changeGroups, createGroup, setMember, store, updateGroup, type Group } from '../src/features/channel-groups/store.svelte';
import { locked } from '../src/lib/locked';
import { addTitles, notesInfoItem, notesItem, restoreNote, saveNote } from '../src/lib/notes';
import { getChannelTotals, getLog, isoDate, record } from '../src/lib/yt/watch-tracker';

beforeEach(() => {
  fakeBrowser.reset();
  store.groups = [];
});

it('adds up watch time from two tabs saving at once', async () => {
  const ch = { id: '@a', name: 'A' };
  await Promise.all([locked(() => record(10, ch)), locked(() => record(15, ch)), locked(() => record(5, null))]);
  expect((await getLog())[isoDate()].totalSeconds).toBe(30);
  expect(await getChannelTotals()).toEqual({ '@a': { name: 'A', seconds: 25 } });
});

it('changes channel groups on top of what another tab just saved', async () => {
  const id = createGroup('Mine');
  // Saved by another tab; this one has not heard of it yet.
  await locked(async () => {
    const list = (await storage.getItem<Group[]>(KEY))!;
    await storage.setItem(KEY, [...list, { id: 'theirs', name: 'Theirs', channels: {} }]);
  });
  setMember(id, { id: '@a', name: 'A' }, true);
  updateGroup(id, { name: 'Renamed' });
  changeGroups((groups) => groups.filter((g) => g.id !== 'nothing'));
  await vi.waitFor(async () => {
    const saved = (await storage.getItem<Group[]>(KEY))!;
    expect(saved.map((g) => g.name)).toEqual(['Favorites', 'Renamed', 'Theirs']);
    expect(saved[1].channels).toEqual({ '@a': 'A' });
  });
});

it('undoes a delete, but never over a newer note', async () => {
  const info = { title: 'A', channelName: 'Channel', updatedAt: 1 };
  await restoreNote('a', 'back', info);
  expect(await notesItem.getValue()).toEqual({ a: 'back' });
  expect(await notesInfoItem.getValue()).toEqual({ a: info });
  await saveNote('b', 'newer', info);
  await restoreNote('b', 'older', info);
  expect((await notesItem.getValue()).b).toBe('newer');
});

it('adds looked-up titles only where a note still needs one', async () => {
  await saveNote('a', 'one');
  await saveNote('b', 'two', { title: 'Kept', channelName: 'B', updatedAt: 2 });
  const found = { title: 'Found', channelName: 'X' };
  await addTitles({ a: found, b: found, deleted: found });
  expect(await notesInfoItem.getValue()).toEqual({ a: { ...found, updatedAt: 0 }, b: { title: 'Kept', channelName: 'B', updatedAt: 2 } });
});
