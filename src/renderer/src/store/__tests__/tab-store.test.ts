// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { useTabStore } from '../tab-store'
import { emptyTree } from '../command-tree'

interface SavedTab { id: string; hiddenCommandIds?: string[] }

let savedTabs: SavedTab[][] = []

beforeEach(() => {
  savedTabs = []
  useTabStore.setState({ tabs: [], activeTabId: null, commandTree: emptyTree() })
  ;(window as any).electronAPI = {
    store: {
      loadTabs: () => Promise.resolve([]),
      saveTabs: (tabs: SavedTab[]) => { savedTabs.push(tabs) }
    },
    commands: { load: () => Promise.resolve(emptyTree()), save: () => {} }
  }
})

describe('useTabStore', () => {
  it('creates a new tab', () => {
    const store = useTabStore.getState()
    const id = store.createTab('tcp-client')
    expect(id).toBeTruthy()
    const { tabs, activeTabId } = useTabStore.getState()
    expect(tabs).toHaveLength(1)
    expect(tabs[0].type).toBe('tcp-client')
    expect(tabs[0].status).toBe('idle')
    expect(tabs[0].hiddenCommandIds).toEqual([])
    expect(activeTabId).toBe(id)
  })

  it('switches active tab', () => {
    const store = useTabStore.getState()
    const id1 = store.createTab('tcp-client')
    const id2 = store.createTab('udp')
    useTabStore.getState().setActiveTab(id1!)
    expect(useTabStore.getState().activeTabId).toBe(id1)
    useTabStore.getState().setActiveTab(id2!)
    expect(useTabStore.getState().activeTabId).toBe(id2)
  })

  it('closes tab and adjusts active tab', () => {
    const store = useTabStore.getState()
    const id1 = store.createTab('tcp-client')
    const id2 = store.createTab('tcp-server')
    useTabStore.getState().closeTab(id1!)
    const { tabs, activeTabId } = useTabStore.getState()
    expect(tabs).toHaveLength(1)
    expect(tabs[0].id).toBe(id2)
    expect(activeTabId).toBe(id2)
  })

  it('closes last tab and sets activeTabId to null', () => {
    const store = useTabStore.getState()
    const id = store.createTab('tcp-client')
    useTabStore.getState().closeTab(id!)
    expect(useTabStore.getState().tabs).toHaveLength(0)
    expect(useTabStore.getState().activeTabId).toBeNull()
  })

  it('adds message and enforces 5000 limit', () => {
    const store = useTabStore.getState()
    const id = store.createTab('tcp-client')!
    for (let i = 0; i < 5010; i++) {
      useTabStore.getState().addMessage(id, {
        timestamp: Date.now(),
        direction: 'rx',
        remote: '127.0.0.1:8080',
        byteLength: 4,
        raw: new ArrayBuffer(4),
        text: ''
      })
    }
    const tab = useTabStore.getState().tabs.find((t) => t.id === id)
    expect(tab!.messages).toHaveLength(5000)
  })

  it('persists hiddenCommandIds with the tab', () => {
    const store = useTabStore.getState()
    const id = store.createTab('tcp-client')!
    store.addCommand({ name: 'Ping', content: 'ping', folderId: null })
    const cmdId = useTabStore.getState().commandTree.commands[0].id
    useTabStore.getState().toggleCommandVisible(id, cmdId)
    const last = savedTabs[savedTabs.length - 1]
    const persisted = last.find((t) => t.id === id)
    expect(persisted?.hiddenCommandIds).toEqual([cmdId])
  })

  it('每个连接各自保存隐藏集合', () => {
    const store = useTabStore.getState()
    const a = store.createTab('tcp-client')!
    const b = store.createTab('udp')!
    store.addCommand({ name: 'Ping', content: 'ping', folderId: null })
    const cmdId = useTabStore.getState().commandTree.commands[0].id
    useTabStore.getState().toggleCommandVisible(a, cmdId)
    const tabs = useTabStore.getState().tabs
    expect(tabs.find((t) => t.id === a)!.hiddenCommandIds).toEqual([cmdId])
    expect(tabs.find((t) => t.id === b)!.hiddenCommandIds).toEqual([])
  })

  it('删除指令会从所有连接的隐藏集合里剔除', () => {
    const store = useTabStore.getState()
    const a = store.createTab('tcp-client')!
    const b = store.createTab('udp')!
    store.addCommand({ name: 'Ping', content: 'ping', folderId: null })
    const cmdId = useTabStore.getState().commandTree.commands[0].id
    useTabStore.getState().toggleCommandVisible(a, cmdId)
    useTabStore.getState().toggleCommandVisible(b, cmdId)
    useTabStore.getState().removeCommand(cmdId)
    const tabs = useTabStore.getState().tabs
    expect(tabs.every((t) => t.hiddenCommandIds.length === 0)).toBe(true)
    expect(useTabStore.getState().commandTree.commands).toHaveLength(0)
  })

  it('文件夹级显示开关作用于整棵子树', () => {
    const store = useTabStore.getState()
    const tabId = store.createTab('tcp-client')!
    store.addFolder('A', null)
    const folderId = useTabStore.getState().commandTree.folders[0].id
    store.addFolder('A1', folderId)
    store.addCommand({ name: 'x', content: 'x', folderId })
    const subId = useTabStore.getState().commandTree.folders[0].folders[0].id
    store.addCommand({ name: 'y', content: 'y', folderId: subId })
    store.setFolderVisible(tabId, folderId, false)
    expect(useTabStore.getState().tabs[0].hiddenCommandIds).toHaveLength(2)
    store.setFolderVisible(tabId, folderId, true)
    expect(useTabStore.getState().tabs[0].hiddenCommandIds).toHaveLength(0)
  })
})
