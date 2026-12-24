import { storage } from '#imports';
import { locked } from './locked';
import { watchUrl } from './queue';

/**
 * Video notes, shared by the watch-page card (features/video-notes.ts) and the popup's Notes page.
 * The text and what the list shows about it are separate keys, so notes from before the list
 * existed stay valid: they just have no info until the popup looks their title up.
 */

/** videoId → text. Blank notes are deleted. */
export type Notes = Record<string, string>;
export interface NoteInfo {
  /** '' until known. */
  title: string;
  channelName: string;
  /** Last edit, ms; 0 for a note written before edits were dated. */
  updatedAt: number;
}
export type NotesInfo = Record<string, NoteInfo>;

export const notesItem = storage.defineItem<Notes>('local:helm:video-notes', { fallback: {} });
export const notesInfoItem = storage.defineItem<NotesInfo>('local:helm:video-notes-info', { fallback: {} });

/** `map` with `id` set to `value`, or dropped when there is none. */
const withKey = <T>(map: Record<string, T>, id: string, value: T | null | undefined): Record<string, T> => {
  const next = { ...map };
  if (value) next[id] = value;
  else delete next[id];
  return next;
};

/** Saves one note (and its info) into what's stored now; blank text deletes both. */
export function saveNote(videoId: string, text: string, info?: NoteInfo): Promise<void> {
  return locked(async () => {
    const [notes, infos] = await Promise.all([notesItem.getValue(), notesInfoItem.getValue()]);
    await storage.setItems([
      { item: notesItem, value: withKey(notes, videoId, text) },
      { item: notesInfoItem, value: withKey(infos, videoId, text ? info : null) },
    ]);
  });
}

/** Puts a deleted note back, unless one was written on the video since: that one wins. */
export function restoreNote(videoId: string, text: string, info?: NoteInfo): Promise<void> {
  return locked(async () => {
    const [notes, infos] = await Promise.all([notesItem.getValue(), notesInfoItem.getValue()]);
    if (notes[videoId]) return;
    await storage.setItems([
      { item: notesItem, value: withKey(notes, videoId, text) },
      { item: notesInfoItem, value: withKey(infos, videoId, info) },
    ]);
  });
}

/** Adds looked-up titles to notes that still exist and still have none. */
export function addTitles(found: Record<string, Pick<NoteInfo, 'title' | 'channelName'>>): Promise<void> {
  return locked(async () => {
    const [notes, infos] = await Promise.all([notesItem.getValue(), notesInfoItem.getValue()]);
    const next = { ...infos };
    for (const [id, f] of Object.entries(found)) {
      if (notes[id] && !next[id]?.title) next[id] = { ...f, updatedAt: next[id]?.updatedAt ?? 0 };
    }
    await notesInfoItem.setValue(next);
  });
}

export interface NotePart {
  text: string;
  /** Set on a `[6:52]` stamp: the time it points at, in seconds. */
  sec?: number;
}

/** Splits a note into plain text and its `[6:52]` / `[1:02:05]` stamps (whose `text` is without the brackets). */
export function noteParts(note: string): NotePart[] {
  return note
    .split(/\[(\d+(?::[0-5]\d){1,2})\]/)
    .map((text, i) => (i % 2 ? { text, sec: text.split(':').reduce((s, p) => s * 60 + Number(p), 0) } : { text }))
    .filter((p) => p.text);
}

/** Every note as Markdown, each stamp a link to that moment. */
export const notesMarkdown = (list: { videoId: string; title: string; channelName: string; text: string }[]): string =>
  list
    .map(({ videoId, title, channelName, text }) => {
      const url = watchUrl(videoId);
      const body = noteParts(text)
        .map((p) => (p.sec === undefined ? p.text : `[${p.text}](${url}&t=${p.sec}s)`))
        .join('');
      return `## ${title || videoId}\n\n${channelName ? `${channelName} · ` : ''}<${url}>\n\n${body.trim()}\n`;
    })
    .join('\n');
