// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { render, fireEvent, screen, cleanup } from '@testing-library/react'
import MainLayout from '../MainLayout'
import ConnPanel from '../../connections/ConnPanel'
import CmdPanel from '../../quick-send/CmdPanel'
import { useTabStore } from '../../../store/tab-store'
import { useUiStore } from '../../../store/ui-store'
import { emptyTree } from '../../../store/command-tree'
import type { TabState } from '../../../../shared/types'

function mkTab(over: Partial<TabState> & { id: string }): TabState {
  return {
    title: over.id,
    type: 'tcp-client',
    status: 'idle',
    config: { host: '127.0.0.1', port: 2001 },
    messages: [],
    sendOptions: { encoding: 'utf-8', displayMode: 'text', lfToCr: false, splitView: true },
    hiddenCommandIds: [],
    ...over
  }
}

beforeEach(() => {
  cleanup()
  ;(window as any).electronAPI = {
    platform: 'win32',
    connect: () => Promise.resolve(),
    disconnect: () => Promise.resolve(),
    send: () => Promise.resolve(),
    serverSetTarget: () => Promise.resolve(),
    encoding: { encodeText: () => Promise.resolve([]) },
    onStatus: () => () => {},
    onData: () => () => {},
    onError: () => () => {},
    onClientJoined: () => () => {},
    onClientLeft: () => () => {},
    store: { loadTabs: () => Promise.resolve([]), saveTabs: () => {} },
    commands: { load: () => Promise.resolve(emptyTree()), save: () => {} },
    window: { minimize: () => {}, toggleMaximize: () => {}, close: () => {} }
  }
  useTabStore.setState({ tabs: [], activeTabId: null, commandTree: emptyTree() })
  useUiStore.setState({ hiddenConnIds: [], connPanelOpen: false, cmdPanelOpen: false, cmdDrawerOpen: false, commandModal: null, folderModal: null, settingsModalOpen: false, toast: null })
})

describe('布局骨架', () => {
  it('有标签时渲染标题栏、连接条与快捷指令栏', () => {
    const t1 = mkTab({ id: 't1' })
    useTabStore.setState({ tabs: [t1], activeTabId: 't1' })
    const { container } = render(<MainLayout />)
    expect(container.querySelector('.titlebar')).toBeTruthy()
    expect(container.querySelector('.conn-rail')).toBeTruthy()
    expect(container.querySelector('.cmd-bar')).toBeTruthy()
    expect(container.querySelector('.workspace')).toBeTruthy()
  })

  it('没有标签时只渲染欢迎页，不渲染发送区', () => {
    const { container } = render(<MainLayout />)
    expect(container.querySelector('.welcome')).toBeTruthy()
    expect(container.querySelector('.cmd-bar')).toBeNull()
  })
})

describe('标题栏连接胶囊', () => {
  it('双击胶囊改名，Enter 提交', () => {
    useTabStore.setState({ tabs: [mkTab({ id: 't1', title: '旧名字' })], activeTabId: 't1' })
    const { container } = render(<MainLayout />)
    fireEvent.doubleClick(container.querySelector('.conn-tab')!)
    const input = container.querySelector('.ct-input') as HTMLInputElement
    expect(input).toBeTruthy()
    fireEvent.change(input, { target: { value: '新名字' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(useTabStore.getState().tabs[0].title).toBe('新名字')
  })

  it('点击胶囊切换连接', () => {
    useTabStore.setState({ tabs: [mkTab({ id: 't1' }), mkTab({ id: 't2' })], activeTabId: 't1' })
    const { container } = render(<MainLayout />)
    const pills = container.querySelectorAll('.conn-tab')
    fireEvent.click(pills[1])
    expect(useTabStore.getState().activeTabId).toBe('t2')
  })
})

describe('快捷指令抽屉', () => {
  it('按文件夹车道渲染 chip，点击填入发送框', () => {
    const tree = {
      version: 2 as const,
      commands: [{ id: 'c9', name: '心跳', content: 'ping' }],
      folders: [{
        id: 'f1', name: 'Modbus', open: true,
        commands: [{ id: 'c1', name: '读寄存器', content: '01 03' }],
        folders: []
      }]
    }
    useTabStore.setState({ tabs: [mkTab({ id: 't1' })], activeTabId: 't1', commandTree: tree })
    useUiStore.setState({ cmdDrawerOpen: true })
    const { container } = render(<MainLayout />)
    expect(container.querySelectorAll('.cmd-lane').length).toBe(2)
    expect(container.textContent).toContain('Modbus')
    expect(container.textContent).toContain('未分组')
  })
})

describe('连接浮层', () => {
  it('眼睛切换固定，当前连接的眼睛禁用', () => {
    const t1 = mkTab({ id: 't1', title: 'A' })
    const t2 = mkTab({ id: 't2', title: 'B' })
    useTabStore.setState({ tabs: [t1, t2], activeTabId: 't1' })
    useUiStore.setState({ connPanelOpen: true })
    render(<ConnPanel />)

    const eyeA = screen.getByLabelText('当前连接始终固定在标题栏：A')
    expect((eyeA as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByLabelText('从标题栏隐藏：B'))
    expect(useUiStore.getState().hiddenConnIds).toEqual(['t2'])
  })

  it('搜索过滤连接', () => {
    const t1 = mkTab({ id: 't1', title: 'Alpha' })
    const t2 = mkTab({ id: 't2', title: 'Beta' })
    useTabStore.setState({ tabs: [t1, t2], activeTabId: 't1' })
    useUiStore.setState({ connPanelOpen: true })
    const { container } = render(<ConnPanel />)
    fireEvent.change(container.querySelector('.cp-search input')!, { target: { value: 'Beta' } })
    expect(container.textContent).toContain('Beta')
    expect(container.textContent).not.toContain('Alpha')
  })
})

describe('快捷指令设置浮层', () => {
  it('文件夹三态眼睛：部分显示时点击变全显', () => {
    let tree = emptyTree()
    tree = {
      ...tree,
      folders: [{
        id: 'f1', name: 'Modbus', open: true,
        commands: [{ id: 'c1', name: '读', content: '01' }, { id: 'c2', name: '写', content: '02' }],
        folders: []
      }]
    }
    const t1 = mkTab({ id: 't1', hiddenCommandIds: ['c2'] })
    useTabStore.setState({ tabs: [t1], activeTabId: 't1', commandTree: tree })
    useUiStore.setState({ cmdPanelOpen: true })
    const { container } = render(<CmdPanel onFill={() => {}} onSendNow={() => {}} />)
    expect(container.textContent).toContain('1/2')
    fireEvent.click(screen.getByLabelText('显示该文件夹全部指令：Modbus'))
    expect(useTabStore.getState().tabs[0].hiddenCommandIds).toEqual([])
  })

  it('点击指令填入发送框，铅笔进入编辑', () => {
    const tree = {
      version: 2 as const,
      commands: [{ id: 'c1', name: 'Ping', content: 'ping' }],
      folders: []
    }
    const t1 = mkTab({ id: 't1' })
    useTabStore.setState({ tabs: [t1], activeTabId: 't1', commandTree: tree })
    useUiStore.setState({ cmdPanelOpen: true })
    const filled: string[] = []
    const { container } = render(<CmdPanel onFill={(c) => filled.push(c)} onSendNow={() => {}} />)
    fireEvent.click(container.querySelector('.cq-hit')!)
    expect(filled).toEqual(['ping'])
    fireEvent.click(container.querySelector('.cq-edit')!)
    expect(useUiStore.getState().commandModal).toEqual({ mode: 'edit', commandId: 'c1' })
    // 父浮层不关闭：改完指令还能继续在同一面板里操作
    expect(useUiStore.getState().cmdPanelOpen).toBe(true)
  })
})