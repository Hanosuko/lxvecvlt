import { computed, ref } from 'vue'
import { album } from '@/data/links'

const SIZE_SUFFIX = /\/\d+x\d+bb\.\w+$/
const WIDTHS = [400, 632, 900, 1200]

const coverUrl = ref(album.fallbackCover)
let started = false

/** Та же обложка нужного размера: CDN Apple сам режет и отдаёт webp. */
export function coverAt(url: string, size: number) {
  return url.replace(SIZE_SUFFIX, `/${size}x${size}bb.webp`)
}

const coverSrcset = computed(() =>
  WIDTHS.map((w) => `${coverAt(coverUrl.value, w)} ${w}w`).join(', '),
)

function load() {
  if (started) return
  started = true
  fetch(`https://itunes.apple.com/lookup?id=${album.itunesId}&country=ru`)
    .then((r) => r.json())
    .then((data) => {
      const art: unknown = data?.results?.[0]?.artworkUrl100
      if (typeof art !== 'string' || !SIZE_SUFFIX.test(art)) return
      // Меняем URL, только если обложка правда другая, иначе качали бы её дважды.
      const fresh = coverAt(art, 632)
      if (fresh !== coverUrl.value) coverUrl.value = fresh
    })
    .catch(() => {
    })
}

export function useAlbumCover() {
  load()
  return { coverUrl, coverSrcset }
}
