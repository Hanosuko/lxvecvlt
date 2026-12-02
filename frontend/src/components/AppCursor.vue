<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEventListener } from '@vueuse/core'
import { prefersReducedMotion } from '@/composables/useMotion'
import { usePowerSave } from '@/composables/usePowerSave'

const powerSave = usePowerSave()
const enabled = ref(false)
const visible = ref(false)
const cursorEl = ref<HTMLElement | null>(null)

const INTERACTIVE = 'a, button, [data-cursor="hover"]'

let x = 0
let y = 0
let hovering = false
let pressed = false

let cx = 0
let cy = 0
let cs = 1

// Доля пути за кадр, приведённая к 60 к/с: при 30 к/с (режим энергосбережения)
// и при 120 к/с кружок догоняет мышь за одно и то же время.
function ease(perFrame: number, delta: number) {
  return 1 - Math.pow(1 - perFrame, delta / (1000 / 60))
}

// Свой rAF, а не useRafFn: тот после pause() из колбэка всё равно планирует ещё
// один кадр, и быстрый resume() запускает второй параллельный цикл.
let frame = 0
let last = 0

function tick(now: number) {
  const dt = Math.min(last ? now - last : 1000 / 60, 50)
  last = now
  const targetScale = (hovering ? 2.5 : 1) * (pressed ? 0.7 : 1)

  cx += (x - cx) * ease(0.18, dt)
  cy += (y - cy) * ease(0.18, dt)
  cs += (targetScale - cs) * ease(0.2, dt)

  // Догнали цель: встаём точно в неё и спим до следующего события.
  const settled =
    Math.abs(x - cx) < 0.1 && Math.abs(y - cy) < 0.1 && Math.abs(targetScale - cs) < 0.005
  if (settled) {
    cx = x
    cy = y
    cs = targetScale
  }

  const el = cursorEl.value
  if (el) el.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${cs})`
  frame = settled ? 0 : requestAnimationFrame(tick)
}

function wake() {
  if (!enabled.value || frame) return
  last = 0
  frame = requestAnimationFrame(tick)
}

function sleep() {
  cancelAnimationFrame(frame)
  frame = 0
}

useEventListener(
  window,
  'pointermove',
  (e: PointerEvent) => {
    if (!enabled.value || e.pointerType === 'touch') return
    x = e.clientX
    y = e.clientY
    if (!visible.value) {
      // Первое появление: сразу под указателем, а не полёт из угла экрана.
      cx = x
      cy = y
      visible.value = true
    }
    wake()
  },
  { passive: true },
)

function setPressed(value: boolean) {
  pressed = value
  wake()
}

useEventListener(window, 'pointerdown', () => setPressed(true), { passive: true })
useEventListener(window, ['pointerup', 'pointercancel'], () => setPressed(false), { passive: true })

useEventListener(
  document,
  'pointerover',
  (e: PointerEvent) => {
    hovering = !!(e.target as Element | null)?.closest?.(INTERACTIVE)
    wake()
  },
  { passive: true },
)

function setEnabled(value: boolean) {
  enabled.value = value
  document.documentElement.classList.toggle('has-custom-cursor', value)
  if (!value) {
    sleep()
    visible.value = false
  }
}

onMounted(() => {
  if (!window.matchMedia('(pointer: fine)').matches || prefersReducedMotion()) return
  // При экономии заряда возвращаем системный курсор.
  watch(powerSave, (saving) => setEnabled(!saving), { immediate: true })
})

onBeforeUnmount(() => {
  sleep()
  document.documentElement.classList.remove('has-custom-cursor')
})
</script>

<template>
  <div
    v-if="enabled"
    ref="cursorEl"
    class="cursor"
    :class="{ 'cursor--visible': visible }"
    aria-hidden="true"
  />
</template>

<style scoped>
.cursor {
  position: fixed;
  top: 0;
  left: 0;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border: 1.5px solid #fff;
  mix-blend-mode: difference;
  pointer-events: none;
  z-index: var(--z-cursor);
  opacity: 0;
  transition: opacity 0.3s ease;
  will-change: transform;
}

.cursor--visible {
  opacity: 1;
}
</style>
