<script lang="ts">
  let { paused }: { paused: boolean } = $props();
</script>

<!-- Two halves with four corners each in both states, so CSS can morph bars into the triangle. -->
<svg viewBox="0 0 24 24" class:paused fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">
  <path class="l"></path><path class="r"></path>
</svg>

<style>
  path {
    transition: d 0.25s var(--ease);
  }
  .l {
    d: path('M7.2 5.7L9.8 5.7L9.8 18.3L7.2 18.3Z');
  }
  .r {
    d: path('M14.2 5.7L16.8 5.7L16.8 18.3L14.2 18.3Z');
  }
  .paused .l {
    d: path('M9 6.6L13.6 9.4L13.6 14.6L9 17.4Z');
  }
  .paused .r {
    d: path('M13.6 9.4L17.9 12L17.9 12L13.6 14.6Z');
  }
</style>
