import { app, dialog, ipcMain, type BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import log from 'electron-log'
import type { UpdateStatus } from '../shared/types'

export function initAutoUpdate(getWindow: () => BrowserWindow | null): void {
  let status: UpdateStatus = 'idle'
  let restartDialogOpen = false

  function setStatus(nextStatus: UpdateStatus): void {
    status = nextStatus
    getWindow()?.webContents.send('update:status-changed', status)
  }

  ipcMain.handle('update:get-status', (event): UpdateStatus => {
    const window = getWindow()
    return window && event.senderFrame === window.webContents.mainFrame ? status : 'idle'
  })

  ipcMain.handle('update:confirm-restart', async (event) => {
    const window = getWindow()
    if (!window || event.senderFrame !== window.webContents.mainFrame) return
    if (status !== 'ready' || restartDialogOpen) return

    restartDialogOpen = true
    try {
      const { response } = await dialog.showMessageBox(window, {
        type: 'info',
        buttons: ['Restart now', 'Later'],
        defaultId: 0,
        cancelId: 1,
        message: 'An update has been downloaded.',
        detail: 'Restart the application to apply the updates.'
      })

      if (response === 0 && !window.isDestroyed()) autoUpdater.quitAndInstall()
    } finally {
      restartDialogOpen = false
    }
  })

  if (!app.isPackaged) return

  autoUpdater.logger = log
  autoUpdater.autoDownload = true
  autoUpdater.on('update-available', () => setStatus('downloading'))
  autoUpdater.on('update-downloaded', () => setStatus('ready'))
  autoUpdater.on('error', (err) => log.error('autoUpdater error', err))

  void autoUpdater
    .checkForUpdates()
    .then((result) => result?.downloadPromise)
    .catch(() => {
      if (status === 'downloading') setStatus('idle')
    })
}
