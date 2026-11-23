import { describe, it, expect } from 'vitest'
import type { TabState } from '../../shared/types'
import { deriveGlobalStatus, isLive, statusLabelFor, filterConnections, connEndpoint } from '../tab-meta'

function tab(over: Partial<TabState>): TabState {
  return {
    id: 't', title: 'T', type: 'tcp-client', status: 'idle',
    config: { host: '127.0.0.1', port: 1 }, messages: [],
    sendOptions: { encoding: 'utf-8', displayMode: 'text', lfToCr: false, splitView: false },
    hiddenCommandIds: [],
    ...over
  }
}

describe('tab-meta 派生逻辑', () => {
  it('deriveGlobalStatus: error 优先 → active → idle', () => {
    expect(deriveGlobalStatus([tab({ status: 'error' })]).level).toBe('error')
    expect(deriveGlobalStatus([tab({ status: 'error' }), tab({ status: 'connected' })]).level).toBe('error')
    expect(deriveGlobalStatus([tab({ status: 'connected' }), tab({ status: 'listening' })]).level).toBe('active')
    expect(deriveGlobalStatus([tab({ status: 'idle' })]).level).toBe('idle')
    expect(deriveGlobalStatus([tab({ status: 'connected' })]).count).toBe(1)
  })
  it('isLive: connected/listening 为活跃', () => {
    expect(isLive(tab({ status: 'connected' }))).toBe(true)
    expect(isLive(tab({ status: 'listening' }))).toBe(true)
    expect(isLive(tab({ status: 'idle' }))).toBe(false)
  })
  it('statusLabelFor: tcp-server 监听与 udp 绑定特例', () => {
    expect(statusLabelFor(tab({ type: 'tcp-server', status: 'listening' }), 2)).toBe('监听中 · 2 客户端')
    expect(statusLabelFor(tab({ type: 'udp', status: 'connected', config: { localPort: 9000, targetHost: '127.0.0.1', targetPort: 1 } }), 0)).toBe('已绑定 · 9000')
    expect(statusLabelFor(tab({ status: 'connected' }), 0)).toBe('已连接')
  })
  it('filterConnections: 按标题、类型、状态或端点匹配', () => {
    const tabs = [tab({ id: 'a', title: '串口助手', type: 'udp', config: { localPort: 9000, targetHost: '127.0.0.1', targetPort: 1 } }), tab({ id: 'b', title: 'TCP Client 1' })]
    expect(filterConnections(tabs, '串口')).toHaveLength(1)
    expect(filterConnections(tabs, 'udp')).toHaveLength(1)
    expect(filterConnections(tabs, '9000')).toHaveLength(1)
    expect(filterConnections(tabs, 'zzz')).toHaveLength(0)
    expect(filterConnections(tabs, '')).toHaveLength(2)
  })
  it('connEndpoint: 三种模式各自的端点摘要', () => {
    expect(connEndpoint(tab({ config: { host: '10.0.0.2', port: 502 } }))).toBe('10.0.0.2:502')
    expect(connEndpoint(tab({ type: 'tcp-server', config: { port: 2001 } }))).toBe('监听 2001')
    expect(connEndpoint(tab({ type: 'udp', config: { localPort: 9000, targetHost: '127.0.0.1', targetPort: 2001 } })))
      .toBe('本地 9000 → 127.0.0.1:2001')
  })
})
