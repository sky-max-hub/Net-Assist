import { create } from 'zustand'
import type {
  TabState,
  TabType,
  TabStatus,
  TabConfig,
  Message,
  QuickCommandTree,
  TcpClientConfig,
  TcpServerConfig,
  UdpConfig,
  PersistedTab
} from '../../shared/types'
import type { SendOptions } from '../../shared/types'
import {
  emptyTree,
  insertCommand,
  updateCommand as updateCommandInTree,
  removeCommand as removeCommandInTree,
  moveCommand,
  insertFolder,
  renameFolder as renameFolderInTree,
  removeFolder as removeFolderInTree,
  setFolderOpen as setFolderOpenInTree,
  folderCommandIds
} from './command-tree'

/** 渲染进程之外（vitest node 环境）没有 window，统一走这里取 API */
function electronAPI(): Window['electronAPI'] | undefined {
  return typeof window === 'undefined' ? undefined : window.electronAPI
}

function persistTabs(tabs: TabState[]): void {
  const toSave: PersistedTab[] = tabs.map((t) => ({
    id: t.id,
    title: t.title,
    type: t.type,
    config: t.config,
    sendOptions: t.sendOptions,
    hiddenCommandIds: t.hiddenCommandIds
  }))
  try {
    electronAPI()?.store.saveTabs(toSave)
  } catch (err) {
    console.error('[tab-store] failed to save tabs:', err)
  }
}

function persistCommands(): void {
  try {
    electronAPI()?.commands.save(useTabStore.getState().commandTree)
  } catch (err) {
    console.error('[tab-store] failed to save commands:', err)
  }
}

async function loadPersistedTabs(): Promise<TabState[]> {
  try {
    const api = electronAPI()
    if (!api?.store) return []
    const persisted = await api.store.loadTabs()
    if (!persisted || persisted.length === 0) return []

    return persisted.map((p) => ({
      id: p.id,
      title: p.title,
      type: p.type,
      status: 'idle' as const,
      config: p.config,
      messages: [],
      sendOptions: p.sendOptions || defaultSendOptions(),
      hiddenCommandIds: Array.isArray(p.hiddenCommandIds) ? p.hiddenCommandIds : []
    }))
  } catch (err) {
    console.error('[tab-store] failed to load persisted tabs:', err)
    return []
  }
}

const MAX_MESSAGES = 5000
const MAX_TABS = 20

let tabCounter = 0
let idCounter = 0

function generateTabId(): string {
  tabCounter += 1
  return `tab-${Date.now()}-${tabCounter}`
}

function generateMessageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function generateId(prefix: 'cmd' | 'fld'): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}

function defaultConfig(type: TabType): TabConfig {
  switch (type) {
    case 'tcp-client':
      return { host: '127.0.0.1', port: 2001 } as TcpClientConfig
    case 'tcp-server':
      return { port: 2001 } as TcpServerConfig
    case 'udp':
      return { localPort: 9000, targetHost: '127.0.0.1', targetPort: 2001 } as UdpConfig
  }
}

function defaultSendOptions(): SendOptions {
  return { encoding: 'gbk', displayMode: 'text', lfToCr: false, splitView: true }
}

function defaultTitle(type: TabType): string {
  switch (type) {
    case 'tcp-client':
      return 'TCP Client'
    case 'tcp-server':
      return 'TCP Server'
    case 'udp':
      return 'UDP'
  }
}

interface TabStore {
  tabs: TabState[]
  activeTabId: string | null
  commandTree: QuickCommandTree

  createTab: (type: TabType) => string | null
  closeTab: (tabId: string) => void
  reorderTabs: (fromIndex: number, toIndex: number) => void
  setActiveTab: (tabId: string) => void
  updateTabStatus: (tabId: string, status: TabStatus) => void
  addMessage: (tabId: string, message: Omit<Message, 'id'>) => void
  setTabConfig: (tabId: string, config: TabConfig) => void
  updateTabTitle: (tabId: string, title: string) => void
  updateSendOptions: (tabId: string, options: Partial<SendOptions>) => void

  addCommand: (input: { name: string; content: string; folderId: string | null }) => void
  updateCommand: (
    id: string,
    patch: { name?: string; content?: string; folderId?: string | null }
  ) => void
  removeCommand: (id: string) => void
  addFolder: (name: string, parentId: string | null) => void
  renameFolder: (id: string, name: string) => void
  removeFolder: (id: string) => void
  setFolderOpen: (id: string, open: boolean) => void

  toggleCommandVisible: (tabId: string, commandId: string) => void
  setFolderVisible: (tabId: string, folderId: string, visible: boolean) => void
  showAllCommands: (tabId: string) => void

  loadPersistedTabs: () => Promise<void>
  loadCommands: () => Promise<void>
  clearMessages: (tabId: string) => void
  clearDirectionMessages: (tabId: string, direction: 'tx' | 'rx') => void
}

export const useTabStore = create<TabStore>((set, get) => ({
  tabs: [],
  activeTabId: null,
  commandTree: emptyTree(),

  createTab: (type: TabType): string | null => {
    const { tabs } = get()
    if (tabs.length >= MAX_TABS) return null

    const id = generateTabId()
    const newTab: TabState = {
      id,
      title: `${defaultTitle(type)} ${tabs.length + 1}`,
      type,
      status: 'idle',
      config: defaultConfig(type),
      messages: [],
      sendOptions: defaultSendOptions(),
      hiddenCommandIds: []
    }

    const newTabs = [...tabs, newTab]
    set({ tabs: newTabs, activeTabId: id })
    persistTabs(newTabs)
    return id
  },

  closeTab: (tabId: string): void => {
    const { tabs, activeTabId } = get()
    const idx = tabs.findIndex((t) => t.id === tabId)
    if (idx === -1) return

    const newTabs = tabs.filter((t) => t.id !== tabId)

    let newActiveId = activeTabId
    if (activeTabId === tabId) {
      if (newTabs.length === 0) {
        newActiveId = null
      } else if (idx >= newTabs.length) {
        newActiveId = newTabs[newTabs.length - 1].id
      } else {
        newActiveId = newTabs[idx].id
      }
    }

    set({ tabs: newTabs, activeTabId: newActiveId })
    persistTabs(newTabs)
  },

  reorderTabs: (fromIndex: number, toIndex: number): void => {
    const tabs = [...get().tabs]
    if (fromIndex < 0 || fromIndex >= tabs.length || toIndex < 0 || toIndex >= tabs.length) return
    if (fromIndex === toIndex) return
    const [moved] = tabs.splice(fromIndex, 1)
    tabs.splice(toIndex, 0, moved)
    set({ tabs })
    persistTabs(tabs)
  },

  setActiveTab: (tabId: string): void => {
    set({ activeTabId: tabId })
  },

  updateTabStatus: (tabId: string, status: TabStatus): void => {
    set({
      tabs: get().tabs.map((t) => (t.id === tabId ? { ...t, status } : t))
    })
  },

  addMessage: (tabId: string, msg: Omit<Message, 'id'>): void => {
    set({
      tabs: get().tabs.map((t) => {
        if (t.id !== tabId) return t
        const newMessages = [...t.messages, { ...msg, id: generateMessageId() }]
        if (newMessages.length > MAX_MESSAGES) {
          newMessages.splice(0, newMessages.length - MAX_MESSAGES)
        }
        return { ...t, messages: newMessages }
      })
    })
  },

  setTabConfig: (tabId: string, config: TabConfig): void => {
    const newTabs = get().tabs.map((t) => (t.id === tabId ? { ...t, config } : t))
    set({ tabs: newTabs })
    persistTabs(newTabs)
  },

  updateTabTitle: (tabId: string, title: string): void => {
    if (!title.trim()) return
    const newTabs = get().tabs.map((t) => (t.id === tabId ? { ...t, title: title.trim() } : t))
    set({ tabs: newTabs })
    persistTabs(newTabs)
  },

  updateSendOptions: (tabId: string, options: Partial<SendOptions>): void => {
    const newTabs = get().tabs.map((t) =>
      t.id === tabId ? { ...t, sendOptions: { ...t.sendOptions, ...options } } : t
    )
    set({ tabs: newTabs })
    persistTabs(newTabs)
  },

  addCommand: ({ name, content, folderId }): void => {
    const command = { id: generateId('cmd'), name: name.trim(), content }
    const tree = insertCommand(get().commandTree, folderId, command)
    set({ commandTree: tree })
    persistCommands()
  },

  updateCommand: (id, patch): void => {
    let tree = get().commandTree
    if (patch.name !== undefined || patch.content !== undefined) {
      tree = updateCommandInTree(tree, id, {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.content !== undefined ? { content: patch.content } : {})
      })
    }
    if (patch.folderId !== undefined) tree = moveCommand(tree, id, patch.folderId)
    set({ commandTree: tree })
    persistCommands()
  },

  removeCommand: (id): void => {
    set({
      commandTree: removeCommandInTree(get().commandTree, id),
      tabs: get().tabs.map((t) => ({
        ...t,
        hiddenCommandIds: t.hiddenCommandIds.filter((cid) => cid !== id)
      }))
    })
    persistCommands()
    persistTabs(get().tabs)
  },

  addFolder: (name, parentId): void => {
    const trimmed = name.trim()
    if (!trimmed) return
    const folder = { id: generateId('fld'), name: trimmed, open: true, commands: [], folders: [] }
    set({ commandTree: insertFolder(get().commandTree, parentId, folder) })
    persistCommands()
  },

  renameFolder: (id, name): void => {
    const trimmed = name.trim()
    if (!trimmed) return
    set({ commandTree: renameFolderInTree(get().commandTree, id, trimmed) })
    persistCommands()
  },

  removeFolder: (id): void => {
    set({ commandTree: removeFolderInTree(get().commandTree, id) })
    persistCommands()
  },

  setFolderOpen: (id, open): void => {
    set({ commandTree: setFolderOpenInTree(get().commandTree, id, open) })
    persistCommands()
  },

  toggleCommandVisible: (tabId, commandId): void => {
    const tabs = get().tabs.map((t) => {
      if (t.id !== tabId) return t
      const hidden = t.hiddenCommandIds.includes(commandId)
        ? t.hiddenCommandIds.filter((id) => id !== commandId)
        : [...t.hiddenCommandIds, commandId]
      return { ...t, hiddenCommandIds: hidden }
    })
    set({ tabs })
    persistTabs(tabs)
  },

  setFolderVisible: (tabId, folderId, visible): void => {
    const { commandTree } = get()
    let ids: string[] = []
    const walk = (folders: QuickCommandTree['folders']): void => {
      for (const folder of folders) {
        if (folder.id === folderId) {
          ids = folderCommandIds(folder)
          return
        }
        walk(folder.folders)
      }
    }
    walk(commandTree.folders)
    if (!ids.length) return
    const tabs = get().tabs.map((t) => {
      if (t.id !== tabId) return t
      const next = visible
        ? t.hiddenCommandIds.filter((id) => !ids.includes(id))
        : Array.from(new Set([...t.hiddenCommandIds, ...ids]))
      return { ...t, hiddenCommandIds: next }
    })
    set({ tabs })
    persistTabs(tabs)
  },

  showAllCommands: (tabId): void => {
    const tabs = get().tabs.map((t) => (t.id === tabId ? { ...t, hiddenCommandIds: [] } : t))
    set({ tabs })
    persistTabs(tabs)
  },

  loadPersistedTabs: async (): Promise<void> => {
    const restored = await loadPersistedTabs()
    if (restored.length > 0) {
      tabCounter = restored.length
      set({ tabs: restored, activeTabId: restored[0].id })
    } else {
      tabCounter = 0
    }
  },

  loadCommands: async (): Promise<void> => {
    try {
      const api = electronAPI()
      if (!api?.commands) return
      const tree = await api.commands.load()
      if (tree && Array.isArray(tree.folders)) set({ commandTree: tree })
    } catch (err) {
      console.error('[tab-store] failed to load commands:', err)
    }
  },

  clearMessages: (tabId: string): void => {
    set({
      tabs: get().tabs.map((t) =>
        t.id === tabId ? { ...t, messages: [] } : t
      )
    })
  },

  clearDirectionMessages: (tabId: string, direction: 'tx' | 'rx'): void => {
    set({
      tabs: get().tabs.map((t) =>
        t.id === tabId
          ? { ...t, messages: t.messages.filter((m) => m.direction !== direction) }
          : t
      )
    })
  }
}))
