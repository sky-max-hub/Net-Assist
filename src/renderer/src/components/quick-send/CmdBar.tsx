import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { countCommands, treeCommandIds } from '../../store/command-tree'
import Icon from '../common/Icons'
import './CmdBar.css'

export default function CmdBar(): JSX.Element {
  const tab = useTabStore((s) => s.tabs.find((t) => t.id === s.activeTabId) ?? null)
  const tree = useTabStore((s) => s.commandTree)
  const drawerOpen = useUiStore((s) => s.cmdDrawerOpen)
  const panelOpen = useUiStore((s) => s.cmdPanelOpen)
  const toggleDrawer = useUiStore((s) => s.toggleCmdDrawer)
  const togglePanel = useUiStore((s) => s.toggleCmdPanel)
  const openCommandModal = useUiStore((s) => s.openCommandModal)

  const total = countCommands(tree)
  const hidden = new Set(tab?.hiddenCommandIds ?? [])
  const visible = tab ? treeCommandIds(tree).filter((id) => !hidden.has(id)).length : 0
  const disabled = !tab

  return (
    <div className="cmd-bar" id="cmd-bar">
      <div className="cmd-bar-head">
        <button
          className="cmd-bar-btn"
          aria-expanded={drawerOpen}
          disabled={disabled}
          title="展开快捷指令，点击指令填入发送框"
          onClick={toggleDrawer}
        >
          <Icon name="folder" />
          <span>快捷指令</span>
          <span className="cb-count"><b>{visible}</b><span className="cs-slash">/</span><span>{total}</span></span>
          <Icon name="chevron" size={11} className="cb-chev" />
        </button>
        <span className="cmd-bar-scope">
          <span className="cb-conn">{tab?.title ?? '无连接'}</span>
          <span className="cb-sep">·</span>
          <span>仅本连接</span>
        </span>
        <span className="spacer" />
        <button
          id="cmd-bar-settings"
          className="cmd-bar-link"
          aria-expanded={panelOpen}
          disabled={disabled}
          title="快捷指令设置"
          onClick={togglePanel}
        >
          <Icon name="eye" /><span>快捷指令设置</span>
        </button>
        <button
          className="icon-btn cmd-bar-add"
          title="新增指令"
          aria-label="新增指令"
          disabled={disabled}
          onClick={() => openCommandModal({ mode: 'create', folderId: tree.folders[0]?.id ?? null })}
        >
          <Icon name="plus" />
        </button>
      </div>
    </div>
  )
}