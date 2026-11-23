import { describe, it, expect } from 'vitest'
import {
  emptyTree, insertCommand, insertFolder, removeFolder, removeCommand, moveCommand,
  folderVisibility, filterTree, folderOptions, findCommand, countCommands, setFolderOpen
} from '../command-tree'
import type { QuickCommandFolder } from '../../../shared/types'

const folder = (id: string, name = id, extra: Partial<QuickCommandFolder> = {}): QuickCommandFolder => ({
  id, name, open: true, commands: [], folders: [], ...extra
})

describe('command-tree', () => {
  it('removeFolder 把命令与子文件夹上移到父级且顺序不变', () => {
    let t = emptyTree()
    t = insertFolder(t, null, folder('A'))
    t = insertFolder(t, null, folder('B'))
    t = insertCommand(t, 'A', { id: 'c1', name: '1', content: 'x' })
    t = insertCommand(t, 'A', { id: 'c2', name: '2', content: 'y' })
    t = insertFolder(t, 'A', folder('A1'))
    const next = removeFolder(t, 'A')
    expect(next.folders.map((f) => f.id)).toEqual(['B', 'A1'])
    expect(next.commands.map((c) => c.id)).toEqual(['c1', 'c2'])
  })

  it('删除嵌套文件夹时子项落到父级尾部', () => {
    let t = emptyTree()
    t = insertFolder(t, null, folder('A'))
    t = insertFolder(t, 'A', folder('A1'))
    t = insertFolder(t, 'A', folder('A2'))
    t = insertCommand(t, 'A1', { id: 'c1', name: '1', content: 'x' })
    const next = removeFolder(t, 'A1')
    const a = next.folders[0]
    expect(a.folders.map((f) => f.id)).toEqual(['A2'])
    expect(a.commands.map((c) => c.id)).toEqual(['c1'])
  })

  it('folderVisibility 区分 on/off/mixed', () => {
    let t = insertCommand(insertFolder(emptyTree(), null, folder('A')), 'A',
      { id: 'c1', name: '1', content: '' })
    t = insertCommand(t, 'A', { id: 'c2', name: '2', content: '' })
    const a = t.folders[0]
    expect(folderVisibility(new Set(), a)).toBe('on')
    expect(folderVisibility(new Set(['c2']), a)).toBe('mixed')
    expect(folderVisibility(new Set(['c1', 'c2']), a)).toBe('off')
    expect(folderVisibility(new Set(['c1', 'c2']), folder('empty'))).toBe('on')
  })

  it('moveCommand 跨文件夹移动后归属改变', () => {
    let t = insertFolder(insertFolder(emptyTree(), null, folder('A')), null, folder('B'))
    t = insertCommand(t, 'A', { id: 'c1', name: '1', content: 'x' })
    t = moveCommand(t, 'c1', 'B')
    expect(findCommand(t, 'c1')?.folderId).toBe('B')
    expect(t.folders[0].commands).toHaveLength(0)
  })

  it('moveCommand 支持移回根层', () => {
    let t = insertFolder(emptyTree(), null, folder('A'))
    t = insertCommand(t, 'A', { id: 'c1', name: '1', content: 'x' })
    t = moveCommand(t, 'c1', null)
    expect(findCommand(t, 'c1')?.folderId).toBeNull()
    expect(countCommands(t)).toBe(1)
  })

  it('removeCommand 不破坏其它节点', () => {
    let t = insertFolder(insertFolder(emptyTree(), null, folder('A')), null, folder('B'))
    t = insertCommand(t, 'A', { id: 'c1', name: '1', content: 'x' })
    t = insertCommand(t, 'B', { id: 'c2', name: '2', content: 'y' })
    const next = removeCommand(t, 'c1')
    expect(next.folders[0].commands).toHaveLength(0)
    expect(next.folders[1].commands.map((c) => c.id)).toEqual(['c2'])
  })

  it('filterTree 保留命中路径并强制展开', () => {
    let t = insertFolder(emptyTree(), null, folder('A', 'Modbus', { open: false }))
    t = insertCommand(t, 'A', { id: 'c1', name: '读取寄存器', content: '01 03' })
    t = insertCommand(t, 'A', { id: 'c2', name: '写寄存器', content: '01 06' })
    t = insertCommand(t, null, { id: 'c3', name: '心跳', content: 'ping' })
    const next = filterTree(t, '读取')
    expect(next.folders).toHaveLength(1)
    expect(next.folders[0].open).toBe(true)
    expect(next.folders[0].commands.map((c) => c.id)).toEqual(['c1'])
    expect(next.commands).toHaveLength(0)
  })

  it('folderOptions 按层级缩进', () => {
    let t = insertFolder(emptyTree(), null, folder('A', 'A'))
    t = insertFolder(t, 'A', folder('A1', 'A1'))
    expect(folderOptions(t)).toEqual([
      { id: 'A', label: 'A' },
      { id: 'A1', label: '  A1' }
    ])
  })

  it('setFolderOpen 只改目标节点', () => {
    let t = insertFolder(insertFolder(emptyTree(), null, folder('A')), 'A', folder('A1'))
    t = setFolderOpen(t, 'A1', false)
    expect(t.folders[0].open).toBe(true)
    expect(t.folders[0].folders[0].open).toBe(false)
  })
})
