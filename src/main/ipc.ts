import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, rename, stat } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import type { ClipRequest, Settings, TagInput, VideoQuery } from '../shared/api'
import { t } from './i18n'
import { exportBackup, importBackup } from './lib/backup'
import { sanitizeFileName, type ClipManager } from './lib/clips'
import { defaultImportFolder, importFiles, readClipboardFiles } from './lib/import'
import type { LibraryWatcher } from './lib/library'
import { convertedPathFor, type MediaJobs } from './lib/media-jobs'
import * as repo from './lib/repo'
import { copyFilesToClipboard, startFileDrag } from './lib/share'
import type { AppWindows } from './windows'

export interface IpcContext {
  db: DatabaseSync
  windows: AppWindows
  library: LibraryWatcher
  media: MediaJobs
  clips: ClipManager
  cacheRoot: string
  iconsRoot: string
  notifyChanged(): void
  applySettings(settings: Settings): void
}

const ICON_EXTENSIONS = ['.svg', '.png', '.webp', '.jpg', '.jpeg']
const TAG_COLOR = /^#[0-9a-f]{6}$/i
const TAG_ICON = /^(lucide:[A-Za-z0-9]+|custom:[\w-]+\.(svg|png|webp|jpe?g))$/

function ids(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value.filter((id): id is number => Number.isInteger(id) && id > 0)
}

function validTag(input: TagInput): TagInput {
  const name = String(input?.name ?? '').trim()
  if (!name || name.length > 40) throw new Error(t('main.chipNameLength'))
  if (!TAG_COLOR.test(input.color)) throw new Error(t('main.invalidColor'))
  if (!TAG_ICON.test(input.icon)) throw new Error(t('main.invalidIcon'))
  return { name, color: input.color, icon: input.icon, groupId: validGroupId(input.groupId) }
}

/** undefined "gruba dokunma", null "grupsuz" demektir. */
function validGroupId(value: unknown): number | null | undefined {
  if (value === undefined) return undefined
  return Number.isInteger(value) && Number(value) > 0 ? Number(value) : null
}

function validGroupName(value: unknown): string {
  const name = String(value ?? '').trim()
  if (!name || name.length > 40) throw new Error(t('main.groupNameLength'))
  return name
}

function parentWindow(event: IpcMainInvokeEvent): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined
}

export function registerIpc(ctx: IpcContext): void {
  const { db } = ctx
  const changed = (): void => ctx.notifyChanged()

  /* klasörler */
  ipcMain.handle('folders:list', () => repo.listFolders(db))

  ipcMain.handle('folders:add', async (event) => {
    const options: Electron.OpenDialogOptions = {
      title: t('main.pickFolder'),
      properties: ['openDirectory']
    }
    const window = parentWindow(event)
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    const existing = repo.listFolders(db).find((folder) => folder.path === result.filePaths[0])
    const folder = existing ?? repo.insertFolder(db, result.filePaths[0])
    await ctx.library.sync(folder.id, !existing)
    ctx.library.refreshWatchers()
    ctx.media.kick()
    changed()
    return repo.getFolder(db, folder.id) ?? folder
  })

  ipcMain.handle('folders:remove', async (_event, folderId: number) => {
    const removed = repo.deleteFolder(db, folderId)
    ctx.library.refreshWatchers()
    await ctx.media.removeCache(removed)
    changed()
  })

  ipcMain.handle('library:import', async (_event, paths: unknown, folderId: unknown) => {
    const list = Array.isArray(paths)
      ? paths.filter((item): item is string => typeof item === 'string')
      : []
    const target = defaultImportFolder(
      db,
      typeof folderId === 'number' ? folderId : repo.getSettings(db).importFolderId
    )
    if (list.length === 0 || target === null) {
      return { imported: 0, skipped: list.length, alreadyInLibrary: 0, folderId: target }
    }
    const result = await importFiles(db, ctx.library, list, target)
    if (result.imported > 0) {
      repo.updateSettings(db, { importFolderId: target })
      ctx.media.kick()
      changed()
    }
    return result
  })

  ipcMain.handle('library:clipboard-files', () => readClipboardFiles())

  ipcMain.handle('library:rescan', async () => {
    await ctx.library.syncAll()
    ctx.media.kick()
    changed()
  })

  /* videolar */
  ipcMain.handle('videos:query', (_event, query: VideoQuery) => repo.queryVideos(db, query))
  ipcMain.handle('videos:stats', () => repo.getStats(db))
  ipcMain.handle('videos:insights', () => repo.getInsights(db))

  ipcMain.handle('videos:favorite', (_event, videoIds: unknown, favorite: boolean) => {
    repo.setFavorite(db, ids(videoIds), !!favorite)
    changed()
  })

  ipcMain.handle('videos:set-tags', (_event, videoId: number, tagIds: unknown) => {
    repo.setVideoTags(db, videoId, ids(tagIds))
    changed()
  })

  ipcMain.handle('videos:toggle-tag', (_event, videoIds: unknown, tagId: number, add: boolean) => {
    repo.addTagToVideos(db, ids(videoIds), tagId, !!add)
    changed()
  })

  ipcMain.handle('videos:reviewed', (_event, videoIds: unknown) => {
    repo.markReviewed(db, ids(videoIds))
    changed()
  })

  ipcMain.handle('videos:rename', async (_event, videoId: number, name: string) => {
    const video = repo.getVideo(db, videoId)
    if (!video) throw new Error(t('main.videoNotFound'))
    const ext = extname(video.path)
    const base = sanitizeFileName(String(name ?? '').replace(new RegExp(`\\${ext}$`, 'i'), ''))
    const target = join(dirname(video.path), `${base}${ext}`)
    if (target === video.path) return video
    // Windows'ta büyük/küçük harf değişikliği aynı dosyadır; başka bir dosyanın üzerine yazma.
    const sameFile = target.toLowerCase() === video.path.toLowerCase()
    if (!sameFile && existsSync(target)) throw new Error(t('main.fileExists'))
    await rename(video.path, target)
    repo.renameVideo(db, videoId, target, basename(target))
    if (video.playback === 'ready' && video.playbackPath !== video.path) {
      const convertedTarget = convertedPathFor(ctx.cacheRoot, videoId, basename(target))
      await rename(video.playbackPath, convertedTarget).catch(() => undefined)
      repo.setConvertedPath(db, videoId, convertedTarget)
    }
    changed()
    return repo.getVideo(db, videoId)
  })

  ipcMain.handle('videos:trash', async (_event, videoIds: unknown) => {
    const videos = repo.getVideos(db, ids(videoIds))
    const trashed: number[] = []
    for (const video of videos) {
      try {
        await shell.trashItem(video.path)
        trashed.push(video.id)
      } catch {
        // Dosya zaten silinmiş olabilir; kaydı yine de kaldır.
        if (!existsSync(video.path)) trashed.push(video.id)
      }
    }
    repo.deleteVideos(db, trashed)
    await ctx.media.removeCache(trashed)
    changed()
    return trashed.length
  })

  ipcMain.on('videos:show-in-folder', (_event, videoId: number) => {
    const video = repo.getVideo(db, videoId)
    if (video) shell.showItemInFolder(video.path)
  })

  /* chip'ler */
  ipcMain.handle('tags:list', () => repo.listTags(db))
  ipcMain.handle('tags:suggest', (_event, videoId: number) => repo.suggestTags(db, videoId))
  ipcMain.handle('tags:create', (_event, input: TagInput) => {
    const tag = repo.createTag(db, validTag(input))
    changed()
    return tag
  })
  ipcMain.handle('tags:update', (_event, tagId: number, input: TagInput) => {
    const tag = repo.updateTag(db, tagId, validTag(input))
    changed()
    return tag
  })
  ipcMain.handle(
    'tags:reorder',
    (_event, tagIds: unknown, moved?: { tagId: number; groupId: unknown }) => {
      repo.reorderTags(
        db,
        ids(tagIds),
        moved && { tagId: moved.tagId, groupId: validGroupId(moved.groupId) ?? null }
      )
      changed()
    }
  )
  ipcMain.handle('tag-groups:list', () => repo.listTagGroups(db))
  ipcMain.handle('tag-groups:create', (_event, name: unknown) => {
    const group = repo.createTagGroup(db, validGroupName(name))
    changed()
    return group
  })
  ipcMain.handle('tag-groups:rename', (_event, groupId: number, name: unknown) => {
    repo.renameTagGroup(db, groupId, validGroupName(name))
    changed()
  })
  ipcMain.handle('tag-groups:delete', (_event, groupId: number) => {
    repo.deleteTagGroup(db, groupId)
    changed()
  })
  ipcMain.handle('tag-groups:reorder', (_event, groupIds: unknown) => {
    repo.reorderTagGroups(db, ids(groupIds))
    changed()
  })
  // Aç/kapa arayüzde anında uygulanıyor; kütüphaneyi baştan sorgulatmaya gerek yok.
  ipcMain.handle('tag-groups:collapse', (_event, groupId: number, collapsed: unknown) =>
    repo.setTagGroupCollapsed(db, groupId, !!collapsed)
  )
  ipcMain.handle('tags:delete', (_event, tagId: number) => {
    repo.deleteTag(db, tagId)
    changed()
  })

  ipcMain.handle('tags:import-icon', async (event) => {
    const options: Electron.OpenDialogOptions = {
      title: t('main.pickIcon'),
      properties: ['openFile'],
      filters: [
        { name: t('main.imageFilter'), extensions: ICON_EXTENSIONS.map((ext) => ext.slice(1)) }
      ]
    }
    const window = parentWindow(event)
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    const source = result.filePaths[0]
    if (result.canceled || !source) return null
    const ext = extname(source).toLowerCase()
    if (!ICON_EXTENSIONS.includes(ext)) throw new Error(t('main.unsupportedType'))
    if ((await stat(source)).size > 1024 * 1024) throw new Error(t('main.iconTooLarge'))
    await mkdir(ctx.iconsRoot, { recursive: true })
    const fileName = `${randomUUID()}${ext}`
    await copyFile(source, join(ctx.iconsRoot, fileName))
    return fileName
  })

  /* paylaşma */
  ipcMain.on('share:drag', (event, videoIds: unknown) => {
    const videos = repo.getVideos(db, ids(videoIds))
    if (videos.length === 0) return
    startFileDrag(
      event.sender,
      videos.map((video) => video.playbackPath),
      join(ctx.cacheRoot, String(videos[0].id), 'thumb.jpg')
    )
    repo.markSent(
      db,
      videos.map((video) => video.id)
    )
    changed()
  })

  ipcMain.handle('share:copy', async (_event, videoIds: unknown) => {
    const videos = repo.getVideos(db, ids(videoIds))
    const ok = await copyFilesToClipboard(videos.map((video) => video.playbackPath))
    if (ok) {
      repo.markSent(
        db,
        videos.map((video) => video.id)
      )
      changed()
    }
    return ok
  })

  ipcMain.handle('share:copy-path', (_event, filePath: string) =>
    ctx.clips.extraSharePaths.has(filePath) ? copyFilesToClipboard([filePath]) : false
  )

  /* klipler */
  ipcMain.handle('clips:create', (_event, request: ClipRequest) => ctx.clips.create(request))
  ipcMain.on('clips:cancel', () => ctx.clips.cancel())

  /* ayarlar ve yedek */
  ipcMain.handle('settings:get', () => repo.getSettings(db))
  ipcMain.handle('settings:update', (_event, patch: Partial<Settings>) => {
    const settings = repo.updateSettings(db, patch)
    ctx.applySettings(settings)
    return settings
  })

  ipcMain.handle('backup:export', async (event) => {
    const options: Electron.SaveDialogOptions = {
      title: t('main.saveBackup'),
      defaultPath: join(
        app.getPath('documents'),
        `${t('main.backupFileName')}-${new Date().toISOString().slice(0, 10)}.json`
      ),
      filters: [{ name: t('main.backupFilter'), extensions: ['json'] }]
    }
    const window = parentWindow(event)
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return null
    return exportBackup(db, ctx.iconsRoot, result.filePath)
  })

  ipcMain.handle('backup:import', async (event) => {
    const options: Electron.OpenDialogOptions = {
      title: t('main.loadBackup'),
      properties: ['openFile'],
      filters: [{ name: t('main.backupFilter'), extensions: ['json'] }]
    }
    const window = parentWindow(event)
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || !result.filePaths[0]) return null
    const summary = await importBackup(db, ctx.iconsRoot, result.filePaths[0])
    changed()
    return summary
  })

  /* pencereler */
  ipcMain.on('quick:hide', () => ctx.windows.hideQuick())
  ipcMain.on('quick:open-in-main', (_event, videoId: number) => {
    ctx.windows.hideQuick()
    const main = ctx.windows.showMain()
    const send = (): void => main.webContents.send('video:open', videoId)
    if (main.webContents.isLoading()) main.webContents.once('did-finish-load', send)
    else send()
  })
}
