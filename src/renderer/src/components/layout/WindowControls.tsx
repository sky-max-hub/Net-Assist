import Icon from '../common/Icons'

/**
 * 无边框窗口的兜底按钮：只有系统没有提供 Window Controls Overlay 时才渲染，
 * 保证任何平台都能最小化/最大化/关闭窗口。
 */
export default function WindowControls(): JSX.Element | null {
  if (typeof navigator === 'undefined') return null
  const overlay = (navigator as unknown as { windowControlsOverlay?: { visible?: boolean } }).windowControlsOverlay
  const hasNativeControls = overlay?.visible === true
  if (hasNativeControls) return <div className="win-controls-area" aria-hidden="true" />

  const api = window.electronAPI?.window
  if (!api) return null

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
