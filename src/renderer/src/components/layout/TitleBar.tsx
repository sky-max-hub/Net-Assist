import { useTabStore } from '../../store/tab-store'
import { useUiStore } from '../../store/ui-store'
import { isLive } from '../../store/tab-meta'
import Icon from '../common/Icons'
import ConnRail from '../connections/ConnRail'
import WindowControls from './WindowControls'
import './TitleBar.css'

export default function TitleBar(): JSX.Element {
  const tabs = useTabStore((s) => s.tabs)
  const connPanelOpen = useUiStore((s) => s.connPanelOpen)
  const toggleConnPanel = useUiStore((s) => s.toggleConnPanel)
  const openSettings = useUiStore((s) => s.openSettings)
  const platform = window.electronAPI?.platform ?? 'win32'

  const online = tabs.filter(isLive).length
  const connecting = tabs.some((t) => t.status === 'connecting')
  const dotClass = online > 0 ? 'st-connected' : connecting ? 'st-connecting' : 'st-idle'

  return (
    <header className={`titlebar platform-${platform}`} data-platform={platform}>
      <div className="app-title">
        <Icon name="network" size={19} />
        <span>NetAssist</span>
        <span className="at-sub">网络调试助手</span>
      </div>

      <button
        className="conn-switch"
        title="连接列表与显示设置"
        aria-label={`连接列表，${tabs.length} 个连接，${online} 个在线`}
        aria-haspopup="dialog"
        aria-expanded={connPanelOpen}
        onClick={toggleConnPanel}
      >
        <span className={`status-dot cs-dot ${dotClass}`} />
        <span className="cs-label">连接</span>
        <span className="cs-count">
          <b>{online}</b>
          <span className="cs-slash">/</span>
          <span>{tabs.length}</span>
        </span>
        <Icon name="chevron" size={12} className="cs-chev" />
      </button>

      <ConnRail />

      <div className="title-right">
        <button className="icon-btn" title="设置" aria-label="设置" onClick={openSettings}>
          <Icon name="sliders" />
        </button>
      </div>

      <WindowControls />
    </header>
  )
}
