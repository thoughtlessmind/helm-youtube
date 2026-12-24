<script lang="ts">
  import { tick } from 'svelte';
  import type { Page } from './lib';
  import Main from './Main.svelte';
  import Settings from './Settings.svelte';
  import Stats from './Stats.svelte';
  import Notes from './Notes.svelte';
  import Setup from './Setup.svelte';

  // `#setup` = the tab opened on install (or Settings > Quick setup). The popup itself never stops for
  // setup: the defaults already work. `#settings` = opened in a tab for Import (a file picker closes the popup).
  const setup = location.hash === '#setup';
  let page = $state<Page>(location.hash === '#settings' ? 'settings' : 'main');

  /** Pages push sideways with the browser's own view transitions (app.css has the motion). */
  function go(p: Page) {
    const root = document.documentElement;
    root.classList.remove('intro');
    root.dataset.nav = p === 'main' ? 'back' : 'deeper';
    const move = document.startViewTransition(async () => {
      page = p;
      await tick();
      // Main draws once it has asked the YouTube tabs; hold the old page for that, but not for long.
      for (let i = 0; i < 15 && !document.querySelector('.page'); i++) await new Promise((r) => setTimeout(r, 10));
    });
    move.ready.catch(() => {}); // rejects when a second page change overtakes this one
  }
</script>

{#if setup}
  <Setup />
{:else if page === 'main'}
  <Main {go} />
{:else if page.startsWith('settings')}
  <Settings {go} tab={page.split(':')[1]} />
{:else if page === 'stats'}
  <Stats {go} />
{:else if page === 'notes'}
  <Notes {go} />
{/if}
