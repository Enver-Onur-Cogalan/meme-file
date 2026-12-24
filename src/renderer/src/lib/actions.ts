import {
  Copy,
  FolderOpen,
  Film,
  PenLine,
  Play,
  Scissors,
  Shrink,
  Star,
  StarOff,
  Tags,
  Trash2
} from 'lucide-react'
import type { Tag, TagGroup, Video } from '../../../shared/api'
import { moveChip } from './chipGroups'
import type { MenuItem } from '../components/ContextMenu'
import { markInternalDrag } from './dragState'
import { useStore } from './store'
import { play } from './sound'
import { t } from './i18n'

export async function copyVideos(ids: number[]): Promise<void> {
  if (ids.length === 0) return
  const ok = await window.api.copyVideos(ids)
  const { showToast } = useStore.getState()
  if (!ok) showToast(t('common.copyFailed'), 'error')
  else
    showToast(ids.length > 1 ? t('common.copiedMany', { count: ids.length }) : t('common.copied'))
}

export function dragVideos(ids: number[]): void {
  play('drag')
  if (ids.length === 0) return
  markInternalDrag()
  window.api.startDrag(ids)
}

/** Sürüklenen / yapıştırılan dosyaları kütüphaneye ekler ve sonucu bildirir. */
export async function importPaths(paths: string[]): Promise<void> {
  const store = useStore.getState()
  if (paths.length === 0) return
  try {
    const result = await window.api.importFiles(paths)
    if (result.folderId === null) return store.showToast(t('import.noFolderTitle'), 'error')
    if (result.imported > 0) {
      store.showToast(t('import.done', { count: result.imported }))
    } else if (result.alreadyInLibrary > 0) {
      store.showToast(t('import.already', { count: result.alreadyInLibrary }), 'info')
    } else {
      store.showToast(t('import.none'), 'error')
    }
  } catch (e) {
    store.showToast(errorMessage(e, t('import.none')), 'error')
  }
}

export async function trashVideos(videos: Video[]): Promise<void> {
  if (videos.length === 0) return
  const store = useStore.getState()
  const ok = await store.confirm({
    title: videos.length > 1 ? t('trash.titleMany', { count: videos.length }) : t('trash.title'),
    text: (videos.length === 1 ? `"${videos[0].name}"\n\n` : '') + t('trash.text'),
    confirmLabel: t('trash.confirm'),
    danger: true
  })
  if (!ok) return
  try {
    const count = await window.api.trashVideos(videos.map((video) => video.id))
    if (videos.some((video) => video.id === store.playerId)) store.openPlayer(null)
    store.showToast(count > 1 ? t('trash.doneMany', { count }) : t('trash.done'), 'info')
  } catch (e) {
    store.showToast(errorMessage(e, t('trash.failed')), 'error')
  }
}

export async function confirmDeleteTag(tag: Tag): Promise<boolean> {
  const ok = await useStore.getState().confirm({
    title: t('tag.deleteTitle', { name: tag.name }),
    text: t('tag.deleteText', { count: tag.count }),
    confirmLabel: t('tag.delete'),
    danger: true
  })
  if (ok) await window.api.deleteTag(tag.id)
  return ok
}

/** Chip'i gruba taşır (null = "Diğer"); ekranda beklemeden görünür. */
export async function moveTagToGroup(tagId: number, groupId: number | null): Promise<void> {
  const tags = moveChip(useStore.getState().tags, tagId, groupId)
  useStore.setState({ tags })
  try {
    await window.api.reorderTags(
      tags.map((tag) => tag.id),
      { tagId, groupId }
    )
  } catch (e) {
    useStore.getState().showToast(errorMessage(e, t('chipGroup.saveFailed')), 'error')
    await useStore.getState().refresh()
  }
}

export async function confirmDeleteGroup(group: TagGroup): Promise<void> {
  const ok = await useStore.getState().confirm({
    title: t('chipGroup.deleteTitle', { name: group.name }),
    text: t('chipGroup.deleteText'),
    confirmLabel: t('chipGroup.delete'),
    danger: true
  })
  if (ok) await window.api.deleteTagGroup(group.id)
}

export async function toggleFavorite(videos: Video[]): Promise<void> {
  if (videos.length === 0) return
  const favorite = !videos.every((video) => video.favorite)
  await window.api.setFavorite(
    videos.map((video) => video.id),
    favorite
  )
  useStore.getState().showToast(favorite ? t('favorite.added') : t('favorite.removed'), 'info')
}

export function videoMenu(video: Video, selection: Video[]): MenuItem[] {
  const store = useStore.getState()
  const targets = selection.some((v) => v.id === video.id) ? selection : [video]
  const many = targets.length > 1
  const allFavorite = targets.every((v) => v.favorite)
  const items: MenuItem[] = [
    {
      label: t('menu.play'),
      icon: Play,
      hint: 'Enter',
      onSelect: () => store.openPlayer(video.id)
    },
    {
      label: many ? t('menu.copyMany', { count: targets.length }) : t('common.copy'),
      icon: Copy,
      hint: 'Ctrl C',
      onSelect: () => void copyVideos(targets.map((v) => v.id))
    },
    {
      label: allFavorite ? t('menu.removeFavorite') : t('menu.addFavorite'),
      icon: allFavorite ? StarOff : Star,
      hint: 'F',
      onSelect: () => void toggleFavorite(targets)
    },
    {
      label: t('menu.newChip'),
      icon: Tags,
      onSelect: () =>
        store.openChipEditor(
          null,
          targets.map((v) => v.id)
        )
    }
  ]
  if (!many) {
    items.push(
      {
        label: t('menu.trim'),
        icon: Scissors,
        separatorBefore: true,
        onSelect: () => store.openClip(video.id, 'trim')
      },
      { label: t('menu.fit'), icon: Shrink, onSelect: () => store.openClip(video.id, 'fit') },
      { label: t('menu.gif'), icon: Film, onSelect: () => store.openClip(video.id, 'gif') },
      {
        label: t('menu.showInFolder'),
        icon: FolderOpen,
        separatorBefore: true,
        onSelect: () => window.api.showInFolder(video.id)
      },
      {
        label: t('menu.rename'),
        icon: PenLine,
        hint: 'F2',
        onSelect: () => store.openRename(video.id)
      }
    )
  }
  items.push({
    label: many ? t('menu.trashMany', { count: targets.length }) : t('menu.trash'),
    icon: Trash2,
    hint: 'Del',
    danger: true,
    separatorBefore: many,
    onSelect: () => void trashVideos(targets)
  })
  return items
}

/** IPC hatalarındaki "Error invoking remote method ..." ön ekini temizler. */
export function errorMessage(error: unknown, fallback = t('common.somethingWrong')): string {
  if (!(error instanceof Error)) return fallback
  return error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') || fallback
}
