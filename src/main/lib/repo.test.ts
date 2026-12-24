import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrate } from './db'
import * as repo from './repo'

let db: DatabaseSync
let folderId: number

const file = (name: string, size = 1000): repo.ScannedFile => ({
  path: `/memeler/${name}`,
  name,
  size,
  modifiedAt: 1000
})

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  migrate(db)
  db.exec('DELETE FROM tags')
  folderId = repo.insertFolder(db, '/memeler').id
})

const names = (videos: { name: string }[]): string[] => videos.map((v) => v.name).sort()

describe('syncFolder', () => {
  it('ilk taramada videolar kütüphaneye, sonradan gelenler Gelen Kutusuna düşer', () => {
    repo.syncFolder(db, folderId, [file('a.mp4')], true)
    repo.syncFolder(db, folderId, [file('a.mp4'), file('b.mp4')], false)
    expect(names(repo.queryVideos(db, { view: 'inbox' }))).toEqual(['b.mp4'])
    expect(repo.getStats(db)).toMatchObject({ total: 2, inbox: 1 })
  })

  it('silinen dosyayı kayıp işaretler, geri gelince chip’leri korur', () => {
    repo.syncFolder(db, folderId, [file('a.mp4')], true)
    const [video] = repo.queryVideos(db, { view: 'library' })
    const tag = repo.createTag(db, { name: 'komik', color: '#f5c542', icon: 'lucide:Laugh' })
    repo.setVideoTags(db, video.id, [tag.id])

    repo.syncFolder(db, folderId, [], false)
    expect(repo.queryVideos(db, { view: 'library' })).toHaveLength(0)

    repo.syncFolder(db, folderId, [file('a.mp4')], false)
    expect(repo.queryVideos(db, { view: 'library' })[0].tagIds).toEqual([tag.id])
  })

  it('yeniden adlandırılan dosya aynı içerik özetiyle chip’lerini devralır', () => {
    repo.syncFolder(db, folderId, [file('eski.mp4')], true)
    const [old] = repo.queryVideos(db, { view: 'library' })
    const tag = repo.createTag(db, { name: 'efsane', color: '#f59a3d', icon: 'lucide:Flame' })
    repo.setVideoTags(db, old.id, [tag.id])
    repo.setFavorite(db, [old.id], true)
    repo.saveMediaInfo(db, old.id, {
      durationMs: 1000,
      width: 10,
      height: 10,
      hasAudio: true,
      quickHash: 'h1'
    })

    repo.syncFolder(db, folderId, [file('yeni.mp4')], false)
    const [renamed] = repo.queryVideos(db, { view: 'library' })
    repo.saveMediaInfo(db, renamed.id, {
      durationMs: 1000,
      width: 10,
      height: 10,
      hasAudio: true,
      quickHash: 'h1'
    })

    const [result] = repo.queryVideos(db, { view: 'library', text: 'efsane' })
    expect(result).toMatchObject({
      name: 'yeni.mp4',
      favorite: true,
      status: 'library',
      tagIds: [tag.id]
    })
    expect(db.prepare('SELECT count(*) AS n FROM videos').get()).toEqual({ n: 1 })
  })
})

describe('queryVideos', () => {
  beforeEach(() => {
    repo.syncFolder(
      db,
      folderId,
      [file('kedi-klavye-bastı.mp4'), file('valorant clutch.mp4'), file('bruh.mp4')],
      true
    )
  })

  const byName = (name: string): number =>
    repo.queryVideos(db, { view: 'library' }).find((v) => v.name === name)!.id

  it('Türkçe karakterden bağımsız ve önek ile arar', () => {
    expect(names(repo.queryVideos(db, { view: 'library', text: 'basti' }))).toEqual([
      'kedi-klavye-bastı.mp4'
    ])
    expect(names(repo.queryVideos(db, { view: 'library', text: 'KLAV' }))).toEqual([
      'kedi-klavye-bastı.mp4'
    ])
    expect(names(repo.queryVideos(db, { view: 'library', text: '"; DROP' }))).toEqual([])
  })

  it('chip filtresi VE / VEYA modlarında çalışır, chip adıyla da aranır', () => {
    const komik = repo.createTag(db, { name: 'komik', color: '#f5c542', icon: 'lucide:Laugh' })
    const tepki = repo.createTag(db, { name: 'tepki', color: '#5cc3e8', icon: 'lucide:Zap' })
    repo.addTagToVideos(db, [byName('bruh.mp4'), byName('kedi-klavye-bastı.mp4')], komik.id, true)
    repo.addTagToVideos(db, [byName('bruh.mp4'), byName('valorant clutch.mp4')], tepki.id, true)

    const and = repo.queryVideos(db, {
      view: 'library',
      tagIds: [komik.id, tepki.id],
      tagMode: 'and'
    })
    const or = repo.queryVideos(db, {
      view: 'library',
      tagIds: [komik.id, tepki.id],
      tagMode: 'or'
    })
    expect(names(and)).toEqual(['bruh.mp4'])
    expect(or).toHaveLength(3)
    expect(names(repo.queryVideos(db, { view: 'library', text: 'tepk' }))).toEqual([
      'bruh.mp4',
      'valorant clutch.mp4'
    ])
    expect(repo.listTags(db).map((t) => t.count)).toEqual([2, 2])

    repo.deleteTag(db, tepki.id)
    expect(repo.queryVideos(db, { view: 'library', text: 'tepki' })).toHaveLength(0)
  })

  it('en çok gönderilenler ve kopyalar görünümleri', () => {
    repo.markSent(db, [byName('bruh.mp4')])
    repo.markSent(db, [byName('bruh.mp4'), byName('valorant clutch.mp4')])
    expect(repo.queryVideos(db, { view: 'most-sent' }).map((v) => v.name)).toEqual([
      'bruh.mp4',
      'valorant clutch.mp4'
    ])

    const info = { durationMs: 1, width: 1, height: 1, hasAudio: false, quickHash: 'same' }
    repo.saveMediaInfo(db, byName('bruh.mp4'), info)
    repo.saveMediaInfo(db, byName('valorant clutch.mp4'), info)
    expect(repo.queryVideos(db, { view: 'duplicates' })).toHaveLength(2)
    expect(repo.getStats(db).duplicates).toBe(2)
  })
})

describe('renameVideo / deleteVideos', () => {
  it('yeniden adlandırınca chip’ler kalır ve yeni adla aranır', () => {
    repo.syncFolder(db, folderId, [file('eski ad.mp4')], true)
    const [video] = repo.queryVideos(db, { view: 'library' })
    const tag = repo.createTag(db, { name: 'komik', color: '#f5c542', icon: 'lucide:Laugh' })
    repo.setVideoTags(db, video.id, [tag.id])

    repo.renameVideo(db, video.id, '/memeler/yepyeni şaka.mp4', 'yepyeni şaka.mp4')
    const [renamed] = repo.queryVideos(db, { view: 'library', text: 'saka' })
    expect(renamed).toMatchObject({ id: video.id, name: 'yepyeni şaka.mp4', tagIds: [tag.id] })
    expect(repo.queryVideos(db, { view: 'library', text: 'eski' })).toHaveLength(0)

    // Watcher sonradan yeni yolu görünce aynı kaydı tanımalı, yeni video açmamalı.
    repo.syncFolder(db, folderId, [file('yepyeni şaka.mp4')], false)
    expect(repo.getStats(db)).toMatchObject({ total: 1, inbox: 0 })
  })

  it('silinen videolar arama indeksinden de çıkar', () => {
    repo.syncFolder(db, folderId, [file('a.mp4'), file('b.mp4')], true)
    const [first] = repo.queryVideos(db, { view: 'library', text: 'a' })
    repo.deleteVideos(db, [first.id])
    expect(repo.queryVideos(db, { view: 'library' }).map((v) => v.name)).toEqual(['b.mp4'])
    expect(db.prepare('SELECT count(*) AS n FROM videos_fts').get()).toEqual({ n: 1 })
  })
})

describe('chip sırası', () => {
  it('yeni chip sona eklenir, sıralama kalıcıdır', () => {
    const a = repo.createTag(db, { name: 'a', color: '#f5c542', icon: 'lucide:Tag' })
    const b = repo.createTag(db, { name: 'b', color: '#f5c542', icon: 'lucide:Tag' })
    const c = repo.createTag(db, { name: 'c', color: '#f5c542', icon: 'lucide:Tag' })
    expect(repo.listTags(db).map((tag) => tag.name)).toEqual(['a', 'b', 'c'])

    repo.reorderTags(db, [c.id, a.id, b.id])
    expect(repo.listTags(db).map((tag) => tag.name)).toEqual(['c', 'a', 'b'])

    // Sonradan eklenen chip en sona gider, sıralama bozulmaz.
    repo.createTag(db, { name: 'd', color: '#f5c542', icon: 'lucide:Tag' })
    expect(repo.listTags(db).map((tag) => tag.name)).toEqual(['c', 'a', 'b', 'd'])
  })
})

describe('suggestTags', () => {
  it('benzer adlı videolarda kullanılan chip’leri ve adı geçen chip’i önerir', () => {
    const gaming = repo.createTag(db, { name: 'oyun', color: '#f2665a', icon: 'lucide:Gamepad2' })
    const epic = repo.createTag(db, { name: 'efsane', color: '#f59a3d', icon: 'lucide:Flame' })
    const cat = repo.createTag(db, { name: 'kedi', color: '#ee7fb4', icon: 'lucide:Cat' })

    repo.syncFolder(
      db,
      folderId,
      [file('valorant clutch 1.mp4'), file('valorant ace 2.mp4'), file('kedi dans.mp4')],
      true
    )
    const byName = (name: string): number =>
      repo.queryVideos(db, { view: 'library' }).find((v) => v.name === name)!.id
    repo.addTagToVideos(
      db,
      [byName('valorant clutch 1.mp4'), byName('valorant ace 2.mp4')],
      gaming.id,
      true
    )
    repo.addTagToVideos(db, [byName('valorant clutch 1.mp4')], epic.id, true)
    // epic sadece tek videoda: benzerlik eşiğini geçmemeli
    repo.addTagToVideos(db, [byName('kedi dans.mp4')], cat.id, true)

    // Yeni gelen video: adında "valorant" geçiyor.
    repo.syncFolder(
      db,
      folderId,
      [
        file('valorant clutch 1.mp4'),
        file('valorant ace 2.mp4'),
        file('kedi dans.mp4'),
        file('valorant 1v4.mp4')
      ],
      false
    )
    const fresh = repo.queryVideos(db, { view: 'inbox' })[0]
    const suggestions = repo.suggestTags(db, fresh.id)

    expect(suggestions).toEqual([gaming.id])
    expect(suggestions).not.toContain(epic.id)
    expect(suggestions).not.toContain(cat.id)
  })

  it('zaten eklenmiş chip’i önermez', () => {
    const tag = repo.createTag(db, { name: 'komik', color: '#f5c542', icon: 'lucide:Tag' })
    repo.syncFolder(db, folderId, [file('komik an.mp4')], true)
    const video = repo.queryVideos(db, { view: 'library' })[0]
    expect(repo.suggestTags(db, video.id)).toEqual([tag.id])

    repo.addTagToVideos(db, [video.id], tag.id, true)
    expect(repo.suggestTags(db, video.id)).toEqual([])
  })
})

describe('settings', () => {
  it('varsayılanları döndürür ve sadece bilinen anahtarları kaydeder', () => {
    const settings = repo.updateSettings(db, { tagMode: 'or', unknown: 1 } as never)
    expect(settings.tagMode).toBe('or')
    expect(settings.closeToTray).toBe(true)
    expect(settings).not.toHaveProperty('unknown')
  })
})

describe('getInsights', () => {
  it('toplamları, en çok gönderilenleri ve chip dağılımını çıkarır', () => {
    repo.syncFolder(db, folderId, [file('a.mp4', 2000), file('b.mp4', 500)], true)
    const [a, b] = repo.queryVideos(db, { view: 'library', sort: 'name' })
    repo.saveMediaInfo(db, a.id, {
      durationMs: 60_000,
      width: 1920,
      height: 1080,
      hasAudio: true,
      quickHash: 'hash-a',
      videoCodec: 'h264',
      audioCodec: 'aac'
    })
    const tag = repo.createTag(db, { name: 'komik', color: '#f5c542', icon: 'lucide:Laugh' })
    repo.setVideoTags(db, a.id, [tag.id])
    repo.markSent(db, [a.id])
    repo.markSent(db, [a.id])

    const report = repo.getInsights(db)
    expect(report.totals).toMatchObject({
      videos: 2,
      bytes: 2500,
      durationMs: 60_000,
      sends: 2,
      tagged: 1,
      neverSent: 1,
      withSound: 1
    })
    expect(report.months).toHaveLength(12)
    expect(report.months.at(-1)?.added).toBe(2)
    expect(report.topSent.map((video) => video.id)).toEqual([a.id])
    expect(report.topTags).toEqual([{ id: tag.id, count: 1 }])
    expect(report.untagged).toBe(1)
    expect(report.records.largest?.id).toBe(a.id)
    expect(report.records.longest?.id).toBe(a.id)
    expect(report.records.lastSent?.id).toBe(a.id)
    expect(b.id).toBeGreaterThan(0)
  })
})

describe('chip grupları', () => {
  const chip = (name: string, groupId?: number | null): ReturnType<typeof repo.createTag> =>
    repo.createTag(db, { name, color: '#f5c542', icon: 'lucide:Tag', groupId })
  const groupOf = (id: number): number | null | undefined =>
    repo.listTags(db).find((tag) => tag.id === id)?.groupId

  it('eski kütüphane yükseltilince chip, sıra ve video bağları korunur', () => {
    const old = new DatabaseSync(':memory:')
    old.exec('PRAGMA foreign_keys = ON')
    migrate(old, 5)
    old.exec(`DELETE FROM tags;
      INSERT INTO tags (id, name, color, icon, created_at, sort_order)
        VALUES (1, 'a', '#f5c542', 'lucide:Tag', 1, 2), (2, 'b', '#f5c542', 'lucide:Tag', 2, 1);`)
    const folder = repo.insertFolder(old, '/eski').id
    repo.syncFolder(old, folder, [file('a.mp4')], true)
    old.exec('INSERT INTO video_tags SELECT id, 1 FROM videos')
    migrate(old)
    expect(repo.listTags(old)).toMatchObject([
      { id: 2, groupId: null, count: 0 },
      { id: 1, groupId: null, count: 1 }
    ])
    expect(repo.listTagGroups(old)).toEqual([])
  })

  it('grup silinince chip’ler ve video bağları durur', () => {
    repo.syncFolder(db, folderId, [file('a.mp4')], true)
    const group = repo.createTagGroup(db, 'Tepkiler')
    const tag = chip('komik', group.id)
    const [video] = repo.queryVideos(db, { view: 'library' })
    repo.setVideoTags(db, video.id, [tag.id])
    repo.deleteTagGroup(db, group.id)
    expect(repo.listTags(db)).toMatchObject([{ id: tag.id, groupId: null, count: 1 }])
  })

  it('chip’i taşırken sırayı da kaydeder', () => {
    const group = repo.createTagGroup(db, 'Oyunlar')
    const [a, b] = [chip('a'), chip('b')]
    repo.reorderTags(db, [b.id, a.id], { tagId: a.id, groupId: group.id })
    expect(repo.listTags(db).map((tag) => tag.name)).toEqual(['b', 'a'])
    expect([groupOf(a.id), groupOf(b.id)]).toEqual([group.id, null])
  })

  it('chip düzenlemede grup verilmezse korunur, null verilirse çıkar', () => {
    const group = repo.createTagGroup(db, 'Oyunlar')
    const tag = chip('cs2', group.id)
    const input = { name: 'cs', color: '#f5c542', icon: 'lucide:Tag' }
    expect(repo.updateTag(db, tag.id, input).groupId).toBe(group.id)
    expect(repo.updateTag(db, tag.id, { ...input, groupId: null }).groupId).toBe(null)
  })

  it('grupları sıralar, adlandırır ve kapalı durumunu hatırlar', () => {
    const [a, b] = [repo.createTagGroup(db, ' A '), repo.createTagGroup(db, 'B')]
    repo.reorderTagGroups(db, [b.id, a.id])
    repo.renameTagGroup(db, a.id, 'Kişiler')
    repo.setTagGroupCollapsed(db, a.id, true)
    expect(repo.listTagGroups(db)).toEqual([
      { id: b.id, name: 'B', collapsed: false },
      { id: a.id, name: 'Kişiler', collapsed: true }
    ])
  })
})
