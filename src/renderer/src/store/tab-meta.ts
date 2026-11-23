import type { TabState, TabStatus, TabType, TcpClientConfig, TcpServerConfig, UdpConfig } from '../../shared/types'
import type { IconName } from '../components/common/Icons'

export interface TypeMeta { label: string; pill: string; tag: string; icon: IconName }
export interface StatusMeta { cls: string; label: string; pulse?: boolean }

export const TYPE_META: Record<TabType, TypeMeta> = {
  'tcp-client': { label: 'TCP Client', pill: 'tp-tc', tag: 'TC', icon: 'client' },
  'tcp-server': { label: 'TCP Server', pill: 'tp-ts', tag: 'TS', icon: 'server' },
  udp: { label: 'UDP', pill: 'tp-ud', tag: 'UD', icon: 'udp' }
}

export const STATUS_META: Record<TabStatus, StatusMeta> = {
  idle: { cls: 'st-idle', label: '未连接' },
  connecting: { cls: 'st-connecting', label: '连接中…', pulse: true },
  connected: { cls: 'st-connected', label: '已连接' },
  listening: { cls: 'st-listening', label: '监听中' },
  error: { cls: 'st-error', label: '错误' }
}

const LIVE_STATUSES: TabStatus[] = ['connected', 'listening']

export function isLive(tab: Pick<TabState, 'status'>): boolean {
  return LIVE_STATUSES.includes(tab.status)
}

export type GlobalStatus = { level: 'error' | 'active' | 'idle'; count: number }

export function deriveGlobalStatus(tabs: TabState[]): GlobalStatus {
  const errorCount = tabs.filter((t) => t.status === 'error').length
  if (errorCount > 0) return { level: 'error', count: errorCount }
  const activeCount = tabs.filter((t) => isLive(t)).length
  if (activeCount > 0) return { level: 'active', count: activeCount }
  return { level: 'idle', count: 0 }
}

export function statusLabelFor(tab: TabState, clientCount: number): string {
  if (tab.type === 'tcp-server' && tab.status === 'listening') return `监听中 · ${clientCount} 客户端`
  if (tab.type === 'udp' && tab.status === 'connected') {
    const localPort = 'localPort' in tab.config ? (tab.config as { localPort: number }).localPort : 0
    return `已绑定 · ${localPort}`
  }
  return STATUS_META[tab.status].label
}

/** 连接端点摘要，用于标题栏胶囊提示与连接浮层元信息 */
export function connEndpoint(tab: TabState): string {
  if (tab.type === 'tcp-server') return `监听 ${(tab.config as TcpServerConfig).port}`
  if (tab.type === 'udp') {
    const c = tab.config as UdpConfig
    return `本地 ${c.localPort} → ${c.targetHost}:${c.targetPort}`
  }
  const c = tab.config as TcpClientConfig
  return `${c.host}:${c.port}`
}

export function filterConnections(tabs: TabState[], query: string): TabState[] {
  const q = query.trim().toLowerCase()
  if (!q) return tabs
  return tabs.filter((t) =>
    [t.title, TYPE_META[t.type].label, STATUS_META[t.status].label, connEndpoint(t)]
      .join(' ')
      .toLowerCase()
      .includes(q)
  )
}
