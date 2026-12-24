/**
 * video-notes — one private note per video. A "Notes" button in the watch-page action row (left
 * of Like; a blue dot when this video has a note) opens a card above the description: autosaves
 * as you type, "Add 6:52" inserts the current time at the caret, Close/Esc returns focus to the
 * button. Each `[6:52]` in the note is a button under it that seeks there. The card follows the
 * video on SPA navigation and picks up edits from other tabs. Storage: lib/notes.ts.
 */

import { storage } from '#imports';
import type { Feature } from '../lib/features';
import { fmtClock } from '../lib/format';
import { noteParts, notesInfoItem, notesItem, saveNote, type NoteInfo, type Notes, type NotesInfo } from '../lib/notes';
import { getVideoId, getWatchChannel, isWatchPage } from '../lib/yt/video';
import { flashToast } from '../lib/yt/toast';
import { createHost, icon, pageTooltip } from '../lib/yt/ui';
import { getVideo, isAdShowing, onVideoEvent, watchMetaCurrent } from '../lib/yt/player';
import { watchTitle } from '../lib/yt/player-bridge';
import { actionCss, placeAboveDescription, placeInActionRow } from '../lib/yt/action-row';

const DEBOUNCE_MS = 400;

// The dot punches a hole in the icon (mask) instead of a ring in the button's colour, so it reads
// the same on any theme and hover state.
const NOTE_ICON = icon(
  `<mask id="hole"><rect width="24" height="24" fill="#fff"/><circle cx="21.6" cy="3.6" r="6"/></mask>
   <g><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V14l-6 6H6.5A1.5 1.5 0 0 1 5 18.5z"/><path d="M13 20v-4.5a1.5 1.5 0 0 1 1.5-1.5H19"/><path d="M8.5 8.5h7M8.5 11.5h4"/></g>
   <circle class="dot" cx="21.6" cy="3.6" r="3.6" stroke="none"/>`,
  ' style="overflow:visible"',
);

const BTN_CSS = `${actionCss(96)}
.dot{fill:var(--yt-sys-color-baseline--call-to-action);display:none}
.has-note .dot{display:inline}
`;

const CARD_CSS = `
:host{display:block;flex:1 1 100%;margin:12px 12px 0 0}
section{padding:6px 8px 16px 12px;border-radius:12px;background:var(--yt-sys-color-baseline--additive-background)}
header{display:flex;align-items:center;gap:8px;height:36px}
.lock{width:16px;height:16px;flex:none;color:var(--yt-sys-color-baseline--text-secondary)}
h2{margin:0;font-size:14px;line-height:20px;font-weight:500}
.status{font-size:12px;line-height:18px;color:var(--yt-sys-color-baseline--text-secondary)}
.grow{flex:1}
textarea.ytp-input{display:block;height:65px;margin-top:4px;padding:2px 0 4px;resize:none;line-height:20px}
.stamps{display:flex;flex-wrap:wrap;gap:8px;margin:12px 4px 0 0}
.stamps:empty{display:none}
`;

const feature: Feature = {

  setup(ctx) {
    let notes: Notes = {};
    let infos: NotesInfo = {};
    let loaded = false;
    let vid = getVideoId();
    let open = false;
    let dirty = false;
    let timer = 0;
    /** Saves on their way to storage. */
    let saving = 0;
    let offTime = () => {};

    const btnHost = createHost('ytp-notes', BTN_CSS, `<button class="ytp-btn" type="button" aria-pressed="false" aria-label="Notes">${NOTE_ICON}<span>Notes</span></button>`);
    const btn = btnHost.root.querySelector('button')!;
    pageTooltip(btn, 'Private note for this video');
    const iconBody = btn.querySelector('g')!;

    const card = createHost('ytp-note-card', CARD_CSS, `
      <section aria-labelledby="title">
        <header>
          ${icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', ' class="lock" stroke-width="2"')}
          <h2 id="title">Your private note</h2>
          <span class="status" role="status"></span>
          <div class="grow"></div>
          <button class="ytp-btn is-sm" type="button" data-stamp>${icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', ' stroke-width="1.9"')}<span></span></button>
          <button class="ytp-btn is-icon is-text" type="button" aria-label="Close note">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>
        </header>
        <textarea class="ytp-input is-underline" aria-labelledby="title" placeholder="Write a note about this video…"></textarea>
        <div class="stamps" role="group" aria-label="Times in this note"></div>
      </section>`);
    const status = card.root.querySelector<HTMLElement>('.status')!;
    const stamp = card.root.querySelector<HTMLButtonElement>('[data-stamp]')!;
    const stampText = stamp.querySelector('span')!;
    const closeBtn = card.root.querySelector<HTMLButtonElement>('[aria-label="Close note"]')!;
    const ta = card.root.querySelector('textarea')!;

    const stamps = card.root.querySelector<HTMLElement>('.stamps')!;

    /** One button per time in the note, in time order. Rebuilt only when the times change, so focus survives typing. */
    let shownTimes = '';
    const showStamps = () => {
      const secs = [...new Set(noteParts(ta.value).flatMap((p) => p.sec ?? []))].sort((a, b) => a - b);
      if (secs.join() === shownTimes) return;
      shownTimes = secs.join();
      stamps.replaceChildren(
        ...secs.map((sec) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ytp-btn is-sm is-link';
          b.textContent = fmtClock(sec);
          b.setAttribute('aria-label', `Go to ${fmtClock(sec)}`);
          b.addEventListener('click', () => {
            const v = getVideo();
            if (v && !isAdShowing()) v.currentTime = Math.min(sec, v.duration || sec);
          });
          return b;
        }),
      );
    };

    const refresh = () => {
      const has = !!(open ? ta.value : (vid && notes[vid]) || '').trim();
      btn.classList.toggle('has-note', has);
      btn.setAttribute('aria-label', has ? 'Notes (has a note)' : 'Notes');
      if (has) iconBody.setAttribute('mask', 'url(#hole)');
      else iconBody.removeAttribute('mask');
      if (open) showStamps();
    };

    /**
     * What the popup's list shows about this note. The page names the video only while its metadata is
     * this video's (not mid-navigation), so take it while typing and keep what was known before.
     */
    let meta: Omit<NoteInfo, 'updatedAt'> | null = null;
    const readMeta = () => {
      if (vid !== getVideoId() || !watchMetaCurrent()) return;
      const title = watchTitle();
      if (title) meta = { title, channelName: getWatchChannel()?.name ?? '' };
    };
    const noteInfo = (): NoteInfo => {
      const known = meta ?? infos[vid!];
      return { title: known?.title ?? '', channelName: known?.channelName ?? '', updatedAt: Date.now() };
    };

    /** Write the textarea to storage now. */
    const flush = (unloading = false) => {
      clearTimeout(timer);
      // Tab closing: the save's own read wouldn't come back in time, so our copy (kept current by the
      // watch) goes out now — once the first read has filled it, or it would drop every other note.
      // That includes a save still waiting its turn.
      const writeCopy = () =>
        void storage.setItems([
          { item: notesItem, value: notes },
          { item: notesInfoItem, value: infos },
        ]);
      if (!dirty || !vid) return void (unloading && loaded && saving && writeCopy());
      dirty = false;
      const id = vid;
      const text = ta.value.trim() ? ta.value : '';
      const info = noteInfo();
      if (text) {
        notes[id] = text;
        infos[id] = info;
      } else {
        delete notes[id];
        delete infos[id];
      }
      if (unloading && loaded) return writeCopy();
      saving++;
      saveNote(id, text, info)
        .finally(() => saving--)
        .then(
          () => {
            // Not if there's newer text to save, or another video's note is showing.
            if (id === vid && !dirty && !saving) status.textContent = 'Saved just now';
          },
          (err) => {
            console.error('[helm] video-notes: write failed', err);
            // Still unsaved: the next edit, close or page change tries again.
            if (id === vid) dirty = true;
            if (id === vid && open) status.textContent = 'Couldn’t save';
            else flashToast('Couldn’t save your note');
          },
        );
    };
    const onPageHide = () => flush(true);

    const onInput = () => {
      dirty = true;
      readMeta();
      status.textContent = 'Saving…';
      refresh();
      clearTimeout(timer);
      timer = window.setTimeout(flush, DEBOUNCE_MS);
    };

    const showTime = () => {
      // During an ad the player's <video> is the ad, so there's no time of this video to add.
      const ad = (stamp.disabled = isAdShowing());
      const t = ad ? 'time' : fmtClock(getVideo()?.currentTime ?? 0);
      if (stampText.textContent === `Add ${t}`) return;
      stampText.textContent = `Add ${t}`;
      stamp.setAttribute('aria-label', ad ? 'Add timestamp to note (after the ad)' : `Add ${t} timestamp to note`);
    };
    const watchPlayer = () => {
      offTime();
      offTime = open ? onVideoEvent('timeupdate', showTime) : () => {};
      showTime();
    };

    const loadNote = () => {
      ta.value = (vid && notes[vid]) || '';
      status.textContent = '';
      refresh();
    };

    const show = () => {
      open = true;
      btn.setAttribute('aria-pressed', 'true');
      if (!dirty) loadNote(); // else the card still holds text that couldn't be saved
      watchPlayer();
      if (!placeAboveDescription(card.host)) return hide(true);
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    };

    const hide = (returnFocus: boolean) => {
      flush();
      open = false;
      watchPlayer();
      card.host.remove();
      btn.setAttribute('aria-pressed', 'false');
      refresh();
      if (returnFocus) btn.focus();
    };

    btn.addEventListener('click', () => (open ? hide(false) : show()));
    closeBtn.addEventListener('click', () => hide(true));
    card.root.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key === 'Escape') hide(true);
    });
    ta.addEventListener('input', onInput);
    stamp.addEventListener('click', () => {
      showTime(); // an ad may have started since the last timeupdate
      if (stamp.disabled) return;
      const s = ta.selectionStart;
      const gap = s > 0 && !/\s/.test(ta.value[s - 1]) ? ' ' : '';
      ta.focus();
      ta.setRangeText(`${gap}[${fmtClock(getVideo()?.currentTime ?? 0)}] `, s, ta.selectionEnd, 'end');
      onInput();
    });

    const ensure = () => {
      if (!isWatchPage()) return;
      placeInActionRow(btnHost.host);
      if (open) placeAboveDescription(card.host);
    };

    const offInfo = notesInfoItem.watch((v) => (infos = { ...v }));
    const offWatch = notesItem.watch((v) => {
      notes = { ...v }; // a copy: flush() edits it, and an empty store hands out one shared {}
      // Another tab edited this note while ours has nothing unsaved: show theirs.
      if (open && !dirty && vid && ta.value !== (notes[vid] ?? '')) ta.value = notes[vid] ?? '';
      refresh();
    });
    const offNav = ctx.navigation.onNavigate(() => {
      flush();
      vid = getVideoId();
      meta = null;
      if (!vid) {
        if (open) hide(false);
      } else if (open) {
        loadNote();
        watchPlayer();
      }
      refresh();
      ensure();
    });
    const offChange = ctx.observer.onChange(ensure);

    void Promise.all([notesItem.getValue(), notesInfoItem.getValue()]).then(([n, i]) => {
      notes = { ...n };
      infos = { ...i };
      loaded = true;
      if (open && !dirty) loadNote();
      refresh();
    });
    addEventListener('pagehide', onPageHide);
    ensure();

    return () => {
      removeEventListener('pagehide', onPageHide);
      offChange();
      offNav();
      offWatch();
      offInfo();
      if (open) hide(false);
      btnHost.host.remove();
    };
  },
};

export default feature;
