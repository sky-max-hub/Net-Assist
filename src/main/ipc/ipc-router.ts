import { BrowserWindow, ipcMain } from 'electron'
import { IPC_CHANNELS } from '../../shared/ipc-channels'
import type {
  ConnectPayload,
  DisconnectPayload,
  SendPayload,
  ServerSetTargetPayload,
  SaveTabsPayload,
  EncodeTextPayload,
  SaveCommandTreePayload
} from '../../shared/ipc-channels'
import { ConnectionManager } from '../connections/connection-manager'
import { getTabs, saveTabs, getCommandTree, saveCommandTree } from '../store/tab-store'
import { encodeText } from '../encoding/gbk-codec'

export function registerIpcHandlers(connectionManager: ConnectionManager): void {
  ipcMain.handle(
    IPC_CHANNELS.CONN_CONNECT,
    async (_event, payload: ConnectPayload) => {
      await connectionManager.connect(payload.tabId, payload.type, payload.config)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.CONN_DISCONNECT,
    async (_event, payload: DisconnectPayload) => {
      connectionManager.disconnect(payload.tabId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.CONN_SEND,
    async (_event, payload: SendPayload) => {
      connectionManager.send(payload.tabId, payload.data, payload.encoding)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.CONN_SERVER_SET_TARGET,
    async (_event, payload: ServerSetTargetPayload) => {
      connectionManager.setTarget(payload.tabId, payload.clientId)
    }
  )

  // Store
  ipcMain.handle(IPC_CHANNELS.STORE_LOAD_TABS, () => {
    return getTabs()
  })

  ipcMain.on(IPC_CHANNELS.STORE_SAVE_TABS, (_event, payload: SaveTabsPayload) => {
    saveTabs(payload.tabs)
  })

  // Encoding
  ipcMain.handle(
    IPC_CHANNELS.ENCODE_TEXT,
    async (_event, payload: EncodeTextPayload) => {
      return Array.from(encodeText(payload.text, payload.encoding))
    }
  )

  // Command tree persistence
  ipcMain.handle(IPC_CHANNELS.COMMANDS_LOAD, () => {
    return getCommandTree()
  })

  ipcMain.on(IPC_CHANNELS.COMMANDS_SAVE, (_event, payload: SaveCommandTreePayload) => {
    saveCommandTree(payload.tree)
  })

  // Frameless window controls (fallback when the native overlay is unavailable)
  ipcMain.on(IPC_CHANNELS.WINDOW_MINIMIZE, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })
  ipcMain.on(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on(IPC_CHANNELS.WINDOW_CLOSE, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })
}

export function unregisterIpcHandlers(): void {
  ipcMain.removeHandler(IPC_CHANNELS.CONN_CONNECT)
  ipcMain.removeHandler(IPC_CHANNELS.CONN_DISCONNECT)
  ipcMain.removeHandler(IPC_CHANNELS.CONN_SEND)
  ipcMain.removeHandler(IPC_CHANNELS.CONN_SERVER_SET_TARGET)
  ipcMain.removeHandler(IPC_CHANNELS.STORE_LOAD_TABS)
  ipcMain.removeAllListeners(IPC_CHANNELS.STORE_SAVE_TABS)
  ipcMain.removeHandler(IPC_CHANNELS.ENCODE_TEXT)
  ipcMain.removeHandler(IPC_CHANNELS.COMMANDS_LOAD)
  ipcMain.removeAllListeners(IPC_CHANNELS.COMMANDS_SAVE)
  ipcMain.removeAllListeners(IPC_CHANNELS.WINDOW_MINIMIZE)
  ipcMain.removeAllListeners(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE)
  ipcMain.removeAllListeners(IPC_CHANNELS.WINDOW_CLOSE)
}
