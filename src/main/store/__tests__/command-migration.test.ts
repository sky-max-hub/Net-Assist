import { describe, it, expect } from 'vitest'
import { migrateLegacyQuickSend, normalizeTree } from '../command-migration'

describe('migrateLegacyQuickSend', () => {
  it('旧分组变成根文件夹，命中 groupId 的指令进文件夹，未分组进根层', () => {
    const tree = migrateLegacyQuickSend({
      groups: [{ id: 'g1', name: 'Modbus 指令' }],
      items: [
        { id: 'i1', name: '读取寄存器', content: '01 03', groupId: 'g1' },
        { id: 'i2', name: '心跳', content: 'ping' },
        { id: 'i3', name: '孤儿', content: 'x', groupId: 'missing' }
      ]
    })
    expect(tree.version).toBe(2)
    expect(tree.folders.map((f) => f.id)).toEqual(['g1'])
    expect(tree.folders[0].commands.map((c) => c.id)).toEqual(['i1'])
    expect(tree.commands.map((c) => c.id)).toEqual(['i2', 'i3'])
  })

  it('空数据返回空树', () => {
    expect(migrateLegacyQuickSend(null)).toEqual({ version: 2, commands: [], folders: [] })
    expect(migrateLegacyQuickSend({})).toEqual({ version: 2, commands: [], folders: [] })
  })

  it('跳过无名分组与无名指令，保留 id', () => {
    const tree = migrateLegacyQuickSend({
      groups: [{ id: 'g1', name: '  ' }, { id: 'g2', name: '有效' }],
      items: [{ id: 'i1', name: '', content: 'x' }, { id: 'i2', name: 'ok', content: '' }]
    })
    expect(tree.folders.map((f) => f.id)).toEqual(['g2'])
    expect(tree.commands.map((c) => c.id)).toEqual(['i2'])
  })
})

describe('normalizeTree', () => {
  it('坏数据退回空树', () => {
    expect(normalizeTree(undefined)).toEqual({ version: 2, commands: [], folders: [] })
    expect(normalizeTree({ folders: 'nope' })).toEqual({ version: 2, commands: [], folders: [] })
  })

  it('保留合法嵌套并补默认值', () => {
    const tree = normalizeTree({
      version: 2,
      commands: [{ id: 'c1', name: '根' }],
      folders: [{ id: 'f1', name: 'F', folders: [{ id: 'f2', name: 'G', commands: [{ id: 'c2', name: 'X', content: 'hi' }] }] }]
    })
    expect(tree.commands[0].content).toBe('')
    expect(tree.folders[0].open).toBe(true)
    expect(tree.folders[0].folders[0].commands[0]).toEqual({ id: 'c2', name: 'X', content: 'hi' })
  })
})
