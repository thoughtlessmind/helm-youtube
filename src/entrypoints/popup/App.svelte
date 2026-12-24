<script lang="ts">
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

  const go = (p: Page) => (page = p);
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
