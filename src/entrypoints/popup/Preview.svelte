<script module lang="ts">
  import type { FeatureId } from '../../lib/feature-catalog';

  export type Scene = 'home' | 'watch';
  /** The page a feature shows on in the preview. */
  export const SCENE: Partial<Record<FeatureId, Scene>> = {
    'hide-shorts': 'home',
    'channel-groups': 'home',
    'focus-mode': 'home',
    'sponsorblock': 'watch',
    'read-later-queue': 'watch',
    'video-notes': 'watch',
  };
</script>

<script lang="ts">
  import type { FeatureFlags } from '../../lib/settings';
  import type { Look } from '../../features/theme/themes';

  /** A miniature YouTube that wears `look` and reacts to `flags`. `hot` outlines what that feature touches. */
  let { flags, look, scene, hot }: { flags: FeatureFlags; look: Look; scene: Scene; hot?: FeatureId | null } = $props();

  // Stand-in thumbnails: hue pairs.
  const ART = [[210, 190], [28, 8], [150, 120], [275, 310], [48, 30], [195, 230], [340, 20], [100, 160]];
  const art = (i: number) => {
    const [a, b] = ART[i % ART.length];
    return `linear-gradient(135deg, hsl(${a} 45% 58%), hsl(${b} 50% 38%))`;
  };
  const chips = $derived(flags['channel-groups'] ? ['★ Favorites', 'Music', 'Science', 'Cooking'] : ['All', 'Live', 'Gaming', 'News']);
</script>

{#snippet card(i: number)}
  <div class="vid"><span class="th" style:background={art(i)}></span><span class="ln"></span><span class="ln short"></span></div>
{/snippet}
{#snippet row(i: number)}
  <div class="rec"><span class="th" style:background={art(i)}></span><span class="lines"><span class="ln"></span><span class="ln short"></span></span></div>
{/snippet}

<div class="frame" aria-hidden="true">
  <div
    class="yt"
    style:--bg={look.bg}
    style:--tx={look.text}
    style:--mu={look.textMuted}
    style:--ad={look.additive}
    style:--li={look.outline}
    style:--ac={look.accent}
    style:--r="{Math.min(1.6, look.radius / 10)}em"
    style:font-family={look.font}
  >
    <div class="bar"><span class="logo"></span><span class="find"></span><span class="av"></span></div>

    {#if scene === 'home'}
      <div class="chips" class:hot={hot === 'channel-groups'}>
        {#each chips as c, i (c)}<span class:sel={i === 0}>{c}</span>{/each}
      </div>
      <div class="stage" class:hot={hot === 'focus-mode'}>
        <div class="feed" class:gone={flags['focus-mode']}>
          <div class="grid">{#each [0, 1, 2, 3] as i (i)}{@render card(i)}{/each}</div>
          <div class="shorts" class:off={flags['hide-shorts']}>
            <div class="inner">
              <div class="sh" class:hot={hot === 'hide-shorts'}>
                <span class="sh-t"><svg viewBox="0 0 24 24"><path d="M13 2L5 14h6l-1 8 8-12h-6z" fill="currentColor"></path></svg>Shorts</span>
                <div class="reels">{#each [5, 6, 1, 3, 7, 4] as i (i)}<span style:background={art(i)}></span>{/each}</div>
              </div>
            </div>
          </div>
          <div class="grid">{#each [4, 5, 6, 7] as i (i)}{@render card(i)}{/each}</div>
          <div class="grid">{#each [2, 0, 7, 1] as i (i)}{@render card(i)}{/each}</div>
        </div>
        {#if flags['focus-mode']}
          <div class="calm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="8"></circle><circle cx="12" cy="12" r="3"></circle></svg></div>
        {/if}
      </div>
    {:else}
      <div class="watch">
        <div class="main">
          <div class="player">
            {#if flags.sponsorblock}<span class="toast">Skipped sponsor</span>{/if}
            <div class="track" class:hot={hot === 'sponsorblock'} class:skip={flags.sponsorblock}>
              <span class="spon"></span><span class="fill"></span>
            </div>
          </div>
          <span class="ln title"></span>
          <div class="acts">
            <span class="av"></span><span class="ln name"></span>
            {#if flags['video-notes']}<span class="act on">Notes</span>{/if}
            <span class="act"></span><span class="act"></span>
          </div>
          {#if flags['video-notes']}
            <div class="box note" class:hot={hot === 'video-notes'}><b>4:10</b><span class="ln"></span><b>6:52</b><span class="ln short"></span></div>
          {/if}
          <div class="box"><span class="ln"></span><span class="ln short"></span></div>
        </div>
        <div class="side">
          {#if flags['read-later-queue']}
            <div class="queue" class:hot={hot === 'read-later-queue'}>
              <span class="q-t">Queue · 3</span>
              {#each [2, 4, 6] as i (i)}{@render row(i)}{/each}
            </div>
          {/if}
          {#if !flags['focus-mode']}{#each [0, 1, 3, 5, 7] as i (i)}{@render row(i)}{/each}{/if}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  /* Everything is in em of 1% of the frame's width, so the miniature scales as one picture. */
  .frame {
    width: 100%;
    container-type: inline-size;
  }
  .yt {
    font-size: 1cqi;
    line-height: 1.4;
    aspect-ratio: 16 / 11;
    padding: 0 2.4em;
    overflow: hidden;
    border-radius: 2em;
    background: var(--bg);
    color: var(--tx);
    box-shadow: 0 0 0 1px var(--li), 0 2em 5em rgba(0, 0, 0, 0.28);
    transition: background-color 0.35s ease, color 0.35s ease;
  }
  .hot {
    outline: 0.35em solid var(--ac);
    outline-offset: 0.7em;
    border-radius: 0.6em;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 7em;
  }
  .logo {
    width: 4em;
    height: 2.8em;
    border-radius: 0.8em;
    background: #ff0033;
  }
  .find {
    width: 40%;
    height: 3.2em;
    border-radius: 2em;
    box-shadow: inset 0 0 0 1px var(--li);
  }
  .av {
    width: 3.2em;
    height: 3.2em;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--ad);
  }
  .ln {
    display: block;
    height: 1em;
    margin-top: 0.8em;
    border-radius: 1em;
    background: var(--mu);
    opacity: 0.55;
  }
  .ln.short {
    width: 55%;
    opacity: 0.3;
  }
  .th {
    display: block;
    aspect-ratio: 16 / 9;
    border-radius: var(--r);
    transition: border-radius 0.35s ease;
  }

  .chips {
    display: inline-flex;
    gap: 1em;
    margin-bottom: 2em;
  }
  .chips span {
    padding: 0.5em 1.4em;
    border-radius: min(0.9em, var(--r));
    background: var(--ad);
    font-size: 1.5em;
    font-weight: 500;
  }
  .chips .sel {
    background: var(--tx);
    color: var(--bg);
  }
  .stage {
    position: relative;
    height: 53em;
  }
  .feed {
    transition: opacity 0.35s ease, transform 0.35s ease;
  }
  .feed.gone {
    opacity: 0;
    transform: scale(0.97);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1.6em;
    margin-bottom: 2.6em;
  }
  /* Animates to no height, so the videos below slide up into its place. */
  .shorts {
    display: grid;
    grid-template-rows: 1fr;
    transition: grid-template-rows 0.5s ease, opacity 0.35s ease;
  }
  .shorts.off {
    grid-template-rows: 0fr;
    opacity: 0;
  }
  .inner {
    min-height: 0;
    overflow: hidden;
  }
  .sh {
    margin: 1.2em 1.2em 3em;
  }
  .sh-t {
    display: flex;
    align-items: center;
    gap: 0.3em;
    margin-bottom: 0.5em;
    font-size: 1.9em;
    font-weight: 700;
  }
  .sh-t svg {
    width: 1.2em;
    height: 1.2em;
    color: #ff0033;
  }
  .reels {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 1.4em;
  }
  .reels span {
    aspect-ratio: 3 / 4;
    border-radius: var(--r);
  }
  .calm {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--mu);
  }
  .calm svg {
    width: 12em;
    height: 12em;
  }

  .watch {
    display: grid;
    grid-template-columns: 1fr 28em;
    gap: 2.4em;
  }
  .player {
    position: relative;
    aspect-ratio: 16 / 9;
    border-radius: var(--r);
    background: linear-gradient(150deg, #31506b, #14202c 75%);
  }
  .track {
    position: absolute;
    left: 2em;
    right: 2em;
    bottom: 2em;
    height: 0.8em;
    border-radius: 0.4em;
    background: rgba(255, 255, 255, 0.3);
  }
  .spon {
    position: absolute;
    left: 40%;
    width: 22%;
    height: 100%;
    background: #f0b429;
  }
  .skip .spon {
    background: #86a98f;
  }
  .fill {
    position: absolute;
    left: 0;
    height: 100%;
    border-radius: inherit;
    background: #ff0033;
    animation: play 5s linear infinite;
  }
  .fill::after {
    content: '';
    position: absolute;
    right: -0.9em;
    top: -0.5em;
    width: 1.8em;
    height: 1.8em;
    border-radius: 50%;
    background: inherit;
  }
  .skip .fill {
    animation-name: skip;
  }
  .toast {
    position: absolute;
    left: 1.3em;
    bottom: 2.7em;
    padding: 0.4em 1.1em;
    border-radius: 2em;
    background: rgba(28, 28, 28, 0.92);
    color: #fff;
    font-size: 1.6em;
    font-weight: 500;
    animation: toast 5s linear infinite;
  }
  @keyframes play {
    from {
      width: 25%;
    }
    to {
      width: 85%;
    }
  }
  @keyframes skip {
    0% {
      width: 25%;
    }
    25% {
      width: 40%;
    }
    29% {
      width: 62%;
    }
    100% {
      width: 85%;
    }
  }
  @keyframes toast {
    0%,
    26% {
      opacity: 0;
    }
    30%,
    80% {
      opacity: 1;
    }
    86%,
    100% {
      opacity: 0;
    }
  }
  .title {
    width: 70%;
    height: 1.6em;
    margin-top: 1.6em;
    opacity: 0.85;
  }
  .acts {
    display: flex;
    align-items: center;
    gap: 1em;
    margin-top: 1.4em;
  }
  .name {
    width: 10em;
    margin: 0 auto 0 0;
  }
  .act {
    min-width: 7em;
    height: 3.4em;
    border-radius: min(1.7em, calc(var(--r) * 2));
    background: var(--ad);
  }
  .act.on {
    height: auto;
    padding: 0.35em 1.2em;
    min-width: 0;
    font-size: 1.5em;
    font-weight: 500;
  }
  .box {
    margin-top: 1.6em;
    padding: 0.8em 1.6em 1.6em;
    border-radius: var(--r);
    background: var(--ad);
  }
  .note {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    column-gap: 1em;
  }
  .note b {
    color: var(--ac);
    font-size: 1.5em;
  }
  .note .ln {
    margin: 0;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 1.4em;
  }
  .rec {
    display: flex;
    gap: 1.2em;
  }
  .rec .th {
    width: 12em;
    flex-shrink: 0;
  }
  .lines {
    flex-grow: 1;
  }
  .queue {
    display: flex;
    flex-direction: column;
    gap: 1em;
    padding: 1.2em;
    border-radius: var(--r);
    box-shadow: inset 0 0 0 1px var(--li);
  }
  .queue .th {
    width: 9em;
  }
  .q-t {
    font-size: 1.6em;
    font-weight: 600;
  }

  /* Still picture: after the skip. */
  @media (prefers-reduced-motion: reduce) {
    .fill {
      width: 62%;
    }
  }
</style>
