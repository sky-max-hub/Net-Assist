import type {
  QuickCommand,
  QuickCommandFolder,
  QuickCommandTree,
  QuickSendGroup,
  QuickSendItem
} from '../../shared/types'

export interface LegacyQuickSend {
  items?: QuickSendItem[]
  groups?: QuickSendGroup[]
}

function commandOf(item: QuickSendItem): QuickCommand | null {
  if (!item || typeof item.id !== 'string') return null
  const name = typeof item.name === 'string' ? item.name : ''
  const content = typeof item.content === 'string' ? item.content : ''
  if (!name.trim()) return null
  return { id: item.id, name, content }
}

/**
 * 旧扁平数据（groups + items.groupId）→ 新树。
 * 归类失败的指令落到根层（未分组），不新建任何系统文件夹。
 */
export function migrateLegacyQuickSend(legacy: LegacyQuickSend | null | undefined): QuickCommandTree {
  const folders: QuickCommandFolder[] = []
  const byId = new Map<string, QuickCommandFolder>()
  const groups = Array.isArray(legacy?.groups) ? legacy!.groups : []

  for (const group of groups) {
    if (!group || typeof group.id !== 'string') continue
    const name = typeof group.name === 'string' ? group.name.trim() : ''
    if (!name || byId.has(group.id)) continue
    const folder: QuickCommandFolder = { id: group.id, name, open: true, commands: [], folders: [] }
    byId.set(group.id, folder)
    folders.push(folder)
  }

  const commands: QuickCommand[] = []
  const items = Array.isArray(legacy?.items) ? legacy!.items : []
  for (const item of items) {
    const command = commandOf(item)
    if (!command) continue
    const target = item.groupId ? byId.get(item.groupId) : undefined
    if (target) target.commands.push(command)
    else commands.push(command)
  }

  return { version: 2, commands, folders }
}

function normalizeFolder(raw: unknown): QuickCommandFolder | null {
  if (!raw || typeof raw !== 'object') return null
  const f = raw as Partial<QuickCommandFolder>
  if (typeof f.id !== 'string' || typeof f.name !== 'string') return null
  const commands: QuickCommand[] = Array.isArray(f.commands)
    ? f.commands
        .filter((c): c is QuickCommand => !!c && typeof c.id === 'string' && typeof c.name === 'string')
        .map((c) => ({ id: c.id, name: c.name, content: typeof c.content === 'string' ? c.content : '' }))
    : []
  const folders = Array.isArray(f.folders)
    ? f.folders.map(normalizeFolder).filter((x): x is QuickCommandFolder => !!x)
    : []
  return { id: f.id, name: f.name, open: f.open !== false, commands, folders }
}

/** 读取磁盘数据时的防御性校验：结构不对就退回空树，不让坏数据把界面打挂 */
export function normalizeTree(raw: unknown): QuickCommandTree {
  if (!raw || typeof raw !== 'object') return { version: 2, commands: [], folders: [] }
  const t = raw as Partial<QuickCommandTree>
  const commands: QuickCommand[] = Array.isArray(t.commands)
    ? t.commands
        .filter((c): c is QuickCommand => !!c && typeof c.id === 'string' && typeof c.name === 'string')
        .map((c) => ({ id: c.id, name: c.name, content: typeof c.content === 'string' ? c.content : '' }))
    : []
  const folders = Array.isArray(t.folders)
    ? t.folders.map(normalizeFolder).filter((x): x is QuickCommandFolder => !!x)
    : []
  return { version: 2, commands, folders }
}
