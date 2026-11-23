import { create } from 'zustand'
import { SETTINGS_DEFAULTS, loadSettingsFromStorage, saveSettingsToStorage, type Settings } from './settings-schema'

export interface CommandModalTarget {
  mode: 'create' | 'edit'
  commandId?: string
  /** 新建时的默认所属文件夹；null = 根层 */
  folderId?: string | null
}

export interface FolderModalTarget {
  mode: 'create' | 'rename' | 'delete'
  folderId?: string
  /** 新建时默认父级；null = 根层 */
  parentId?: string | null
}

interface UiStore {
  settings: Settings
  toast: string | null
  /** 未固定到标题栏的连接 id */
  hiddenConnIds: string[]
  connPanelOpen: boolean
  cmdPanelOpen: boolean
  cmdDrawerOpen: boolean
  commandModal: CommandModalTarget | null
  folderModal: FolderModalTarget | null
  settingsModalOpen: boolean
  settingsSnapshot: string | null

  loadSettings: () => void
  updateSetting: (key: string, value: string | number | boolean) => void
  openSettings: () => void
  closeSettings: () => void
  saveSettings: () => void
  cancelSettings: () => void
  resetSettings: () => void
  showToast: (message: string) => void

  loadHiddenConns: () => void
  toggleConnPinned: (id: string) => void
  showAllConns: () => void
  hideConns: (ids: string[]) => void

  toggleConnPanel: () => void
  closeConnPanel: () => void
  toggleCmdPanel: () => void
  closeCmdPanel: () => void
  toggleCmdDrawer: () => void
  closeCmdDrawer: () => void
  closeAllOverlays: () => void

  openCommandModal: (target: CommandModalTarget) => void
  closeCommandModal: () => void
  openFolderModal: (target: FolderModalTarget) => void
  closeFolderModal: () => void
}

const HIDDEN_CONNS_KEY = 'netassist.hiddenConns'

function loadHiddenConns(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HIDDEN_CONNS_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function persistHiddenConns(ids: string[]): void {
  try {
    localStorage.setItem(HIDDEN_CONNS_KEY, JSON.stringify(ids))
  } catch {
    /* 忽略配额等错误 */
  }
}

let toastTimer: ReturnType<typeof setTimeout> | null = null

export const useUiStore = create<UiStore>((set, get) => ({
  settings: { ...SETTINGS_DEFAULTS },
  toast: null,
  hiddenConnIds: [],
  connPanelOpen: false,
  cmdPanelOpen: false,
  cmdDrawerOpen: false,
  commandModal: null,
  folderModal: null,
  settingsModalOpen: false,
  settingsSnapshot: null,

  loadSettings: () => set({ settings: loadSettingsFromStorage() }),
  updateSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
  openSettings: () => set({ settingsModalOpen: true, settingsSnapshot: JSON.stringify(get().settings) }),
  closeSettings: () => set({ settingsModalOpen: false, settingsSnapshot: null }),
  saveSettings: () => {
    saveSettingsToStorage(get().settings)
    set({ settingsModalOpen: false, settingsSnapshot: null })
  },
  cancelSettings: () => {
    const snap = get().settingsSnapshot
    set({ settings: snap ? (JSON.parse(snap) as Settings) : { ...SETTINGS_DEFAULTS }, settingsModalOpen: false, settingsSnapshot: null })
  },
  resetSettings: () => set({ settings: { ...SETTINGS_DEFAULTS } }),
  showToast: (message) => {
    set({ toast: message })
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => set({ toast: null }), 1800)
  },

  loadHiddenConns: () => set({ hiddenConnIds: loadHiddenConns() }),
  toggleConnPinned: (id) => {
    const current = get().hiddenConnIds
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    persistHiddenConns(next)
    set({ hiddenConnIds: next })
  },
  showAllConns: () => {
    persistHiddenConns([])
    set({ hiddenConnIds: [] })
  },
  hideConns: (ids) => {
    const next = Array.from(new Set(ids))
    persistHiddenConns(next)
    set({ hiddenConnIds: next })
  },

  toggleConnPanel: () => {
    const open = !get().connPanelOpen
    set({ connPanelOpen: open, cmdPanelOpen: false, cmdDrawerOpen: false })
  },
  closeConnPanel: () => set({ connPanelOpen: false }),
  toggleCmdPanel: () => {
    const open = !get().cmdPanelOpen
    set({ cmdPanelOpen: open, connPanelOpen: false, cmdDrawerOpen: false })
  },
  closeCmdPanel: () => set({ cmdPanelOpen: false }),
  toggleCmdDrawer: () => {
    const open = !get().cmdDrawerOpen
    set({ cmdDrawerOpen: open, connPanelOpen: false, cmdPanelOpen: false })
  },
  closeCmdDrawer: () => set({ cmdDrawerOpen: false }),
  closeAllOverlays: () => set({ connPanelOpen: false, cmdPanelOpen: false, cmdDrawerOpen: false }),

  openCommandModal: (target) => set({ commandModal: target, connPanelOpen: false, cmdPanelOpen: false, cmdDrawerOpen: false }),
  closeCommandModal: () => set({ commandModal: null }),
  openFolderModal: (target) => set({ folderModal: target }),
  closeFolderModal: () => set({ folderModal: null })
}))
