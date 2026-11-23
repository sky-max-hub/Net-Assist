import { useEffect, useRef, useState } from 'react'
import type { TabState } from '../../../shared/types'
import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { useIpc } from '../../hooks/useIpc'
import { useAnchoredPanel } from '../../hooks/useAnchoredPanel'
import { STATUS_META, TYPE_META, connEndpoint, filterConnections, isLive } from '../../store/tab-meta'
import Icon from '../common/Icons'
import Menu, { menuPosition } from '../common/Menu'
import type { TabType } from '../../../shared/types'
import './ConnPanel.css'

const NEW_TAB_ITEMS: { type: TabType; icon: 'client' | 'server' | 'udp'; title: string; desc: string }[] = [
  { type: 'tcp-client', icon: 'client', title: 'TCP Client', desc: '连接远程主机' },
  { type: 'tcp-server', icon: 'server', title: 'TCP Server', desc: '本地监听服务' },
  { type: 'udp', icon: 'udp', title: 'UDP', desc: '无连接定向收发' }
]

export default function ConnPanel(): JSX.Element | null {
  const open = useUiStore((s) => s.connPanelOpen)
  const close = useUiStore((s) => s.closeConnPanel)
  const hidden = useUiStore((s) => s.hiddenConnIds)
  const togglePinned = useUiStore((s) => s.toggleConnPinned)
  const showAll = useUiStore((s) => s.showAllConns)
  const hideConns = useUiStore((s) => s.hideConns)
  const showToast = useUiStore((s) => s.showToast)
  const tabs = useTabStore((s) => s.tabs)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const setActiveTab = useTabStore((s) => s.setActiveTab)
  const closeTab = useTabStore((s) => s.closeTab)
  const createTab = useTabStore((s) => s.createTab)
  const { disconnect } = useIpc()

  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [newMenu, setNewMenu] = useState<React.CSSProperties | null>(null)

  const style = useAnchoredPanel({ open, anchorSelector: '.conn-switch', panelRef, placement: 'below' })

  useEffect(() => {
    if (!open) return
    setQuery('')
    const onDown = (e: MouseEvent): void => {
      const target = e.target as HTMLElement
      if (panelRef.current?.contains(target)) return
      if (target.closest('.conn-switch') || target.closest('.menu') || target.closest('.modal-backdrop')) return
      close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])

  if (!open) return null

  const current = tabs.find((t) => t.id === activeTabId) ?? null
  const others = filterConnections(tabs.filter((t) => t.id !== activeTabId), query)
  const online = others.filter(isLive)
  const offline = others.filter((t) => !isLive(t))
  const currentMatches = current ? filterConnections([current], query).length > 0 : false
  const pinnedCount = tabs.filter((t) => t.id === activeTabId || !hidden.includes(t.id)).length
  const onlineCount = tabs.filter(isLive).length

  const isPinned = (tab: TabState): boolean => tab.id === activeTabId || !hidden.includes(tab.id)

  const closeConnection = async (id: string): Promise<void> => {
    try { await disconnect(id) } catch { /* 强制关闭 */ }
    closeTab(id)
  }

  const row = (tab: TabState): JSX.Element => {
    const sm = STATUS_META[tab.status]
    const tm = TYPE_META[tab.type]
    const cur = tab.id === activeTabId
    const pinned = isPinned(tab)
    const eyeTitle = cur ? '当前连接始终固定在标题栏' : pinned ? '从标题栏隐藏' : '固定在标题栏显示'
    return (
      <div className={`cp-row${cur ? ' is-current' : ''}`} key={tab.id}>
        <button
          className="cp-main"
          aria-current={cur ? 'true' : undefined}
          aria-label={`切换到 ${tab.title}，${sm.label}`}
          onClick={() => { setActiveTab(tab.id); close() }}
        >
          <span className={`status-dot ${sm.cls}${sm.pulse ? ' pulse' : ''}`} />
          <span className="cp-info">
            <span className="cp-name-line">
              <span className="cp-name">{tab.title}</span>
              {cur && <span className="cp-pill">当前</span>}
            </span>
            <span className="cp-meta">{tm.label} · {sm.label} · {connEndpoint(tab)}</span>
          </span>
        </button>
        <button
          className="cp-eye"
          aria-pressed={pinned}
          disabled={cur}
          title={eyeTitle}
          aria-label={`${eyeTitle}：${tab.title}`}
          onClick={() => { togglePinned(tab.id); showToast(pinned ? '已从标题栏隐藏' : '已固定到标题栏') }}
        >
          <Icon name={pinned ? 'eye' : 'eye-off'} size={15} />
        </button>
        <button className="cp-close" title="关闭连接" aria-label={`关闭连接：${tab.title}`} onClick={() => { void closeConnection(tab.id) }}>
          <Icon name="x" size={14} />
        </button>
      </div>
    )
  }

  const group = (label: string, arr: TabState[]): JSX.Element | null =>
    arr.length ? (
      <div className="cp-group" key={label}>
        <div className="cp-group-head"><span>{label}</span><span className="n">{arr.length}</span></div>
        {arr.map(row)}
      </div>
    ) : null

  const empty = !(current && currentMatches) && online.length === 0 && offline.length === 0

  return (
    <div className="conn-panel open" ref={panelRef} role="dialog" aria-label="连接列表与显示设置" style={style}>
      <div className="cp-head">
        <div>
          <div className="cp-title-line">
            <h2>连接</h2>
            <span className="cp-online">{onlineCount} 在线 · {tabs.length} 个连接</span>
          </div>
          <p>点按行切换连接，眼睛图标固定到标题栏</p>
        </div>
        <div className="cp-actions">
          <button className="icon-btn" title="新建连接" aria-label="新建连接"
            onClick={(e) => setNewMenu(menuPosition((e.currentTarget as HTMLElement).getBoundingClientRect()))}>
            <Icon name="plus" />
          </button>
          <button className="icon-btn" title="关闭" aria-label="关闭连接列表" onClick={close}>
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className="cp-search">
        <div className="search-box">
          <Icon name="search" size={14} />
          <input type="text" placeholder="搜索名称、类型或地址" autoComplete="off" aria-label="搜索连接"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="cp-toolbar">
        <button className="cp-bulk" onClick={() => { showAll(); showToast('已全部固定') }}>全部固定</button>
        <button className="cp-bulk" onClick={() => {
          hideConns(tabs.filter((t) => t.id !== activeTabId && !isLive(t)).map((t) => t.id))
          showToast('仅固定在线连接')
        }}>仅固定在线</button>
        <span className="cp-pinned">{pinnedCount} 个固定</span>
      </div>

      <div className="cp-list">
        {empty ? <div className="sb-none">没有匹配的连接</div> : (
          <>
            {current && currentMatches && group('当前连接', [current])}
            {group('在线', online)}
            {group('离线', offline)}
          </>
        )}
      </div>

      <div className="cp-foot"><span className="cp-hint">未被固定的连接仍可在此切换，隐藏不会断开连接</span></div>

      {newMenu && (
        <Menu title="新建连接" style={newMenu} onClose={() => setNewMenu(null)}>
          {NEW_TAB_ITEMS.map((it) => (
            <div key={it.type} className="menu-item" onClick={() => {
              const id = createTab(it.type)
              if (id) showToast(`已创建 ${TYPE_META[it.type].label}`)
              setNewMenu(null)
              close()
            }}>
              <span className="mi-icon"><Icon name={it.icon} /></span>
              <span className="mi-text"><span className="mi-title">{it.title}</span><br /><span className="mi-desc">{it.desc}</span></span>
            </div>
          ))}
        </Menu>
      )}
    </div>
  )
}