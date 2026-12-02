import { watch } from 'vue'
import type { Ref } from 'vue'
import { useElementVisibility, useMouse, useWindowSize } from '@vueuse/core'
import { isCoarsePointer, prefersReducedMotion } from './useMotion'
import { usePowerSave } from './usePowerSave'

type QuickTo = (value: number) => unknown

export function useTilt(target: Ref<HTMLElement | null>, max = 7) {
  if (prefersReducedMotion() || isCoarsePointer()) return

  const { x, y } = useMouse({ type: 'client' })
  const { width, height } = useWindowSize()
  const onScreen = useElementVisibility(target)
  const powerSave = usePowerSave()

  let rotX: QuickTo | null = null
  let rotY: QuickTo | null = null
  let loading = false

  // GSAP нужен только наклону, поэтому грузим его при первом движении мыши:
  // телефоны его вообще не скачивают.
  async function setup(el: HTMLElement) {
    if (loading) return
    loading = true
    try {
      const { gsap } = await import('gsap')
      gsap.set(el, { transformPerspective: 900, transformStyle: 'preserve-3d' })
      rotX = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' })
      rotY = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' })
    } catch {
      loading = false // сеть моргнула: попробуем на следующем движении
    }
  }

  watch([x, y], () => {
    const el = target.value
    if (!el || !onScreen.value || powerSave.value || !width.value || !height.value) return
    if (!rotX || !rotY) {
      setup(el)
      return
    }
    const nx = (x.value / width.value - 0.5) * 2 // -1 .. 1
    const ny = (y.value / height.value - 0.5) * 2
    rotY(nx * max)
    rotX(-ny * max)
  })

  watch(powerSave, (saving) => {
    if (!saving) return
    rotX?.(0)
    rotY?.(0)
  })
}
