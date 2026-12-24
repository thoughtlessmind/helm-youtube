import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { exportBackup, importBackup, isBackupData, type BackupData } from '../src/lib/backup';
import { notesItem, saveNote } from '../src/lib/notes';
import { addToQueue, getQueue } from '../src/lib/queue';
import { getConfig, getFlags, setFlag, updateConfig } from '../src/lib/settings';

const video = (videoId: string) => ({ videoId, title: videoId, channelName: 'Channel', duration: 60 });
const backup = (data: Partial<BackupData>): BackupData => ({ version: 1, exportedAt: '', sync: {}, local: {}, ...data });

beforeEach(() => fakeBrowser.reset());

it('restores what was exported', async () => {
  await addToQueue(video('a'));
  await saveNote('a', 'At [0:10]', { title: 'A', channelName: 'Channel', updatedAt: 1 });
  await setFlag('video-notes', true);
  await updateConfig('playback-speed', { rate: 1.5 });
  const file = JSON.parse(JSON.stringify(await exportBackup()));
  fakeBrowser.reset();
  expect(await getQueue()).toEqual([]);

  expect(isBackupData(file)).toBe(true);
  await importBackup(file);
  expect((await getQueue()).map((i) => i.videoId)).toEqual(['a']);
  expect(await notesItem.getValue()).toEqual({ a: 'At [0:10]' });
  expect((await getFlags())['video-notes']).toBe(true);
  expect(await getConfig('playback-speed')).toEqual({ rate: 1.5, perChannel: true });
});

it('is not undone by a change already under way', async () => {
  await addToQueue(video('old'));
  await Promise.all([addToQueue(video('new')), importBackup(backup({ local: { 'helm:queue': [video('restored')] } }))]);
  expect((await getQueue()).map((i) => i.videoId)).toEqual(['restored']);
});

describe('a damaged or foreign file', () => {
  it('is told apart from a backup', () => {
    for (const v of [null, [], 'x', {}, { version: 2, sync: {}, local: {} }, { version: 1, sync: {} }]) {
      expect(isBackupData(v)).toBe(false);
    }
  });

  it('leaves data it has no valid replacement for', async () => {
    await addToQueue(video('mine'));
    await saveNote('a', 'mine');
    await importBackup(backup({ local: { 'helm:queue': 'nonsense', 'helm:video-notes': { a: 5 }, other: 1 } }));
    expect((await getQueue()).map((i) => i.videoId)).toEqual(['mine']);
    expect(await notesItem.getValue()).toEqual({ a: 'mine' });
    expect(await fakeBrowser.storage.local.get('other')).not.toHaveProperty('other', 1);
  });

  it('drops unknown settings, wrong types and speeds a player rejects', async () => {
    await importBackup(
      backup({ sync: { featureFlags: { theme: 'yes', 'hide-shorts': false, nope: true }, 'config:playback-speed': { rate: 99, perChannel: false } } }),
    );
    const flags = await getFlags();
    expect(flags).toMatchObject({ theme: false, 'hide-shorts': false });
    expect(flags).not.toHaveProperty('nope');
    expect(await getConfig('playback-speed')).toEqual({ rate: 1, perChannel: false });
  });
});
