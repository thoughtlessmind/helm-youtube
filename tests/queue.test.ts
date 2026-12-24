import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import {
  addToQueue,
  clearPlayed,
  getQueue,
  markPlayed,
  moveInQueue,
  playInPlaceOf,
  playNext,
  removeFromQueue,
} from '../src/lib/queue';

const video = (videoId: string) => ({ videoId, title: videoId, channelName: 'Channel', duration: 60 });
const ids = async () => (await getQueue()).map((i) => i.videoId);
const fill = async (...list: string[]) => {
  for (const id of list) await addToQueue(video(id));
};

beforeEach(() => fakeBrowser.reset());

describe('changes at the same moment', () => {
  it('keeps every video queued in quick succession', async () => {
    await Promise.all(['a', 'b', 'c', 'd'].map((id) => addToQueue(video(id))));
    expect(await ids()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps a video added while another is marked played', async () => {
    await fill('a');
    await Promise.all([addToQueue(video('b')), markPlayed('a')]);
    const queue = await getQueue();
    expect(queue.map((i) => i.videoId)).toEqual(['a', 'b']);
    expect(queue[0].playedAt).toBeTypeOf('number');
  });

  it('keeps a video added while others are removed and moved', async () => {
    await fill('a', 'b', 'c');
    await Promise.all([removeFromQueue('a'), moveInQueue('c', 0), addToQueue(video('d'))]);
    expect(await ids()).toEqual(['c', 'b', 'd']);
  });
});

describe('queue', () => {
  it('counts what is up next and does not queue a video twice', async () => {
    await fill('a', 'b');
    expect(await addToQueue(video('a'))).toEqual({ upNext: 2 });
    expect(await ids()).toEqual(['a', 'b']);
  });

  it('queues a played video again, unplayed, at the end', async () => {
    await fill('a', 'b');
    await markPlayed('a');
    await addToQueue(video('a'));
    const queue = await getQueue();
    expect(queue.map((i) => i.videoId)).toEqual(['b', 'a']);
    expect(queue[1].playedAt).toBeUndefined();
  });

  it('plays next: after the current video, else before the first unplayed one', async () => {
    await fill('a', 'b', 'c', 'd');
    await playNext('d', 'a');
    expect(await ids()).toEqual(['a', 'd', 'b', 'c']);
    await markPlayed('a');
    await playNext('c');
    expect(await ids()).toEqual(['a', 'c', 'd', 'b']);
  });

  it('puts a video in place of the current one, which is up next again', async () => {
    await fill('a', 'b');
    await markPlayed('a');
    await playInPlaceOf(video('x'), 'a');
    const queue = await getQueue();
    expect(queue.map((i) => i.videoId)).toEqual(['x', 'a', 'b']);
    expect(queue.map((i) => !!i.playedAt)).toEqual([true, false, false]);
  });

  it('clears played videos but keeps the one playing', async () => {
    await fill('a', 'b', 'c');
    await markPlayed('a');
    await markPlayed('b');
    await clearPlayed('b');
    expect(await ids()).toEqual(['b', 'c']);
  });
});
