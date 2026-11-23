import { app, BrowserWindow, Menu, shell, nativeImage } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { registerIpcHandlers } from './ipc/ipc-router'
import { ConnectionManager } from './connections/connection-manager'

let connectionManager: ConnectionManager

const isMac = process.platform === 'darwin'

function createWindow(): void {
  const iconPath = join(__dirname, '../../resources/icon.ico')
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'NetAssist',
    icon: nativeImage.createFromPath(iconPath),
    backgroundColor: '#ffffff',
    // 无边框：标题栏由渲染层自绘，窗口按钮交给系统叠加（Windows/Linux）或原生红黄绿（macOS）
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 14, y: 17 } }
      : { titleBarOverlay: { color: '#ffffff', symbolColor: '#1d1d1f', height: 46 } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // 开发者模式：自动打开 DevTools，并注册右键"检查元素"上下文菜单
  // （应用菜单已移除，默认的右键 Inspect 不可用，故手动补充）
  if (is.dev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
    mainWindow.webContents.on('context-menu', (_event, params) => {
      Menu.buildFromTemplate([
        { label: '检查元素', click: () => mainWindow.webContents.inspectElement(params.x, params.y) },
        { label: '重新加载', click: () => mainWindow.webContents.reload() }
      ]).popup({ window: mainWindow })
    })
  }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  connectionManager = new ConnectionManager(() => BrowserWindow.getAllWindows()[0] ?? null)
  registerIpcHandlers(connectionManager)
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  createWindow()

  app.on('before-quit', () => {
    // Tab 数据在 renderer 端每次 createTab/closeTab/setTabConfig/updateTabTitle 时已实时保存。
    // electron-store 写入为同步操作，正常退出时数据已在磁盘 — 此处为保底占位。
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  connectionManager?.destroyAll()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
