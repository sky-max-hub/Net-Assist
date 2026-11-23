import type { QuickCommand, QuickCommandFolder, QuickCommandTree } from '../../../shared/types'

/**
 * 指令树的不可变操作集合。
 * 约定：所有函数都不修改入参，返回新树；根层命令放在 tree.commands（即「未分组」）。
 */

export function emptyTree(): QuickCommandTree {
  return { version: 2, commands: [], folders: [] }
}

export function walkFolders(
  tree: QuickCommandTree | QuickCommandFolder,
  visit: (folder: QuickCommandFolder, depth: number, parentId: string | null) => void,
  depth = 0,
  parentId: string | null = null
): void {
  for (const folder of tree.folders) {
    visit(folder, depth, parentId)
    walkFolders(folder, visit, depth + 1, folder.id)
  }
}

export function findFolder(
  tree: QuickCommandTree,
  id: string
): { folder: QuickCommandFolder; parentId: string | null } | null {
  let hit: { folder: QuickCommandFolder; parentId: string | null } | null = null
  walkFolders(tree, (folder, _depth, parentId) => {
    if (!hit && folder.id === id) hit = { folder, parentId }
  })
  return hit
}

export function findCommand(
  tree: QuickCommandTree,
  id: string
): { command: QuickCommand; folderId: string | null } | null {
  const root = tree.commands.find((c) => c.id === id)
  if (root) return { command: root, folderId: null }
  let hit: { command: QuickCommand; folderId: string | null } | null = null
  walkFolders(tree, (folder) => {
    if (hit) return
    const found = folder.commands.find((c) => c.id === id)
    if (found) hit = { command: found, folderId: folder.id }
  })
  return hit
}

export function folderCommandIds(folder: QuickCommandFolder): string[] {
  const ids = folder.commands.map((c) => c.id)
  for (const child of folder.folders) ids.push(...folderCommandIds(child))
  return ids
}

export function treeCommandIds(tree: QuickCommandTree): string[] {
  const ids = tree.commands.map((c) => c.id)
  walkFolders(tree, (folder) => {
    for (const c of folder.commands) ids.push(c.id)
  })
  return ids
}

export function countCommands(tree: QuickCommandTree): number {
  return treeCommandIds(tree).length
}

function mapFolder(
  tree: QuickCommandTree,
  id: string,
  fn: (folder: QuickCommandFolder) => QuickCommandFolder
): QuickCommandTree {
  const walk = (folders: QuickCommandFolder[]): QuickCommandFolder[] =>
    folders.map((folder) => {
      if (folder.id === id) return fn(folder)
      const children = walk(folder.folders)
      return children === folder.folders ? folder : { ...folder, folders: children }
    })
  const next = walk(tree.folders)
  return next === tree.folders ? tree : { ...tree, folders: next }
}

export function insertCommand(
  tree: QuickCommandTree,
  folderId: string | null,
  command: QuickCommand
): QuickCommandTree {
  if (!folderId) return { ...tree, commands: [...tree.commands, command] }
  return mapFolder(tree, folderId, (folder) => ({
    ...folder,
    commands: [...folder.commands, command]
  }))
}

export function updateCommand(
  tree: QuickCommandTree,
  id: string,
  patch: Partial<Pick<QuickCommand, 'name' | 'content'>>
): QuickCommandTree {
  const patchList = (list: QuickCommand[]): QuickCommand[] =>
    list.map((c) => (c.id === id ? { ...c, ...patch } : c))
  const commands = patchList(tree.commands)
  const walk = (folders: QuickCommandFolder[]): QuickCommandFolder[] =>
    folders.map((folder) => ({
      ...folder,
      commands: patchList(folder.commands),
      folders: walk(folder.folders)
    }))
  return { ...tree, commands, folders: walk(tree.folders) }
}

function withoutCommand(list: QuickCommand[], id: string): QuickCommand[] {
  return list.filter((c) => c.id !== id)
}

export function removeCommand(tree: QuickCommandTree, id: string): QuickCommandTree {
  const commands = withoutCommand(tree.commands, id)
  const walk = (folders: QuickCommandFolder[]): QuickCommandFolder[] =>
    folders.map((folder) => ({
      ...folder,
      commands: withoutCommand(folder.commands, id),
      folders: walk(folder.folders)
    }))
  return { ...tree, commands, folders: walk(tree.folders) }
}

export function moveCommand(
  tree: QuickCommandTree,
  id: string,
  folderId: string | null
): QuickCommandTree {
  const hit = findCommand(tree, id)
  if (!hit) return tree
  if (hit.folderId === folderId) return tree
  return insertCommand(removeCommand(tree, id), folderId, hit.command)
}

export function insertFolder(
  tree: QuickCommandTree,
  parentId: string | null,
  folder: QuickCommandFolder
): QuickCommandTree {
  if (!parentId) return { ...tree, folders: [...tree.folders, folder] }
  return mapFolder(tree, parentId, (parent) => ({
    ...parent,
    folders: [...parent.folders, folder]
  }))
}

export function renameFolder(tree: QuickCommandTree, id: string, name: string): QuickCommandTree {
  return mapFolder(tree, id, (folder) => ({ ...folder, name }))
}

export function setFolderOpen(tree: QuickCommandTree, id: string, open: boolean): QuickCommandTree {
  return mapFolder(tree, id, (folder) => ({ ...folder, open }))
}

/** 删除文件夹：其命令与子文件夹追加到父级尾部（不级联删除），顺序保持 */
export function removeFolder(tree: QuickCommandTree, id: string): QuickCommandTree {
  const hit = findFolder(tree, id)
  if (!hit) return tree
  const target = hit.folder
  const parentId = hit.parentId

  const dropAndCollect = (folders: QuickCommandFolder[]): QuickCommandFolder[] =>
    folders.filter((folder) => folder.id !== id)

  if (!parentId) {
    return {
      ...tree,
      commands: [...tree.commands, ...target.commands],
      folders: [...dropAndCollect(tree.folders), ...target.folders]
    }
  }

  return mapFolder(tree, parentId, (parent) => ({
    ...parent,
    commands: [...parent.commands, ...target.commands],
    folders: [...dropAndCollect(parent.folders), ...target.folders]
  }))
}

/** 供「所属文件夹」下拉使用：label 用不换行空格按层级缩进 */
export function folderOptions(tree: QuickCommandTree): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = []
  walkFolders(tree, (folder, depth) => {
    out.push({ id: folder.id, label: '  '.repeat(depth) + folder.name })
  })
  return out
}

/** 搜索：只保留命中的命令与包含命中的路径，命中时强制展开 */
export function filterTree(tree: QuickCommandTree, query: string): QuickCommandTree {
  const q = query.trim().toLowerCase()
  if (!q) return tree
  const hit = (c: QuickCommand): boolean =>
    c.name.toLowerCase().includes(q) || c.content.toLowerCase().includes(q)

  const filterFolder = (folder: QuickCommandFolder): QuickCommandFolder | null => {
    const commands = folder.commands.filter(hit)
    const folders = folder.folders.map(filterFolder).filter((f): f is QuickCommandFolder => !!f)
    if (!commands.length && !folders.length && !folder.name.toLowerCase().includes(q)) return null
    return { ...folder, open: true, commands, folders }
  }

  return {
    ...tree,
    commands: tree.commands.filter(hit),
    folders: tree.folders.map(filterFolder).filter((f): f is QuickCommandFolder => !!f)
  }
}

export type FolderVisibility = 'on' | 'off' | 'mixed'

export function folderVisibility(
  hidden: ReadonlySet<string>,
  folder: QuickCommandFolder
): FolderVisibility {
  const ids = folderCommandIds(folder)
  if (!ids.length) return 'on'
  const visible = ids.filter((id) => !hidden.has(id)).length
  if (visible === 0) return 'off'
  if (visible === ids.length) return 'on'
  return 'mixed'
}
