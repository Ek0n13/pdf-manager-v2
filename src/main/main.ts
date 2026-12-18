import { dialog, shell } from 'electron'
import { opendir, readdir, rename } from 'fs/promises'
import { statSync, existsSync } from 'fs'
import { dirname, extname, format, join, parse } from 'path'
import { tryCatch } from '../shared/tryCatch'
import type { PathFullPath, User, UserLastPlayed } from '../shared/types'
import {
  addUserApi,
  deleteUserApi,
  getUserLastPlayedApi,
  getUsersApi,
  saveUserLastPlayedApi
} from './oracledb'
import { execFile } from 'child_process'
import { runFetchUsers } from './oracleapi-effect/getUsers'
import { videoId } from './youtube'

function errorDialog(msg: string): void {
  dialog.showMessageBoxSync({
    message: msg,

    type: 'error',
    title: 'Error!'
  })
}

export function showFile(fullPath: string): void {
  shell.showItemInFolder(fullPath)
}

// returns true if "yes"
export function promptDialog(msg: string): boolean {
  const dialogResult = dialog.showMessageBoxSync({
    message: msg,

    type: 'question',
    buttons: ['Yes', 'No'],
    defaultId: 0,
    cancelId: 1,
    title: 'Confirm'
  })

  return dialogResult === 0
}

export async function chooseDirectory(lastDirectory?: unknown): Promise<string | null> {
  const [directory, error] = await tryCatch(async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      // Electron 43+ opens in Downloads unless told where to start.
      defaultPath:
        typeof lastDirectory === 'string' && existsSync(lastDirectory) ? lastDirectory : undefined,
      properties: ['openDirectory']
    })
    if (canceled) return null
    if (filePaths.length === 0) throw new Error('No folder found or chosen.')
    if (filePaths.length > 1) throw new Error('Choose only 1 folder.')
    return filePaths[0]
  })
  if (error !== null) errorDialog(String(error))
  return directory
}

export async function getSubDirectories(parentDirectory: string): Promise<PathFullPath[] | null> {
  const [directories, error] = await tryCatch(async () => {
    const [entries] = await tryCatch(() => readdir(parentDirectory, { withFileTypes: true }))
    if (!entries) {
      await dialog.showMessageBox({
        type: 'warning',
        title: 'Unable to list subfolders',
        message: 'The selected folder could not be read. It may be protected or unavailable.'
      })
      return []
    }

    const result: PathFullPath[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue

      const fullPath = join(parentDirectory, entry.name)
      const [, openError] = await tryCatch(async () => {
        const directory = await opendir(fullPath)
        await directory.close()
      })
      if (openError === null) result.push({ path: entry.name, fullPath })
    }
    return result
  })
  if (error !== null) errorDialog(String(error))
  return directories
}

export async function getPdfList(directory: string): Promise<PathFullPath[] | null> {
  const [files, error] = await tryCatch(async () => {
    const entries = await readdir(directory)
    const pdfs = entries.filter((name) => name.endsWith('.pdf'))
    if (pdfs.length === 0) throw new Error('No files found.')
    return pdfs.map((name) => ({ path: name, fullPath: join(directory, name) }))
  })
  if (error !== null) errorDialog(String(error))
  return files
}

export async function openLocalPath(filePath: string): Promise<void> {
  const [, error] = await tryCatch(() => shell.openPath(filePath))
  if (error !== null) errorDialog(String(error))
}

// export async function getPdfBytes(filePath: string): Promise<Uint8Array> {
//   const buffer = await readFile(filePath)
//   return new Uint8Array(buffer)
// }

// Opens the URL in Edge, or offers the default browser when Edge is missing.
async function openInBrowser(url: string): Promise<void> {
  const msedgePath = join(
    'C:',
    'Program Files (x86)',
    'Microsoft',
    'Edge',
    'Application',
    'msedge.exe'
  )

  if (!existsSync(msedgePath)) {
    const result = dialog.showMessageBoxSync({
      message: 'Microsoft Edge not found.\nOpen in default browser?',

      type: 'question',
      buttons: ['Yes', 'No'],
      defaultId: 0,
      cancelId: 1,
      title: 'Confirm Action'
    })

    if (result === 0) await shell.openExternal(url)

    return
  }

  execFile(msedgePath, [url])
}

export async function ytSearchFilename(fileName: string): Promise<void> {
  const [, error] = await tryCatch(async () => {
    const fileNameNoExt = parse(fileName).name.trim()
    const searchString = fileNameNoExt
      .replace(/&/g, '%26')
      .replace(/'/g, '')
      .replace(/"/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/ /g, '+') // specifically for searching in url params
    const url = `https://www.youtube.com/results?search_query=${searchString}+hq`

    await openInBrowser(url)
  })
  if (error !== null) errorDialog(String(error))
}

export async function ytOpenSearch(query: unknown): Promise<void> {
  if (typeof query !== 'string' || !query.trim()) return
  const params = new URLSearchParams({ search_query: query })
  const [, error] = await tryCatch(() => openInBrowser(`https://www.youtube.com/results?${params}`))
  if (error !== null) errorDialog(String(error))
}

export async function ytOpenVideo(id: unknown): Promise<void> {
  const [, error] = await tryCatch(async () => {
    const url = `https://www.youtube.com/watch?v=${videoId.parse(id)}`

    await openInBrowser(url)
  })
  if (error !== null) errorDialog(String(error))
}

export async function renameFile(oldFilePath: string, newFileName: string): Promise<void> {
  const [, error] = await tryCatch(async () => {
    const isFile = statSync(oldFilePath).isFile()
    if (!isFile) throw new Error('Path is not a file')

    const parentDir = dirname(oldFilePath)
    const extension = extname(oldFilePath)
    const newFileNameExt = format({ name: newFileName, ext: extension })
    await rename(oldFilePath, join(parentDir, newFileNameExt))
  })
  if (error !== null) errorDialog(String(error))
}

export async function deleteFile(pathFullPath: PathFullPath): Promise<boolean> {
  const [deleted, error] = await tryCatch(async () => {
    const { path, fullPath } = pathFullPath
    const isFile = statSync(fullPath).isFile()
    if (!isFile) throw new Error('Path is not a file')

    const result = promptDialog(`Delete file: ${path}?`)
    if (!result) return false

    await shell.trashItem(fullPath)
    return true
  })
  if (error !== null) errorDialog(String(error))
  return deleted ?? false
}

export async function dbGetUsers(): Promise<User[] | null> {
  const [users, error] = await tryCatch(getUsersApi)
  if (error !== null) errorDialog(String(error))
  return users
}

export async function dbFetchUsers() {
  const response = await runFetchUsers()

  if (!response.ok) {
    errorDialog(`${response.cause}`)
    return null
  }

  return response.value
}

export async function dbGetUserLastPlayed(userId: User['ID']): Promise<UserLastPlayed | null> {
  const [lastPlayed, error] = await tryCatch(() => getUserLastPlayedApi(userId))
  if (error !== null) errorDialog(String(error))
  return lastPlayed
}

export async function dbSaveUserLastPlayed(
  userId: UserLastPlayed['ID'],
  lastPlayed: UserLastPlayed['LAST_PLAYED']
): Promise<boolean> {
  const [saved, error] = await tryCatch(async () => {
    if (!promptDialog('Save last played?')) return false
    await saveUserLastPlayedApi(userId, lastPlayed)
    return true
  })
  if (error !== null) errorDialog(String(error))
  return saved ?? false
}

export async function dbAddUser(userName: User['NAME']): Promise<void> {
  const [, error] = await tryCatch(() => addUserApi(userName))
  if (error !== null) errorDialog(String(error))
}

export async function dbDeleteUser(userId: User['ID']): Promise<void> {
  const [, error] = await tryCatch(async () => {
    if (!promptDialog('Are you sure you want to delete this user?')) return
    await deleteUserApi(userId)
  })
  if (error !== null) errorDialog(String(error))
}
