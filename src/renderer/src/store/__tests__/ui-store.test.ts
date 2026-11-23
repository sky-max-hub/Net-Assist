// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useUiStore } from '../ui-store'
import { SETTINGS_DEFAULTS, saveSettingsToStorage } from '../settings-schema'

beforeEach(() => { localStorage.clear(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('ui-store', () => {
  it('showToast 显示并在 1.8s 后清除（单实例）', () => {
    useUiStore.setState({ toast: null })
    useUiStore.getState().showToast('已保存')
    expect(useUiStore.getState().toast).toBe('已保存')
    vi.advanceTimersByTime(1800)
    expect(useUiStore.getState().toast).toBeNull()
  })
  it('updateSetting 更新 settings', () => {
    useUiStore.getState().updateSetting('maxTabs', 33)
    expect(useUiStore.getState().settings.maxTabs).toBe(33)
  })
  it('saveSettings 写入 localStorage 并关闭弹窗', () => {
    useUiStore.setState({ settingsModalOpen: true, settings: { ...SETTINGS_DEFAULTS, maxTabs: 8 } })
    useUiStore.getState().saveSettings()
    expect(useUiStore.getState().settingsModalOpen).toBe(false)
    expect(JSON.parse(localStorage.getItem('netassist.settings')!).maxTabs).toBe(8)
  })
  it('cancelSettings 回滚到打开时快照', () => {
    saveSettingsToStorage({ ...SETTINGS_DEFAULTS, maxTabs: 20 })
    useUiStore.getState().loadSettings()
    useUiStore.getState().openSettings()          // 快照 maxTabs=20
    useUiStore.getState().updateSetting('maxTabs', 99)
    useUiStore.getState().cancelSettings()
    expect(useUiStore.getState().settings.maxTabs).toBe(20)
    expect(useUiStore.getState().settingsModalOpen).toBe(false)
  })
  it('resetSettings 恢复默认', () => {
    useUiStore.setState({ settings: { ...SETTINGS_DEFAULTS, maxTabs: 5 } })
    useUiStore.getState().resetSettings()
    expect(useUiStore.getState().settings.maxTabs).toBe(20)
  })

  it('三个浮层互斥：打开一个会关掉其它两个', () => {
    useUiStore.setState({ connPanelOpen: false, cmdPanelOpen: false, cmdDrawerOpen: false })
    useUiStore.getState().toggleConnPanel()
    expect(useUiStore.getState().connPanelOpen).toBe(true)
    useUiStore.getState().toggleCmdDrawer()
    expect(useUiStore.getState().cmdDrawerOpen).toBe(true)
    expect(useUiStore.getState().connPanelOpen).toBe(false)
    useUiStore.getState().toggleCmdPanel()
    expect(useUiStore.getState().cmdPanelOpen).toBe(true)
    expect(useUiStore.getState().cmdDrawerOpen).toBe(false)
  })

  it('hiddenConnIds 持久化到 localStorage，并可全部恢复', () => {
    useUiStore.getState().showAllConns()
    useUiStore.getState().toggleConnPinned('t1')
    expect(useUiStore.getState().hiddenConnIds).toEqual(['t1'])
    expect(JSON.parse(localStorage.getItem('netassist.hiddenConns')!)).toEqual(['t1'])
    useUiStore.getState().toggleConnPinned('t1')
    expect(useUiStore.getState().hiddenConnIds).toEqual([])
    useUiStore.getState().hideConns(['t2', 't3'])
    useUiStore.getState().showAllConns()
    expect(useUiStore.getState().hiddenConnIds).toEqual([])
  })
})