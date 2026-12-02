<template>
  <div class="noise" aria-hidden="true" />
</template>

<style scoped>
/* Зерно статичное и запечено в плитку: чёрный с альфой 0.055 * a * (1 - шум).
   На непрозрачном фоне это даёт тот же цвет, что и mix-blend-mode: multiply,
   но без блендинга и анимации, из-за которых GPU перерисовывал экран постоянно. */
.noise {
  position: fixed;
  inset: 0;
  z-index: var(--z-noise);
  pointer-events: none;
  contain: strict;
  background: url('@/assets/noise.webp') repeat 0 0 / 140px 140px;
}
</style>
