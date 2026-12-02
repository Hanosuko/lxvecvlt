import { computed, onMounted, ref } from 'vue'
import { createSharedComposable, useBattery, useEventListener, useTimeoutFn } from '@vueuse/core'
import { isCoarsePointer } from './useMotion'

const LOW_BATTERY = 0.2
const SAMPLES = 20
const SLOW_FRAME_MS = 28

/**
 * true, когда устройство экономит заряд: батарея на исходе (Battery API есть
 * только в Chromium) или браузер урезал кадры до ~30 к/с (так ведут себя Safari
 * и Chrome в режиме энергосбережения). Данные никуда не отправляются.
 */
export const usePowerSave = createSharedComposable(() => {
  const { isSupported, charging, level } = useBattery()
  const throttled = ref(false)
  let sampling = false

  function sample() {
    // На таче нет ни курсора, ни наклона: экономить нечего, замер не нужен.
    if (sampling || document.hidden || isCoarsePointer()) return
    sampling = true
    const deltas: number[] = []
    let last = 0

    const step = (now: number) => {
      if (last) deltas.push(now - last)
      last = now
      if (deltas.length < SAMPLES) {
        requestAnimationFrame(step)
        return
      }
      // Медиана: одиночные подвисания не должны включать режим.
      deltas.sort((a, b) => a - b)
      throttled.value = deltas[SAMPLES / 2] > SLOW_FRAME_MS
      sampling = false
    }
    requestAnimationFrame(step)
  }

  // Пауза, чтобы не мерить кадры во время загрузки страницы.
  const { start } = useTimeoutFn(sample, 1500, { immediate: false })
  onMounted(start)
  useEventListener(document, 'visibilitychange', () => start())

  return computed(
    () => throttled.value || (isSupported.value && !charging.value && level.value <= LOW_BATTERY),
  )
})
