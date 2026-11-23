import Store from 'electron-store'
import type {
  PersistedTab,
  QuickCommandTree,
  QuickSendItem,
  QuickSendGroup
} from '../../shared/types'
import { migrateLegacyQuickSend, normalizeTree } from './command-migration'

interface QuickSendData {
  items: QuickSendItem[]
  groups: QuickSendGroup[]
}

interface StoreSchema {
  tabs: PersistedTab[]
  quickSend: QuickSendData
  /** 新指令树；故意不放进 defaults，避免「键存在」被误判为已迁移 */
  commandTree?: QuickCommandTree
  meta: { commandTreeVersion?: number }
}

const store = new Store<StoreSchema>({
  name: 'config',
  defaults: {
    tabs: [],
    quickSend: { items: [], groups: [] },
    meta: {}
  }
})

export function getTabs(): PersistedTab[] {
  try {
    const tabs = store.get('tabs', []) as PersistedTab[]
    if (!Array.isArray(tabs)) {
      console.error('[tab-store] stored tabs is not an array, returning []')
      return []
    }
    const validTypes = ['tcp-client', 'tcp-server', 'udp']
    return tabs.filter(
      (t) => {
        const valid = t &&
          typeof t.id === 'string' &&
          typeof t.title === 'string' &&
          validTypes.includes(t.type as string) &&
          typeof t.config === 'object'
        if (!valid) {
          console.warn('[tab-store] skipping invalid tab entry:', t)
        }
        return valid
      }
    )
  } catch (err) {
    console.error('[tab-store] failed to read tabs from store:', err)
    return []
  }
}

export function saveTabs(tabs: PersistedTab[]): void {
  try {
    store.set('tabs', tabs)
  } catch (err) {
    console.error('[tab-store] failed to save tabs to store:', err)
  }
}

export function getQuickSend(): QuickSendData {
  try {
    return store.get('quickSend', { items: [], groups: [] })
  } catch (err) {
    console.error('[tab-store] failed to read quickSend:', err)
    return { items: [], groups: [] }
  }
}

export const COMMAND_TREE_VERSION = 2

/**
 * 读取指令树。首次读到旧版本时做一次性迁移：
 * 判据是 meta.commandTreeVersion，不是「commandTree 键是否存在」
 * （electron-store 会把 defaults 合并回写，键存在性不可靠）。
 */
export function getCommandTree(): QuickCommandTree {
  try {
    const version = store.get('meta', {} as StoreSchema['meta'])?.commandTreeVersion
    if (version === COMMAND_TREE_VERSION) {
      return normalizeTree(store.get('commandTree'))
    }
    const migrated = migrateLegacyQuickSend(getQuickSend())
    store.set('commandTree', migrated)
    store.set('meta', { ...(store.get('meta', {}) || {}), commandTreeVersion: COMMAND_TREE_VERSION })
    return migrated
  } catch (err) {
    console.error('[tab-store] failed to read/migrate commandTree:', err)
    return { version: 2, commands: [], folders: [] }
  }
}

export function saveCommandTree(tree: QuickCommandTree): void {
  try {
    store.set('commandTree', tree)
  } catch (err) {
    console.error('[tab-store] failed to save commandTree:', err)
  }
}