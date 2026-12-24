import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { exportBackup, importBackup } from './backup'
import { migrate } from './db'
import * as repo from './repo'

let dir: string
let file: string

const open = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  migrate(db)
  db.exec('DELETE FROM tags')
  return db
}
const chip = (db: DatabaseSync, name: string, groupId?: number): void => {
  repo.createTag(db, { name, color: '#f5c542', icon: 'lucide:Tag', groupId })
}
/** Chip adı → grup adı. */
const layout = (db: DatabaseSync): Record<string, string | null> => {
  const groups = new Map(repo.listTagGroups(db).map((group) => [group.id, group.name]))
  return Object.fromEntries(
    repo.listTags(db).map((tag) => [tag.name, groups.get(tag.groupId ?? -1) ?? null])
  )
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meme-backup-'))
  file = join(dir, 'yedek.json')
})
afterEach(() => rm(dir, { recursive: true, force: true }))

it('gruplar sırasıyla birlikte yedeklenir ve geri gelir', async () => {
  const source = open()
  const a = repo.createTagGroup(source, 'Tepkiler')
  const b = repo.createTagGroup(source, 'Oyunlar')
  repo.reorderTagGroups(source, [b.id, a.id])
  chip(source, 'komik', a.id)
  chip(source, 'uykulu')
  await exportBackup(source, dir, file)

  const target = open()
  await importBackup(target, dir, file)
  expect(repo.listTagGroups(target).map((group) => group.name)).toEqual(['Oyunlar', 'Tepkiler'])
  expect(layout(target)).toEqual({ komik: 'Tepkiler', uykulu: null })
})

it('grup bilgisi olmayan eski yedek açılır', async () => {
  const source = open()
  chip(source, 'komik')
  await exportBackup(source, dir, file)
  const old = JSON.parse(await readFile(file, 'utf8'))
  delete old.groups
  for (const tag of old.tags) delete tag.group
  await writeFile(file, JSON.stringify(old))

  const target = open()
  await importBackup(target, dir, file)
  expect(layout(target)).toEqual({ komik: null })
})

it('yedek, kullanıcının mevcut yerleşimini ezmez', async () => {
  const source = open()
  chip(source, 'komik', repo.createTagGroup(source, 'Eski').id)
  await exportBackup(source, dir, file)

  const target = open()
  chip(target, 'komik', repo.createTagGroup(target, 'Yeni').id)
  await importBackup(target, dir, file)
  expect(layout(target)).toEqual({ komik: 'Yeni' })
})
