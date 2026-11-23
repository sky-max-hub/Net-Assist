import { useEffect, useRef, useState } from 'react'
import type { QuickCommand, QuickCommandFolder } from '../../../shared/types'
import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { useAnchoredPanel } from '../../hooks/useAnchoredPanel'
import { countCommands, filterTree, folderCommandIds, folderVisibility } from '../../store/command-tree'
import Icon from '../common/Icons'
import Menu, { menuPosition } from '../common/Menu'
import './CmdPanel.css'

interface FolderMenuState {
  folderId: string
  style: React.CSSProperties
}

interface Props {
  onFill: (content: string) => void
  onSendNow: (content: string) => void
}

export default function CmdPanel({ onFill, onSendNow }: Props): JSX.Element | null {
  const open = useUiStore((s) => s.cmdPanelOpen)
  const close = useUiStore((s) => s.closeCmdPanel)
  const openCommandModal = useUiStore((s) => s.openCommandModal)
  const openFolderModal = useUiStore((s) => s.openFolderModal)
  const tab = useTabStore((s) => s.tabs.find((t) => t.id === s.activeTabId) ?? null)
  const tree = useTabStore((s) => s.commandTree)
  const setFolderOpen = useTabStore((s) => s.setFolderOpen)
  const toggleCommandVisible = useTabStore((s) => s.toggleCommandVisible)
  const setFolderVisible = useTabStore((s) => s.setFolderVisible)
  const showAllCommands = useTabStore((s) => s.showAllCommands)

  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [folderMenu, setFolderMenu] = useState<FolderMenuState | null>(null)

  const style = useAnchoredPanel({ open, anchorSelector: '#cmd-bar-settings', panelRef, placement: 'above', align: 'end' })

  useEffect(() => {
    if (!open) return
    setQuery('')
    const onDown = (e: MouseEvent): void => {
      const target = e.target as HTMLElement
      if (panelRef.current?.contains(target)) return
      if (target.closest('#cmd-bar') || target.closest('.menu') || target.closest('.modal-backdrop')) return
      close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])

  if (!open || !tab) return null

  const hiddenSet = new Set(tab.hiddenCommandIds)
  const filtered = filterTree(tree, query)
  const total = countCommands(tree)
  const shown = total - tab.hiddenCommandIds.filter((id) => treeHas(tree, id)).length

  const commandRow = (command: QuickCommand, depth: number): JSX.Element => {
    const vis = !hiddenSet.has(command.id)
    const title = vis ? '从快捷栏隐藏' : '在快捷栏显示'
    return (
      <div className="cq-row" style={{ ['--depth' as string]: depth }} key={command.id}>
        <button className="cq-hit" title="填入发送框" onClick={() => onFill(command.content)}>
          <span className="cq-name">{command.name}</span>
          <span className="cq-preview">{command.content.replace(/[\r\n]/g, ' ')}</span>
        </button>
        <button
          className="cq-eye"
          aria-pressed={vis}
          title={title}
          aria-label={`${title}：${command.name}`}
          onClick={() => toggleCommandVisible(tab.id, command.id)}
        >
          <Icon name={vis ? 'eye' : 'eye-off'} size={14} />
        </button>
        <button className="cq-play" title="立即发送" aria-label={`发送：${command.name}`}
          onClick={() => onSendNow(command.content)}>
          <Icon name="play" size={14} />
        </button>
        <button className="cq-edit" title="编辑指令" aria-label={`编辑：${command.name}`}
          onClick={() => openCommandModal({ mode: 'edit', commandId: command.id })}>
          <Icon name="pencil" size={14} />
        </button>
      </div>
    )
  }

  const folderNode = (folder: QuickCommandFolder, depth: number): JSX.Element => {
    const ids = folderCommandIds(folder)
    const visCount = ids.filter((id) => !hiddenSet.has(id)).length
    const state = folderVisibility(hiddenSet, folder)
    const expanded = query ? true : folder.open
    const eyeTitle = state === 'on' ? '隐藏该文件夹全部指令' : '显示该文件夹全部指令'
    return (
      <div key={folder.id}>
        <div className="cq-folder" style={{ ['--depth' as string]: depth }}>
          <button className="cq-fold-btn" aria-expanded={expanded} title={folder.name}
            onClick={() => setFolderOpen(folder.id, !expanded)}>
            <Icon name="chevron" size={11} className={`chev${expanded ? '' : ' rot'}`} />
            <Icon name="folder" size={13} className="ic-folder" />
            <span className="cq-fold-name">{folder.name}</span>
            <span className="cq-count">{visCount}/{ids.length}</span>
          </button>
          <button
            className={`cq-feye${state === 'mixed' ? ' partial' : ''}`}
            aria-pressed={state === 'on'}
            title={eyeTitle}
            aria-label={`${eyeTitle}：${folder.name}`}
            onClick={() => setFolderVisible(tab.id, folder.id, state !== 'on')}
          >
            <Icon name={state === 'off' ? 'eye-off' : 'eye'} size={14} />
          </button>
          <button className="cq-more" title="更多" aria-label={`文件夹操作：${folder.name}`}
            onClick={(e) => setFolderMenu({
              folderId: folder.id,
              style: menuPosition((e.currentTarget as HTMLElement).getBoundingClientRect())
            })}>
            ⋯
          </button>
        </div>
        {expanded && (
          <>
            {folder.commands.map((c) => commandRow(c, depth + 1))}
            {folder.folders.map((f) => folderNode(f, depth + 1))}
          </>
        )}
      </div>
    )
  }

  const menuFolder = folderMenu ? findFolder(tree, folderMenu.folderId) : null

  return (
    <div className="cmd-panel" ref={panelRef} role="dialog" aria-label="快捷指令设置" style={style}>
      <div className="cp-head">
        <div>
          <div className="cp-title-line"><h2>快捷指令</h2><span className="cq-scope">{tab.title}</span></div>
          <p>眼睛图标控制是否出现在快捷栏，按连接分别保存</p>
        </div>
        <div className="cp-actions">
          <button className="icon-btn" title="新建文件夹" aria-label="新建文件夹"
            onClick={() => openFolderModal({ mode: 'create', parentId: null })}>
            <Icon name="folder" />
          </button>
          <button className="icon-btn" title="新增指令" aria-label="新增指令"
            onClick={() => openCommandModal({ mode: 'create', folderId: tree.folders[0]?.id ?? null })}>
            <Icon name="plus" />
          </button>
          <button className="icon-btn" title="关闭" aria-label="关闭快捷指令设置" onClick={close}>
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className="cp-search">
        <div className="search-box">
          <Icon name="search" size={14} />
          <input type="text" placeholder="搜索指令或文件夹" autoComplete="off" aria-label="搜索快捷指令"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="cp-toolbar">
        <button className="cp-bulk" onClick={() => { showAllCommands(tab.id); useUiStore.getState().showToast('已在当前连接显示全部指令') }}>
          全部显示
        </button>
        <span className="cp-pinned">{shown} / {total} 显示</span>
      </div>

      <div className="cmd-tree">
        {filtered.folders.length === 0 && filtered.commands.length === 0 ? (
          <div className="sb-none">没有匹配的指令</div>
        ) : (
          <>
            {filtered.folders.map((f) => folderNode(f, 0))}
            {filtered.commands.length > 0 && (
              <>
                <div className="cq-root-head">未分组</div>
                {filtered.commands.map((c) => commandRow(c, 0))}
              </>
            )}
          </>
        )}
      </div>

      <div className="cp-foot"><span className="cp-hint">快捷指令设置按连接分别保存；编辑指令可调整名称、内容与所属文件夹</span></div>

      {folderMenu && menuFolder && (
        <Menu style={folderMenu.style} onClose={() => setFolderMenu(null)}>
          <div className="menu-item" onClick={() => {
            openFolderModal({ mode: 'create', parentId: folderMenu.folderId })
            setFolderMenu(null)
          }}>在此新建子文件夹</div>
          <div className="menu-item" onClick={() => {
            openFolderModal({ mode: 'rename', folderId: folderMenu.folderId })
            setFolderMenu(null)
          }}>重命名</div>
          <div className="menu-item" onClick={() => {
            openFolderModal({ mode: 'delete', folderId: folderMenu.folderId })
            setFolderMenu(null)
          }}>删除</div>
        </Menu>
      )}
    </div>
  )
}

function treeHas(tree: { commands: QuickCommand[]; folders: QuickCommandFolder[] }, id: string): boolean {
  if (tree.commands.some((c) => c.id === id)) return true
  const walk = (folders: QuickCommandFolder[]): boolean =>
    folders.some((f) => f.commands.some((c) => c.id === id) || walk(f.folders))
  return walk(tree.folders)
}

function findFolder(tree: { folders: QuickCommandFolder[] }, id: string): QuickCommandFolder | null {
  for (const folder of tree.folders) {
    if (folder.id === id) return folder
    const hit = findFolder(folder, id)
    if (hit) return hit
  }
  return null
}