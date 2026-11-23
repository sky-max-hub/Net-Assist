import { useEffect, useRef } from 'react'
import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { useAnchoredPanel } from '../../hooks/useAnchoredPanel'
import Icon from '../common/Icons'
import type { QuickCommand, QuickCommandFolder } from '../../../shared/types'
import './CmdBar.css'

interface Props {
  onFill: (content: string) => void
  onSendNow: (content: string) => void
  /** 是否有活动标签（决定显示「请先建立连接」还是指令列表） */
  hasTab: boolean
}

interface Lane { key: string; label: string; commands: QuickCommand[] }

export default function CmdDrawer({ onFill, onSendNow, hasTab }: Props): JSX.Element | null {
  const open = useUiStore((s) => s.cmdDrawerOpen)
  const close = useUiStore((s) => s.closeCmdDrawer)
  const openCommandModal = useUiStore((s) => s.openCommandModal)
  const tab = useTabStore((s) => s.tabs.find((t) => t.id === s.activeTabId) ?? null)
  const tree = useTabStore((s) => s.commandTree)
  const drawerRef = useRef<HTMLDivElement>(null)

  const style = useAnchoredPanel({ open, anchorSelector: '#cmd-bar', panelRef: drawerRef, placement: 'above', offset: 6 })

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      const target = e.target as HTMLElement
      if (drawerRef.current?.contains(target)) return
      if (target.closest('#cmd-bar') || target.closest('.menu')) return
      close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])

  if (!open) return null

  const hidden = new Set(tab?.hiddenCommandIds ?? [])
  const lanes: Lane[] = []
  const collect = (folders: QuickCommandFolder[], trail: string[]): void => {
    for (const folder of folders) {
      const path = [...trail, folder.name]
      const commands = folder.commands.filter((c) => !hidden.has(c.id))
      if (commands.length) lanes.push({ key: folder.id, label: path.join(' / '), commands })
      collect(folder.folders, path)
    }
  }
  collect(tree.folders, [])
  const rootCommands = tree.commands.filter((c) => !hidden.has(c.id))
  if (rootCommands.length) lanes.push({ key: '__root__', label: '未分组', commands: rootCommands })

  const total = tree.commands.length + tree.folders.reduce((n, f) => n + countFolder(f), 0)

  return (
    <div className="cmd-drawer" ref={drawerRef} role="dialog" aria-label="快捷指令" style={style}>
      <div className="cmd-drawer-head">
        <span className="cmd-drawer-title">当前连接</span>
        <span className="cmd-drawer-scope">{tab?.title ?? '无连接'}</span>
        <span className="spacer" />
        <button className="icon-btn cmd-drawer-close" title="收起 (Esc)" aria-label="收起快捷指令" onClick={close}>
          <Icon name="x" />
        </button>
      </div>
      <div className="cmd-drawer-body">
        {!hasTab ? (
          <div className="cmd-empty">请先建立连接</div>
        ) : lanes.length === 0 ? (
          total === 0 ? (
            <button className="cmd-empty" onClick={() => openCommandModal({ mode: 'create', folderId: tree.folders[0]?.id ?? null })}>
              + 添加快捷指令
            </button>
          ) : (
            <button className="cmd-empty" onClick={() => useUiStore.getState().toggleCmdPanel()}>
              当前连接未显示任何指令 · 打开快捷指令设置
            </button>
          )
        ) : (
          lanes.map((lane) => (
            <div className="cmd-lane" key={lane.key}>
              <div className="cmd-lane-head" title={lane.label}>
                <Icon name="folder" />
                <span className="cmd-lane-name">{lane.label}</span>
                <span className="n">{lane.commands.length}</span>
              </div>
              <div className="cmd-lane-chips">
                {lane.commands.map((c) => (
                  <span
                    key={c.id}
                    className="chip"
                    role="button"
                    tabIndex={0}
                    aria-label={`填入 ${c.name}`}
                    title={`填入发送框 · ${c.name}`}
                    onClick={() => { onFill(c.content); close() }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFill(c.content); close() }
                    }}
                  >
                    <span className="chip-name">{c.name}</span>
                    <button
                      className="chip-send"
                      title="立即发送"
                      aria-label={`发送 ${c.name}`}
                      onClick={(e) => { e.stopPropagation(); onSendNow(c.content); close() }}
                    >
                      <Icon name="play" size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function countFolder(folder: QuickCommandFolder): number {
  return folder.commands.length + folder.folders.reduce((n, f) => n + countFolder(f), 0)
}