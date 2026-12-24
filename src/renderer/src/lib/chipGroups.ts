import type { Tag, TagGroup } from '../../../shared/api'
import { normalizeForSearch } from '../../../shared/search'

export interface ChipSection {
  /** null = "Diğer": hiçbir gruba girmemiş chip'ler. */
  id: number | null
  name: string
  open: boolean
  /** Gruptaki bütün chip'lerin sayısı (görünmeyenler dâhil). */
  total: number
  /** Şu an çizilecek chip'ler. */
  tags: Tag[]
}

/**
 * Kenar çubuğunun bölümleri. Kapalı grupta seçili chip'ler görünür kalır:
 * yoksa listeyi hangi filtrenin daralttığı anlaşılmaz. Arama kayıtlı
 * aç/kapa durumuna dokunmadan bütün gruplara bakar.
 */
export function chipSections(
  tags: Tag[],
  groups: TagGroup[],
  options: { query: string; activeIds: number[]; otherName: string; otherCollapsed: boolean }
): ChipSection[] {
  const q = normalizeForSearch(options.query.trim())
  const known = new Set(groups.map((group) => group.id))
  const section = (id: number | null, name: string, collapsed: boolean): ChipSection => {
    const own = tags.filter((tag) =>
      id === null ? tag.groupId === null || !known.has(tag.groupId) : tag.groupId === id
    )
    const open = !!q || !collapsed
    const visible = q
      ? own.filter((tag) => normalizeForSearch(tag.name).includes(q))
      : open
        ? own
        : own.filter((tag) => options.activeIds.includes(tag.id))
    return { id, name, open, total: own.length, tags: visible }
  }
  const sections = [
    ...groups.map((group) => section(group.id, group.name, group.collapsed)),
    // Hiç grup yokken başlık da yok; kapalı kalmış "Diğer" chip'leri saklamasın.
    section(null, options.otherName, groups.length > 0 && options.otherCollapsed)
  ]
  return q ? sections.filter((item) => item.tags.length > 0) : sections
}

/** Chip'i hedef grubun sonuna koyar. */
export function moveChip(tags: Tag[], id: number, groupId: number | null): Tag[] {
  const moved = tags.find((tag) => tag.id === id)
  if (!moved) return tags
  return [...tags.filter((tag) => tag.id !== id), { ...moved, groupId }]
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** Listeyi verilen kimlik sırasına dizer; sırada olmayanlar (yeni eklenenler) sonda kalır. */
export function applyOrder<T extends { id: number }>(list: T[], ids: number[]): T[] {
  if (ids.length === 0) return list
  const rank = new Map(ids.map((id, index) => [id, index]))
  return [...list].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || 0)
}
