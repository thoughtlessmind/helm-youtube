import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { noteParts, notesInfoItem, notesItem, notesMarkdown, saveNote } from '../src/lib/notes';

const info = (title: string) => ({ title, channelName: 'Channel', updatedAt: 1 });

beforeEach(() => fakeBrowser.reset());

describe('saving', () => {
  it('keeps notes saved at the same moment', async () => {
    await Promise.all([saveNote('a', 'one', info('A')), saveNote('b', 'two', info('B')), saveNote('c', 'three', info('C'))]);
    expect(await notesItem.getValue()).toEqual({ a: 'one', b: 'two', c: 'three' });
    expect(Object.keys(await notesInfoItem.getValue())).toEqual(['a', 'b', 'c']);
  });

  it('deletes a blanked note and its info, and no other', async () => {
    await saveNote('a', 'one', info('A'));
    await saveNote('b', 'two', info('B'));
    await saveNote('a', '');
    expect(await notesItem.getValue()).toEqual({ b: 'two' });
    expect(await notesInfoItem.getValue()).toEqual({ b: info('B') });
  });
});

describe('times in notes', () => {
  it('finds stamps with and without hours, and leaves other brackets alone', () => {
    expect(noteParts('At [6:52] and [1:02:05], not [x] or [1:75]')).toEqual([
      { text: 'At ' },
      { text: '6:52', sec: 412 },
      { text: ' and ' },
      { text: '1:02:05', sec: 3725 },
      { text: ', not [x] or [1:75]' },
    ]);
  });

  it('links each stamp in the Markdown export', () => {
    const md = notesMarkdown([{ videoId: 'abc', title: 'Title', channelName: 'Channel', text: 'See [0:10]' }]);
    expect(md).toContain('## Title');
    expect(md).toContain('See [0:10](https://www.youtube.com/watch?v=abc&t=10s)');
  });
});
