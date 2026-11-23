import type { TabType, TabStatus, TabConfig, ClientInfo, PersistedTab, QuickCommandTree } from './types'

// ---- Channel 名称常量 ----
export const IPC_CHANNELS = {
  // Renderer -> Main (invoke)
  CONN_CONNECT: 'conn:connect',
  CONN_DISCONNECT: 'conn:disconnect',
  CONN_SEND: 'conn:send',
  CONN_SERVER_SET_TARGET: 'conn:server-set-target',

  // Main -> Renderer (send)
  CONN_STATUS: 'conn:status',
  CONN_DATA: 'conn:data',
  CONN_ERROR: 'conn:error',
  CONN_CLIENT_JOINED: 'conn:client-joined',
  CONN_CLIENT_LEFT: 'conn:client-left',

  // Renderer -> Main (invoke — requires return value)
  STORE_LOAD_TABS: 'store:load-tabs',

  // Renderer -> Main (send — one-way notification)
  STORE_SAVE_TABS: 'store:save-tabs',

  // Renderer -> Main (invoke — encoding)
  ENCODE_TEXT: 'encode:text',

  // Renderer -> Main (invoke — command tree persistence)
  COMMANDS_LOAD: 'commands:load',

  // Renderer -> Main (send — command tree persistence)
  COMMANDS_SAVE: 'commands:save',

  // Renderer -> Main (send — window controls, frameless window fallback)
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'window:toggle-maximize',
  WINDOW_CLOSE: 'window:close'
} as const

// ---- Renderer -> Main Payloads ----
export interface ConnectPayload {
  tabId: string
  type: TabType
  config: TabConfig
}

export interface DisconnectPayload {
  tabId: string
}

export interface SendPayload {
  tabId: string
  data: number[] // raw bytes as number array (ArrayBuffer 无法直接序列化)
  encoding: string // utf-8 | ascii | gbk
}

export interface ServerSetTargetPayload {
  tabId: string
  clientId: string | null // null = broadcast
}

// ---- Main -> Renderer Payloads ----
export interface StatusPayload {
  tabId: string
  status: TabStatus
}

export interface DataPayload {
  tabId: string
  direction: 'tx' | 'rx'
  remote: string
  data: number[] // raw bytes
  timestamp: number
  text: string // pre-decoded text
  encoding: string // encoding used (utf-8 | ascii | gbk)
}

export interface ErrorPayload {
  tabId: string
  message: string
}

export interface ClientJoinedPayload {
  tabId: string
  client: ClientInfo
}

export interface ClientLeftPayload {
  tabId: string
  clientId: string
}

// ---- Store Payloads ----
export interface SaveTabsPayload {
  tabs: PersistedTab[]
}

// ---- Encoding Payloads ----
export interface EncodeTextPayload {
  text: string
  encoding: string
}

// ---- Command tree persistence ----
export interface SaveCommandTreePayload {
  tree: QuickCommandTree
}
