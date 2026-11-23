/// <reference types="vite/client" />

import type {
  ConnectPayload,
  DisconnectPayload,
  SendPayload,
  ServerSetTargetPayload,
  StatusPayload,
  DataPayload,
  ErrorPayload,
  ClientJoinedPayload,
  ClientLeftPayload
} from '../../shared/ipc-channels'
import type { PersistedTab, QuickCommandTree } from '../../shared/types'

type Unsubscribe = () => void

declare global {
interface Window {
  electronAPI: {
    platform: string
    connect: (payload: ConnectPayload) => Promise<void>
    disconnect: (payload: DisconnectPayload) => Promise<void>
    send: (payload: SendPayload) => Promise<void>
    serverSetTarget: (payload: ServerSetTargetPayload) => Promise<void>
    onStatus: (callback: (payload: StatusPayload) => void) => Unsubscribe
    onData: (callback: (payload: DataPayload) => void) => Unsubscribe
    onError: (callback: (payload: ErrorPayload) => void) => Unsubscribe
    onClientJoined: (callback: (payload: ClientJoinedPayload) => void) => Unsubscribe
    onClientLeft: (callback: (payload: ClientLeftPayload) => void) => Unsubscribe
    store: {
      loadTabs: () => Promise<PersistedTab[]>
      saveTabs: (tabs: PersistedTab[]) => void
    }
    encoding: {
      encodeText: (text: string, encoding: string) => Promise<number[]>
    }
    commands: {
      load: () => Promise<QuickCommandTree>
      save: (tree: QuickCommandTree) => void
    }
    window: {
      minimize: () => void
      toggleMaximize: () => void
      close: () => void
    }
  }
}
}

export {}
