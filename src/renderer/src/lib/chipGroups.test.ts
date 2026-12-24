import { describe, expect, it } from 'vitest'
import type { Tag, TagGroup } from '../../../shared/api'
import { applyOrder, chipSections, moveChip, moveItem } from './chipGroups'

const tag = (id: number, name: string, groupId: number | null = null): Tag => ({
  id,
  name,
  groupId,
  color: '#f5c542',
  icon: 'lucide:Tag',
  count: 0
})
const groups: TagGroup[] = [
  { id: 1, name: 'Tepkiler', collapsed: false },
  { id: 2, name: 'Oyunlar', collapsed: true }
]
const tags = [tag(10, 'komik', 1), tag(11, 'uykulu'), tag(12, 'cs2', 2), tag(13, 'Işık', 2)]
const options = { query: '', activeIds: [] as number[], otherName: 'Diğer', otherCollapsed: false }
const shape = (sections: ReturnType<typeof chipSections>): unknown =>
  sections.map((section) => [section.name, section.open, section.tags.map((item) => item.id)])

describe('chipSections', () => {
  it('grup yokken otherCollapsed kalmış olsa bile bütün chip’ler görünür', () => {
    const sections = chipSections(tags, [], { ...options, otherCollapsed: true })
    expect(shape(sections)).toEqual([['Diğer', true, [10, 11, 12, 13]]])
  })
  it('Diğer sonda durur, kapalı grupta yalnız seçili chip görünür', () => {
    const sections = chipSections(tags, groups, { ...options, activeIds: [12] })
    expect(shape(sections)).toEqual([
      ['Tepkiler', true, [10]],
      ['Oyunlar', false, [12]],
      ['Diğer', true, [11]]
    ])
    expect(sections[1].total).toBe(2)
  })
  it('arama kapalı grubun içini de bulur, eşleşmeyen grubu gizler', () => {
    const sections = chipSections(tags, groups, { ...options, query: ' CS ' })
    expect(shape(sections)).toEqual([['Oyunlar', true, [12]]])
    expect(groups[1].collapsed).toBe(true)
  })
})

it('moveChip chip’i hedef grubun sonuna koyar', () => {
  const next = moveChip(tags, 11, 1)
  expect(next.filter((item) => item.groupId === 1).map((item) => item.id)).toEqual([10, 11])
  expect(next).toHaveLength(4)
})

it('moveItem öğeyi hedef sıraya taşır, listeyi değiştirmez', () => {
  const list = ['a', 'b', 'c']
  expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a'])
  expect(list).toEqual(['a', 'b', 'c'])
})

it('applyOrder sürükleme sırasında eklenen öğeleri kaybetmez', () => {
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  expect(applyOrder(list, [2, 1]).map((item) => item.id)).toEqual([2, 1, 3, 4])
  expect(applyOrder(list, [])).toBe(list)
})
