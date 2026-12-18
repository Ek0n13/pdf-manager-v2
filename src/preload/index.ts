import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { basename } from 'path'
import { tryCatch } from '../shared/tryCatch'
import type {
  PathFullPath,
  UpdateStatus,
  User,
  UserLastPlayed,
  YouTubeSearchResult
} from '../shared/types'
// import type { EffectUser } from '../main/oracleapi-effect/barrel'

// Custom APIs for renderer
export const api = {
  ctxMenuRenameInput: (): void => ipcRenderer.send('ctx-menu:rename-input'),
  windowMinimize: (): void => ipcRenderer.send('window:minimize'),
  windowMaximize: (): void => ipcRenderer.send('window:maximize'),
  windowClose: (): void => ipcRenderer.send('window:close'),
  isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:is-maximized'),

  getUpdateStatus: (): Promise<UpdateStatus> => ipcRenderer.invoke('update:get-status'),
  onUpdateStatusChanged: (callback: (status: UpdateStatus) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatus): void =>
      callback(status)
    ipcRenderer.on('update:status-changed', listener)
    return () => ipcRenderer.removeListener('update:status-changed', listener)
  },
  confirmUpdateRestart: (): Promise<void> => ipcRenderer.invoke('update:confirm-restart'),

  onMaximize: (callback: () => void) => ipcRenderer.on('window:on-maximize', callback),
  onUnmaximize: (callback: () => void) => ipcRenderer.on('window:on-unmaximize', callback),
  removeMaximizeListeners: () => {
    ipcRenderer.removeAllListeners('window:on-maximize')
    ipcRenderer.removeAllListeners('window:on-unmaximize')
  },

  // Last entry of a path, split on this OS's separator. A root like C:\ or / has none, so it is
  // returned whole.
  basename: (fullPath: string): string => basename(fullPath) || fullPath,
  showFile: (fullPath: string): void => ipcRenderer.send('show-file', fullPath),
  setPdfOpen: (open: boolean): void => ipcRenderer.send('pdf:set-open', open),

  chooseDirectory: async (lastDirectory?: string): Promise<string | null> =>
    ipcRenderer.invoke('choose-directory', lastDirectory),
  getSubDirectories: async (parentDirectory: string): Promise<PathFullPath[] | null> =>
    ipcRenderer.invoke('get-sub-directories', parentDirectory),
  getPdfList: async (directory: string): Promise<PathFullPath[] | null> =>
    ipcRenderer.invoke('get-pdf-list', directory),
  getPdfBytes: async (filePath: string): Promise<Uint8Array> =>
    ipcRenderer.invoke('get-pdf-bytes', filePath),
  ytSearchFilename: async (fileName: string): Promise<void> =>
    ipcRenderer.invoke('yt:search-filename', fileName),
  ytOpenSearch: async (query: string): Promise<void> => ipcRenderer.invoke('yt:open-search', query),
  ytOpenVideo: async (videoId: string): Promise<void> => {
    const [, error] = await tryCatch(() => ipcRenderer.invoke('yt:open-video', videoId))
    if (error !== null) console.error(error)
  },
  searchYouTubeVideos: async (fileName: string): Promise<YouTubeSearchResult> => {
    const [result] = await tryCatch<YouTubeSearchResult>(() =>
      ipcRenderer.invoke('yt:search-videos', fileName)
    )
    return result ?? { error: 'Could not start YouTube search. Please try again.' }
  },
  renameFile: async (oldFilePath: string, newFileName: string): Promise<void> => {
    const [, error] = await tryCatch(() =>
      ipcRenderer.invoke('file:rename', oldFilePath, newFileName)
    )
    if (error !== null) console.error(error)
  },
  deleteFile: async (pathFullPath: PathFullPath): Promise<boolean> => {
    const [deleted, error] = await tryCatch<boolean>(() =>
      ipcRenderer.invoke('file:delete', pathFullPath)
    )
    if (error !== null) console.error(error)
    return deleted ?? false
  },
  dbGetUsers: async (): Promise<User[] | null> => ipcRenderer.invoke('db:get-users'),
  // dbGetUsers: async (): Promise<EffectUser[] | null> => ipcRenderer.invoke('db:get-users'),
  dbGetUserLastPlayed: async (userId: User['ID']): Promise<UserLastPlayed | null> =>
    ipcRenderer.invoke('db:get-user-last-played', userId),
  dbSaveUserLastPlayed: async (
    userId: UserLastPlayed['ID'],
    lastPlayed: UserLastPlayed['LAST_PLAYED']
  ): Promise<boolean> => {
    const [saved, error] = await tryCatch<boolean>(() =>
      ipcRenderer.invoke('db:save-user-last-played', userId, lastPlayed)
    )
    if (error !== null) console.error(error)
    return saved ?? false
  },
  dbAddUser: async (userName: User['NAME']): Promise<boolean> =>
    ipcRenderer.invoke('db:add-user', userName),
  dbDeleteUser: async (userId: User['ID']): Promise<boolean> =>
    ipcRenderer.invoke('db:delete-user', userId)
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
