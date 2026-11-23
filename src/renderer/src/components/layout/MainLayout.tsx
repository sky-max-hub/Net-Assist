import { useEffect } from 'react'
import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { useIpcListeners } from '../../hooks/useIpc'
import TitleBar from './TitleBar'
import Welcome from '../common/Welcome'
import TabContent from '../tab/TabContent'
import ToastHost from '../common/Toast'
import SettingsModal from '../settings/SettingsModal'
import ConnPanel from '../connections/ConnPanel'
import CommandModal from '../quick-send/CommandModal'
import FolderModal from '../quick-send/FolderModal'
import './MainLayout.css'

export default function MainLayout(): JSX.Element {
  const tabs = useTabStore((s) => s.tabs)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const loadPersistedTabs = useTabStore((s) => s.loadPersistedTabs)
  const loadCommands = useTabStore((s) => s.loadCommands)
  const loadSettings = useUiStore((s) => s.loadSettings)
  const loadHiddenConns = useUiStore((s) => s.loadHiddenConns)
  const hiddenConnIds = useUiStore((s) => s.hiddenConnIds)
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null

  useIpcListeners()

  useEffect(() => {
    loadPersistedTabs()
    loadCommands()
    loadSettings()
    loadHiddenConns()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 清洗失效的隐藏连接 id（标签已被删除）
  useEffect(() => {
    const known = new Set(tabs.map((t) => t.id))
    const stale = hiddenConnIds.filter((id) => !known.has(id))
    if (tabs.length > 0 && stale.length > 0) {
      useUiStore.getState().hideConns(hiddenConnIds.filter((id) => known.has(id)))
    }
  }, [tabs, hiddenConnIds])

  // 全局快捷键：Ctrl/Cmd+K 开关快捷指令抽屉，Esc 收起所有浮层
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        if (useTabStore.getState().activeTabId) useUiStore.getState().toggleCmdDrawer()
        return
      }
      if (e.key === 'Escape') {
        // 弹窗 / 菜单自己处理 Esc，别把底下的浮层一起关掉
        if (document.querySelector('.modal-backdrop') || document.querySelector('.menu')) return
        useUiStore.getState().closeAllOverlays()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app-root">
      <TitleBar />
      <div className="app-body">
        <main className="workspace">
          {activeTab ? <TabContent tab={activeTab} /> : <Welcome />}
        </main>
      </div>
      <ConnPanel />
      <ToastHost />
      <SettingsModal />
      <CommandModal />
      <FolderModal />
    </div>
  )
}