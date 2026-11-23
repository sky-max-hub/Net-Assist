import { useEffect, useRef, useState } from 'react'
import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { STATUS_META, connEndpoint, isLive } from '../../store/tab-meta'
import Icon from '../common/Icons'

export default function ConnRail(): JSX.Element {
  const tabs = useTabStore((s) => s.tabs)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const setActiveTab = useTabStore((s) => s.setActiveTab)
  const updateTabTitle = useTabStore((s) => s.updateTabTitle)
  const reorderTabs = useTabStore((s) => s.reorderTabs)
  const hiddenConnIds = useUiStore((s) => s.hiddenConnIds)
  const toggleConnPinned = useUiStore((s) => s.toggleConnPinned)
  const toggleConnPanel = useUiStore((s) => s.toggleConnPanel)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const visible = tabs.filter((t) => t.id === activeTabId || !hiddenConnIds.includes(t.id))

  useEffect(() => {
    if (!renamingId) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [renamingId])

  // 当前连接始终固定：切过去时把它从隐藏集合里摘掉
  useEffect(() => {
    if (activeTabId && hiddenConnIds.includes(activeTabId)) toggleConnPinned(activeTabId)
  }, [activeTabId, hiddenConnIds, toggleConnPinned])

  const beginRename = (id: string): void => {
    const tab = tabs.find((t) => t.id === id)
    if (!tab) return
    setDraft(tab.title)
    setRenamingId(id)
  }

  const commitRename = (): void => {
    if (renamingId) updateTabTitle(renamingId, draft.trim() || (tabs.find((t) => t.id === renamingId)?.title ?? ''))
    setRenamingId(null)
  }

  if (tabs.length === 0) {
    return (
      <div className="conn-rail" role="group" aria-label="已固定的连接">
        <button className="conn-rail-empty" onClick={toggleConnPanel} title="打开连接列表">
          未固定连接 · 展开列表
        </button>
      </div>
    )
  }

  return (
    <div className="conn-rail" role="group" aria-label="已固定的连接">
      {visible.map((tab) => {
        const sm = STATUS_META[tab.status]
        const live = isLive(tab)
        const active = tab.id === activeTabId

        if (tab.id === renamingId) {
          return (
            <span className="conn-tab is-renaming" key={tab.id}>
              <span className={`status-dot ${sm.cls}${sm.pulse ? ' pulse' : ''}`} />
              <input
                ref={inputRef}
                className="ct-input"
                value={draft}
                maxLength={32}
                aria-label={`重命名 ${tab.title}`}
                style={{ width: Math.min(150, Math.max(84, draft.length * 13 + 20)) }}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); commitRename() }
                  if (e.key === 'Escape') { e.preventDefault(); setRenamingId(null) }
                }}
              />
            </span>
          )
        }

        return (
          <button
            key={tab.id}
            className={`conn-tab${active ? ' active' : ''}${live ? '' : ' offline'}${dragOverId === tab.id && dragId !== tab.id ? ' drag-over' : ''}`}
            aria-current={active ? 'true' : undefined}
            title={`${tab.title} · ${sm.label} · ${connEndpoint(tab)} · 双击或 F2 重命名`}
            draggable
            onClick={() => {
              if (hiddenConnIds.includes(tab.id)) toggleConnPinned(tab.id)
              setActiveTab(tab.id)
            }}
            onDoubleClick={() => beginRename(tab.id)}
            onKeyDown={(e) => {
              if (e.key === 'F2') { e.preventDefault(); beginRename(tab.id) }
            }}
            onDragStart={(e) => { setDragId(tab.id); e.dataTransfer.effectAllowed = 'move' }}
            onDragOver={(e) => { e.preventDefault(); setDragOverId(tab.id) }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragId && dragId !== tab.id) {
                const from = tabs.findIndex((t) => t.id === dragId)
                const to = tabs.findIndex((t) => t.id === tab.id)
                if (from > -1 && to > -1) reorderTabs(from, to)
              }
              setDragId(null)
              setDragOverId(null)
            }}
            onDragEnd={() => { setDragId(null); setDragOverId(null) }}
          >
            <span className={`status-dot ${sm.cls}${sm.pulse ? ' pulse' : ''}`} />
            <span className="ct-name">{tab.title}</span>
          </button>
        )
      })}
    </div>
  )
}
