import Icon from '../common/Icons'

/**
 * 窗口按钮：Windows/Linux 自绘（macOS 用原生红黄绿，不渲染）。
 * 自绘而不是用系统 titleBarOverlay，是为了让弹窗遮罩能一起盖住这些按钮。
 */
export default function WindowControls(): JSX.Element | null {
  const api = typeof window === 'undefined' ? undefined : window.electronAPI?.window
  const platform = typeof window === 'undefined' ? 'win32' : window.electronAPI?.platform ?? 'win32'
  if (!api || platform === 'darwin') return null

  return (
    <div className="win-controls-area">
      <button className="wc-btn" title="最小化" aria-label="最小化" onClick={() => api.minimize()}>
        <Icon name="minimize" size={14} />
      </button>
      <button className="wc-btn" title="最大化 / 还原" aria-label="最大化 / 还原" onClick={() => api.toggleMaximize()}>
        <Icon name="maximize" size={13} />
      </button>
      <button className="wc-btn wc-close" title="关闭" aria-label="关闭" onClick={() => api.close()}>
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}
