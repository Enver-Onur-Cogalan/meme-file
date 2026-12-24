import {
  Check,
  Folder,
  FolderInput,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X
} from 'lucide-react'
import { AnimatePresence, motion, useMotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Tag, TagGroup } from '../../../shared/api'
import { confirmDeleteGroup, confirmDeleteTag, moveTagToGroup } from '../lib/actions'
import { applyOrder, chipSections, moveItem } from '../lib/chipGroups'
import { useT } from '../lib/i18n'
import { spring, useFeel } from '../lib/motion'
import { play } from '../lib/sound'
import { useStore } from '../lib/store'
import { tiltFor } from '../lib/tags'
import { ChipGroupHeader } from './ChipGroupHeader'
import type { MenuState } from './ContextMenu'
import { TagSticker } from './TagSticker'

/** Sürükleme sayılması için gereken en küçük hareket; altında kalan hareket tıklamadır. */
const DRAG_THRESHOLD = 6
/** Sürüklerken kenar çubuğunun ucuna bu kadar yaklaşınca liste kayar. */
const SCROLL_EDGE = 36

type DragKind = 'chip' | 'group'
interface Slot {
  id: number
  cx: number
  cy: number
}
interface DragStart {
  kind: DragKind
  id: number
  x: number
  y: number
  moved: boolean
  /** Sürükleme başındaki konumlar; chip'ler yer değiştirirken ölçmek sırayı oynak yapıyordu. */
  slots: Slot[]
  scroller: Element | null
  scrollTop: number
  /**
   * Bırakınca kaydedilecek sonuç. State'ten okunmaz: hızlı bırakmada son
   * hareket henüz çizilmemiş oluyor ve bir önceki hedef kaydediliyordu.
   */
  ids: number[] | null
  dropGroup: number | null | undefined
}

const centerOf = (id: number, node: HTMLElement): Slot => {
  const rect = node.getBoundingClientRect()
  return { id, cx: rect.x + rect.width / 2, cy: rect.y + rect.height / 2 }
}

const sameOrder = (a: { id: number }[], b: { id: number }[]): boolean =>
  a.length === b.length && a.every((item, i) => item.id === b[i].id)

export function ChipList({ onMenu }: { onMenu(menu: MenuState): void }): React.JSX.Element {
  const {
    tags,
    tagGroups,
    otherCollapsed,
    tagIds,
    toggleTagFilter,
    toggleTagGroup,
    openChipEditor,
    openGroupEditor
  } = useStore()
  const t = useT()
  const feel = useFeel()
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [order, setOrder] = useState<Tag[]>(tags)
  const [groupOrder, setGroupOrder] = useState<TagGroup[]>(tagGroups)
  const [dragging, setDragging] = useState<{ kind: DragKind; id: number } | null>(null)
  /** Chip'in bırakılacağı başka grup; undefined = kendi grubunda, null = "Diğer". */
  const [dropGroup, setDropGroup] = useState<number | null | undefined>(undefined)
  const ghostX = useMotionValue(0)
  const ghostY = useMotionValue(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const chipNodes = useRef(new Map<number, HTMLElement>())
  const sectionNodes = useRef(new Map<number | null, HTMLElement>())
  const start = useRef<DragStart | null>(null)
  // Sürükleme bittiğinde tarayıcının ürettiği tıklama filtreyi ya da grubu açmasın.
  const suppressClick = useRef(false)
  const stopListening = useRef<(() => void) | null>(null)
  useEffect(() => () => stopListening.current?.(), [])

  // Sürükleme sırasında dışarıdan gelen liste yazılmaz; bitince eşitlenir.
  if (!dragging && order !== tags) setOrder(tags)
  if (!dragging && groupOrder !== tagGroups) setGroupOrder(tagGroups)

  const grouped = groupOrder.length > 0
  const sections = useMemo(
    () =>
      chipSections(order, groupOrder, {
        query,
        activeIds: tagIds,
        otherName: t('chipGroup.other'),
        otherCollapsed
      }),
    [order, groupOrder, query, tagIds, otherCollapsed, t]
  )
  const filtered = useMemo(() => sections.flatMap((section) => section.tags), [sections])

  // "/" tuşu aramayı açar (bir yazı alanında değilsek).
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const state = useStore.getState()
      if (event.key !== '/' || event.target instanceof HTMLInputElement) return
      if (
        state.playerId !== null ||
        state.chipEditor ||
        state.groupEditor ||
        state.clip ||
        state.settingsOpen
      )
        return
      event.preventDefault()
      setSearching(true)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const closeSearch = (): void => {
    setSearching(false)
    setQuery('')
  }

  const canReorder = !query.trim()

  /** İmlecin altındaki (aradaysa en yakın) bölüm; kenar çubuğunun dışındaysa undefined. */
  const sectionAt = (x: number, y: number): number | null | undefined => {
    const bounds = start.current?.scroller?.getBoundingClientRect()
    if (bounds && (x < bounds.left || x > bounds.right)) return undefined
    let found: number | null | undefined
    let best = Infinity
    for (const [id, node] of sectionNodes.current) {
      const rect = node.getBoundingClientRect()
      const distance = Math.max(rect.top - y, y - rect.bottom, 0)
      if (distance < best) {
        best = distance
        found = id
      }
    }
    return found
  }

  const beginDrag = (drag: DragStart): void => {
    drag.moved = true
    if (drag.kind === 'group') {
      drag.slots = tagGroups.flatMap((group) => {
        const header = sectionNodes.current.get(group.id)?.querySelector('button')
        return header ? [centerOf(group.id, header)] : []
      })
    } else {
      const home = tags.find((tag) => tag.id === drag.id)?.groupId
      drag.slots = tags.flatMap((tag) => {
        const node = chipNodes.current.get(tag.id)
        return node && tag.groupId === home ? [centerOf(tag.id, node)] : []
      })
    }
    setDragging({ kind: drag.kind, id: drag.id })
  }

  const dragTo = (drag: DragStart, x: number, y: number): void => {
    const { scroller } = drag
    if (scroller) {
      const rect = scroller.getBoundingClientRect()
      if (y < rect.top + SCROLL_EDGE) scroller.scrollTop -= 14
      else if (y > rect.bottom - SCROLL_EDGE) scroller.scrollTop += 14
    }
    if (drag.kind === 'chip' && grouped) {
      const home = tags.find((tag) => tag.id === drag.id)?.groupId ?? null
      const target = sectionAt(x, y)
      ghostX.set(x)
      ghostY.set(y)
      if (target !== undefined && target !== home) {
        drag.dropGroup = target
        setDropGroup(target)
        setOrder(tags)
        return
      }
      drag.dropGroup = undefined
      setDropGroup(undefined)
    }
    const scrolled = scroller ? scroller.scrollTop - drag.scrollTop : 0
    let nearest: Slot | null = null
    let best = Infinity
    for (const slot of drag.slots) {
      const dx = drag.kind === 'group' ? 0 : slot.cx - x
      const distance = Math.hypot(dx, slot.cy - y - scrolled)
      if (distance < best) {
        best = distance
        nearest = slot
      }
    }
    if (!nearest) return
    const targetId = nearest.id
    const reorder = <T extends { id: number }>(base: T[], current: T[]): T[] => {
      const from = base.findIndex((item) => item.id === drag.id)
      const to = base.findIndex((item) => item.id === targetId)
      if (from === -1 || to === -1) return current
      const next = moveItem(base, from, to)
      drag.ids = next.map((item) => item.id)
      return sameOrder(current, next) ? current : next
    }
    if (drag.kind === 'group') setGroupOrder((current) => reorder(tagGroups, current))
    else setOrder((current) => reorder(tags, current))
  }

  const endDrag = (commit: boolean): void => {
    stopListening.current?.()
    const drag = start.current
    start.current = null
    if (!drag?.moved) return
    suppressClick.current = true
    // Chip başka gruba geçince düğmesi yeniden kurulur ve tıklama hiç gelmeyebilir.
    setTimeout(() => (suppressClick.current = false), 0)
    if (commit) {
      if (drag.kind === 'group') {
        const groups = applyOrder(useStore.getState().tagGroups, drag.ids ?? [])
        useStore.setState({ tagGroups: groups })
        void window.api.reorderTagGroups(groups.map((group) => group.id))
      } else if (drag.dropGroup !== undefined) {
        play('chip')
        void moveTagToGroup(drag.id, drag.dropGroup)
      } else {
        const ordered = applyOrder(useStore.getState().tags, drag.ids ?? [])
        useStore.setState({ tags: ordered })
        void window.api.reorderTags(ordered.map((tag) => tag.id))
      }
    }
    setDropGroup(undefined)
    setDragging(null)
  }

  const onPointerDown = (event: React.PointerEvent, kind: DragKind, id: number): void => {
    if (!canReorder || event.button !== 0) return
    const scroller = event.currentTarget.closest('.sidebar')
    start.current = {
      kind,
      id,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      slots: [],
      scroller,
      scrollTop: scroller?.scrollTop ?? 0,
      ids: null,
      dropGroup: undefined
    }
    /*
      Hareketi düğme değil pencere dinler: sıra değişince React düğmeyi DOM'da
      taşıyor, tarayıcı da yakalamayı bırakıyordu; bırakma hiç gelmiyordu.
    */
    stopListening.current?.()
    const up = (): void => endDrag(true)
    const cancel = (): void => endDrag(false)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
    stopListening.current = () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
      stopListening.current = null
    }
  }

  const onPointerMove = (event: PointerEvent): void => {
    const drag = start.current
    if (!drag) return
    // Düğme görmediğimiz bir anda bırakılmış.
    if (event.buttons === 0) return endDrag(false)
    if (
      !drag.moved &&
      Math.max(Math.abs(event.clientX - drag.x), Math.abs(event.clientY - drag.y)) > DRAG_THRESHOLD
    ) {
      beginDrag(drag)
    }
    if (drag.moved) dragTo(drag, event.clientX, event.clientY)
  }

  const chipMenu = (tag: Tag, x: number, y: number): void =>
    onMenu({
      x,
      y,
      items: [
        { label: t('common.edit'), icon: Pencil, onSelect: () => openChipEditor(tag) },
        {
          label: t('chipGroup.moveTo'),
          icon: FolderInput,
          onSelect: () =>
            grouped
              ? onMenu({
                  x,
                  y,
                  items: [
                    ...[...tagGroups, { id: null, name: t('chipGroup.other') }].map((group) => ({
                      label: group.name,
                      icon: group.id === tag.groupId ? Check : Folder,
                      onSelect: () => {
                        if (group.id !== tag.groupId) void moveTagToGroup(tag.id, group.id)
                      }
                    })),
                    {
                      label: t('chipGroup.new'),
                      icon: FolderPlus,
                      separatorBefore: true,
                      onSelect: () => openGroupEditor(null, tag)
                    }
                  ]
                })
              : openGroupEditor(null, tag)
        },
        {
          label: t('common.delete'),
          icon: Trash2,
          danger: true,
          onSelect: () => void confirmDeleteTag(tag)
        }
      ]
    })

  const groupMenu = (group: TagGroup, x: number, y: number): void =>
    onMenu({
      x,
      y,
      items: [
        {
          label: t('chipGroup.renameTitle'),
          icon: Pencil,
          onSelect: () => openGroupEditor(group)
        },
        {
          label: t('chipGroup.delete'),
          icon: Trash2,
          danger: true,
          onSelect: () => void confirmDeleteGroup(group)
        }
      ]
    })

  const renderChip = (tag: Tag): React.JSX.Element => {
    const active = tagIds.includes(tag.id)
    const held = dragging?.kind === 'chip' && dragging.id === tag.id
    const leaving = held && dropGroup !== undefined
    return (
      <motion.button
        key={tag.id}
        ref={(node) => {
          if (!node) return
          chipNodes.current.set(tag.id, node)
          // Chip grup değiştirince eski düğme yenisinden sonra kalkabilir; yalnız kendini silsin.
          return () => {
            if (chipNodes.current.get(tag.id) === node) chipNodes.current.delete(tag.id)
          }
        }}
        layout
        initial={{ opacity: 0, scale: 0.5, rotate: -20 }}
        animate={{
          opacity: leaving ? 0.3 : 1,
          scale: held && !leaving ? 1.12 : 1,
          rotate: 0,
          zIndex: held ? 10 : 0
        }}
        exit={{ opacity: 0, scale: 0.5 }}
        whileHover={held ? undefined : { y: feel.lift / 2, rotate: 0, scale: feel.grow }}
        whileTap={held ? undefined : { scale: feel.press }}
        transition={spring}
        onPointerDown={(event) => onPointerDown(event, 'chip', tag.id)}
        // Tıklama (fare ya da klavye) filtreyi açıp kapatır.
        onClick={() => {
          if (suppressClick.current) return
          play('chip')
          toggleTagFilter(tag.id)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          chipMenu(tag, event.clientX, event.clientY)
        }}
        title={t('nav.chipHint')}
        className={`max-w-full touch-none rounded-full ${held ? 'cursor-grabbing shadow-[3px_4px_0_var(--color-ink)]' : ''} ${
          active && !held ? 'shadow-[2px_3px_0_var(--color-text)]' : ''
        }`}
      >
        <TagSticker
          tag={tag}
          size="md"
          count
          tilt={active || held ? 0 : tiltFor(tag.id) * feel.tilt}
        />
      </motion.button>
    )
  }

  const newChip = (
    <motion.button
      key="new"
      layout
      whileHover={{ rotate: -3, scale: 1.04 }}
      whileTap={{ scale: 0.94 }}
      onClick={() => openChipEditor(null)}
      className="flex h-[30px] items-center gap-1 self-start rounded-full border-[1.5px] border-dashed border-dim px-[11px] text-[13px] font-semibold text-mute hover:text-text"
    >
      <Plus size={14} />
      {t('common.new')}
    </motion.button>
  )

  const ghost =
    dragging?.kind === 'chip' && dropGroup !== undefined
      ? tags.find((tag) => tag.id === dragging.id)
      : undefined

  return (
    <div className="flex flex-col gap-2.5 px-3">
      <div className="flex h-5 items-center justify-between gap-2">
        <AnimatePresence mode="wait" initial={false}>
          {searching ? (
            <motion.div
              key="search"
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: '100%' }}
              exit={{ opacity: 0, width: 0 }}
              transition={spring}
              className="flex items-center gap-1.5 overflow-hidden"
            >
              <Search size={13} className="shrink-0 text-dim" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onBlur={() => !query && setSearching(false)}
                onKeyDown={(event) => {
                  event.stopPropagation()
                  if (event.key === 'Escape') closeSearch()
                  if (event.key === 'Enter' && filtered.length === 1) {
                    toggleTagFilter(filtered[0].id)
                    closeSearch()
                  }
                }}
                placeholder={t('nav.chipSearch')}
                className="min-w-0 grow bg-transparent text-xs font-semibold outline-none placeholder:text-dim"
              />
              <span className="shrink-0 font-mono text-[10px] text-dim">
                {filtered.length}/{order.length}
              </span>
              <button
                onClick={closeSearch}
                aria-label={t('common.close')}
                className="shrink-0 text-dim hover:text-text"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="label"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex w-full items-center justify-between"
            >
              <span className="text-xs font-bold text-dim">{t('nav.chips')}</span>
              <span className="flex items-center gap-2.5">
                {(grouped || order.length > 6) && (
                  <button
                    onClick={() => {
                      setSearching(true)
                      requestAnimationFrame(() => inputRef.current?.focus())
                    }}
                    title={t('nav.chipSearchHint')}
                    className="text-dim hover:text-text"
                  >
                    <Search size={13} />
                  </button>
                )}
                <button
                  onClick={() => openGroupEditor(null)}
                  title={t('nav.addChipGroup')}
                  aria-label={t('nav.addChipGroup')}
                  className="text-dim hover:text-text"
                >
                  <FolderPlus size={15} />
                </button>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {sections.map((section) => {
        const group = groupOrder.find((item) => item.id === section.id)
        return (
          <motion.div
            key={section.id ?? 'other'}
            layout="position"
            transition={spring}
            ref={(node) => {
              if (!node) return
              sectionNodes.current.set(section.id, node)
              return () => {
                sectionNodes.current.delete(section.id)
              }
            }}
            className="chip-section flex flex-col gap-2.5"
          >
            {grouped && (
              <ChipGroupHeader
                section={section}
                dragging={dragging?.kind === 'group' && dragging.id === section.id}
                dropTarget={dropGroup !== undefined && dropGroup === section.id}
                title={group ? `${section.name}\n${t('nav.chipGroupHint')}` : section.name}
                onPointerDown={(event) => group && onPointerDown(event, 'group', group.id)}
                onClick={() => {
                  // Aramada bütün gruplar zaten açık; tıklama kayıtlı durumu gizlice değiştirmesin.
                  if (suppressClick.current || query.trim()) return
                  play('click')
                  toggleTagGroup(section.id)
                }}
                onContextMenu={(event) => {
                  event.preventDefault()
                  if (group) groupMenu(group, event.clientX, event.clientY)
                }}
              />
            )}
            {(!grouped || section.tags.length > 0 || (section.open && group)) && (
              <motion.div layout className="relative flex flex-wrap gap-x-1.5 gap-y-2">
                <AnimatePresence initial={false} mode="popLayout">
                  {section.tags.map(renderChip)}
                </AnimatePresence>
                {grouped && section.total === 0 && (
                  <span className="px-1 text-xs text-dim">{t('chipGroup.empty')}</span>
                )}
                {!grouped && newChip}
              </motion.div>
            )}
          </motion.div>
        )
      })}
      {filtered.length === 0 && query.trim() && (
        <span className="py-1 text-xs text-dim">{t('nav.chipNotFound')}</span>
      )}
      {(grouped || sections.length === 0) && newChip}
      {ghost && (
        <motion.div
          style={{ x: ghostX, y: ghostY }}
          className="pointer-events-none fixed top-0 left-0 z-50"
        >
          <div className="-translate-x-1/2 -translate-y-1/2">
            <TagSticker tag={ghost} size="md" count tilt={-4 * feel.tilt} />
          </div>
        </motion.div>
      )}
    </div>
  )
}
