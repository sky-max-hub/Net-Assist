export type TabType = 'tcp-client' | 'tcp-server' | 'udp'

export type TabStatus = 'idle' | 'connecting' | 'connected' | 'listening' | 'error'

export type MessageDirection = 'tx' | 'rx'

export type EncodingMode = 'ascii' | 'utf-8' | 'gbk'

export type DisplayMode = 'text' | 'hex'

export type LineEnding = '\r\n' | '\n' | '\r'

export interface Message {
  id: string
  timestamp: number
  direction: MessageDirection
  remote: string // "192.168.1.1:502"
  byteLength: number
  raw: ArrayBuffer
  text: string // pre-decoded text
}

export interface TcpClientConfig {
  host: string
  port: number
}

export interface TcpServerConfig {
  port: number
}

export interface UdpConfig {
  localPort: number
  targetHost: string
  targetPort: number
}

export type TabConfig = TcpClientConfig | TcpServerConfig | UdpConfig

export interface TabState {
  id: string
  title: string
  type: TabType
  status: TabStatus
  config: TabConfig
  messages: Message[]
  sendOptions: SendOptions
  /** 本连接在快捷栏中隐藏的指令 id；空数组 = 全部显示 */
  hiddenCommandIds: string[]
}

export interface SendOptions {
  encoding: EncodingMode
  displayMode: DisplayMode
  lfToCr: boolean
  splitView: boolean
}

/** @deprecated 旧扁平快捷指令，仅用于迁移；新数据见 QuickCommandTree */
export interface QuickSendItem {
  id: string
  name: string
  content: string
  groupId?: string
}

/** @deprecated 旧扁平分组，仅用于迁移 */
export interface QuickSendGroup {
  id: string
  name: string
}

export interface QuickCommand {
  id: string
  name: string
  content: string
}

export interface QuickCommandFolder {
  id: string
  name: string
  open: boolean
  commands: QuickCommand[]
  folders: QuickCommandFolder[]
}

export interface QuickCommandTree {
  version: 2
  /** 根层（未分组）命令 */
  commands: QuickCommand[]
  folders: QuickCommandFolder[]
}

export interface ClientInfo {
  id: string
  remoteAddress: string
  remotePort: number
}

export interface PersistedTab {
  id: string
  title: string
  type: TabType
  config: TabConfig
  sendOptions: SendOptions
  hiddenCommandIds?: string[]
}
