<script lang="ts">
  import { onMount } from 'svelte';
  import { saveFile } from '../../lib/download';
  import { sendToTab, type PlayerState } from '../../lib/messages';
  import { noteParts, notesInfoItem, notesItem, notesMarkdown, saveNote, type NoteInfo, type Notes, type NotesInfo } from '../../lib/notes';
  import { videoInfo } from '../../lib/oembed';
  import { pool } from '../../lib/pool';
  import { thumbUrl, watchUrl } from '../../lib/queue';
  import { glide } from './glide.svelte';
  import { focusTab, youtubeTabs, type Page } from './lib';

  let { go }: { go: (p: Page) => void } = $props();

  let notes = $state.raw<Notes>({});
  let infos = $state.raw<NotesInfo>({});
  let ready = $state(false);
  let query = $state('');
  /** Notes shown in full. */
  let open = $state<Record<string, boolean>>({});
  /** The note just deleted, for Undo. */
  let deleted = $state.raw<{ videoId: string; text: string; info?: NoteInfo } | null>(null);
  let undoBtn = $state<HTMLButtonElement>();

  /** Notes from before titles were kept (or typed before the page showed one) get theirs from YouTube, once. */
  async function fillTitles() {
    const ids = Object.keys(notes).filter((id) => !infos[id]?.title);
    const found = await pool(ids, 4, videoInfo);
    if (!found.some(Boolean)) return;
    const [curNotes, cur] = await Promise.all([notesItem.getValue(), notesInfoItem.getValue()]);
    const next = { ...cur };
    ids.forEach((id, i) => {
      const f = found[i];
      if (f && curNotes[id] && !next[id]?.title) next[id] = { ...f, updatedAt: next[id]?.updatedAt ?? 0 };
    });
    await notesInfoItem.setValue(next);
  }

  onMount(() => {
    void Promise.all([notesItem.getValue(), notesInfoItem.getValue()]).then(([n, i]) => {
      notes = n;
      infos = i;
      ready = true;
      void fillTitles();
    });
    const offs = [notesItem.watch((n) => (notes = n)), notesInfoItem.watch((i) => (infos = i))];
    return () => offs.forEach((off) => off());
  });

  const all = $derived(
    Object.entries(notes)
      .map(([videoId, text]) => ({ videoId, text, ...(infos[videoId] ?? { title: '', channelName: '', updatedAt: 0 }) }))
      .sort((a, b) => b.updatedAt - a.updatedAt),
  );
  const q = $derived(query.trim().toLowerCase());
  const list = $derived(all.filter((n) => !q || `${n.title}\n${n.channelName}\n${n.text}`.toLowerCase().includes(q)));

  let ul = $state<HTMLUListElement>();
  // Deletes and undo only: a search should just show its results.
  glide(() => ul, () => all.map((n) => n.videoId));

  const fmtDay = (ms: number) => {
    const d = new Date(ms);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
    });
  };

  /** The first 4 lines or 220 characters, cut between words so a stamp is never split. */
  function preview(text: string): string {
    const lines = text.trim().split('\n').slice(0, 4).join('\n');
    return lines.length <= 220 ? lines : lines.slice(0, 220).replace(/\s+\S*$/, '');
  }

  /** Goes to the tab that has the video (seeking when a time was picked), else opens it in a new one. */
  async function openVideo(videoId: string, sec?: number) {
    for (const tab of await youtubeTabs()) {
      const st = await sendToTab<PlayerState | null>(tab.id!, { type: 'player-state' });
      if (st?.videoId !== videoId) continue;
      if (sec !== undefined) await sendToTab(tab.id!, { type: 'player-seek', to: sec });
      return focusTab(tab);
    }
    await browser.tabs.create({ url: watchUrl(videoId) + (sec === undefined ? '' : `&t=${sec}s`) });
  }

  async function remove(videoId: string) {
    deleted = { videoId, text: notes[videoId], info: infos[videoId] };
    await saveNote(videoId, '');
    undoBtn?.focus();
  }

  async function undo() {
    const d = deleted;
    deleted = null;
    // A note written on the video since then wins.
    if (d && !(await notesItem.getValue())[d.videoId]) await saveNote(d.videoId, d.text, d.info);
  }

  const doExport = () =>
    saveFile(
      new Blob([notesMarkdown(list)], { type: 'text/markdown' }),
      `helm-notes-${new Date().toISOString().slice(0, 10)}.md`,
    );
</script>

<div class="page">
  <header class="top sub">
    <button class="ib" aria-label="Back to now playing" onclick={() => go('main')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>
    </button>
    <h1>Notes</h1>
    {#if list.length}
      <button class="txtbtn" title="Save {q ? 'these' : 'all'} notes as a Markdown file" onclick={doExport}>Export {q ? list.length : 'all'}</button>
    {/if}
  </header>

  {#if all.length}
    <label class="search">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
      <input type="search" placeholder="Search {all.length} note{all.length === 1 ? '' : 's'}" aria-label="Search notes" bind:value={query} />
    </label>
  {/if}

  {#if ready}
    <div class="scroll body in" class:undoing={deleted}>
      {#if list.length}
        <ul bind:this={ul}>
          {#each list as n (n.videoId)}
            {@const name = n.title || 'Untitled video'}
            {@const short = preview(n.text)}
            {@const long = short !== n.text.trim()}
            <li class="card">
              <div class="head">
                <button class="vid" title={name} onclick={() => openVideo(n.videoId)}>
                  <span class="qthumb"><img src={thumbUrl(n.videoId)} alt="" /></span>
                  <span class="qtext">
                    <span class="qtitle">{name}</span>
                    <span class="qsub"><span>{[n.channelName, n.updatedAt && fmtDay(n.updatedAt)].filter(Boolean).join(' · ')}</span></span>
                  </span>
                </button>
                <button class="ib sm del" aria-label="Delete note: {name}" title="Delete note" onclick={() => remove(n.videoId)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"></path></svg>
                </button>
              </div>
              <!-- One line: the text is pre-wrap, so whitespace here would show. -->
              <p>{#each noteParts(open[n.videoId] ? n.text.trim() : short) as p, i (i)}{#if p.sec === undefined}{p.text}{:else}<button class="stamp" aria-label="Go to {p.text}" onclick={() => openVideo(n.videoId, p.sec)}>{p.text}</button>{/if}{/each}{#if long && !open[n.videoId]}…{/if}</p>
              {#if long}
                <button class="txtbtn more" aria-expanded={!!open[n.videoId]} onclick={() => (open[n.videoId] = !open[n.videoId])}>
                  {open[n.videoId] ? 'Show less' : 'Show more'}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      {:else if q}
        <p class="nomatch">No notes match “{query}”.</p>
      {:else}
        <div class="slot">
          <p>No notes yet. On a video, choose Notes next to Like. “Add 6:52” puts the current time in your note, and picking a time here takes you back to it.</p>
        </div>
      {/if}
    </div>
  {/if}

  <div role="status">
    {#if deleted}
      <div class="undo in">
        <span>Note deleted</span>
        <button class="txtbtn" bind:this={undoBtn} onclick={undo}>Undo</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .body {
    display: flex;
    flex-direction: column;
    padding: 8px 12px 16px;
  }
  /* Room for the undo bar under the last note. */
  .undoing {
    padding-bottom: 68px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card {
    padding: 10px 12px 12px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .vid {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    border-radius: 6px;
    text-align: left;
  }
  .vid:hover .qtitle {
    text-decoration: underline;
  }
  .qtitle {
    display: block;
  }
  .del {
    margin-right: -4px;
    color: var(--muted);
  }
  .card p {
    margin: 10px 0 0;
    font-size: 13px;
    line-height: 20px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .stamp {
    padding: 0 6px;
    border-radius: 6px;
    background: var(--s3);
    font-weight: 600;
    line-height: 18px;
  }
  .stamp:hover {
    background: var(--ctl);
    color: var(--ctl-on);
  }
  .more {
    margin: 4px 0 -4px -10px;
  }
  .more:hover {
    background: var(--s2);
  }
  .slot {
    margin: 4px 4px 0;
  }
  .undo {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 12px;
    height: 44px;
    padding: 0 8px 0 16px;
    border-radius: 14px;
    background: var(--s3);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
  }
  .undo .txtbtn {
    color: var(--text);
    font-weight: 600;
  }
</style>
