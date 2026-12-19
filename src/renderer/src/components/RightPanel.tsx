import type { PathFullPath } from '@shared/types'
import { useCallback, useMemo, useRef, useState } from 'react'
import { cn } from '../lib/utils'
import ScrollAreaCustom from './ScrollAreaCustom'
import { Spinner } from './ui/spinner'
import PdfDialog from './PdfDialog'
import RenameFunc from './RenameFunc'
import UserListDialog from './UserListDialog'

function RightPanel({
  parentDir,
  loadingDirectory,
  isMock,
  pdfList,
  dialogContainer,
  reloadPdfList
}: {
  parentDir: string
  loadingDirectory: string | null
  isMock: boolean
  pdfList: PathFullPath[]
  dialogContainer?: React.RefObject<HTMLDivElement | null>
  reloadPdfList: () => Promise<void>
}): React.JSX.Element {
  const [currentUserId, setCurrentUserId] = useState<number>(-1)
  const [currentUserLastPlayed, setCurrentUserLastPlayed] = useState<string>('<none>')

  const [currentRow, setCurrentRow] = useState<HTMLDivElement | null>(null)

  const pdfRefs = useRef(new Map<string, HTMLDivElement>())
  const removeHighlightFired = useRef<boolean>(false)

  const handleSaveUserLastPlayed = useCallback(
    async (lastPlayed: string) => {
      if (isMock) {
        setCurrentUserLastPlayed(lastPlayed)
        return
      }
      const saved = await window.api.dbSaveUserLastPlayed(currentUserId, lastPlayed)
      if (saved) setCurrentUserLastPlayed(lastPlayed)
    },
    [currentUserId, isMock]
  )

  const handleDeleteFile = useCallback(
    async (pathFullPath: PathFullPath) => {
      const deleted = await window.api.deleteFile(pathFullPath)
      if (deleted) await reloadPdfList()
    },
    [reloadPdfList]
  )

  const handleScrollToElement = useCallback(() => {
    const element = pdfRefs.current.get(currentUserLastPlayed)
    if (!element) return
    element.classList.add('bg-red-400')
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [currentUserLastPlayed])

  const removeHighlight = useCallback(() => {
    if (removeHighlightFired.current) return

    const element = pdfRefs.current.get(currentUserLastPlayed)
    if (element) {
      removeHighlightFired.current = true
      setTimeout(() => {
        element?.classList.remove('bg-red-400')
        removeHighlightFired.current = false
      }, 5000)
    }
  }, [currentUserLastPlayed])

  const handlePdfBtnClicked = useCallback(
    (path: string) => {
      if (currentRow) currentRow?.classList.remove('font-bold')

      const clickedRow = pdfRefs.current.get(path)
      if (!clickedRow) return

      clickedRow?.classList.add('font-bold')
      clickedRow.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setCurrentRow(clickedRow)
    },
    [currentRow]
  )

  // Updating the header and spinner shouldn't rebuild the previous folder's rows.
  const pdfRows = useMemo(
    () =>
      // The last wrapper lets the final row scroll all the way to the top.
      pdfList.map((dir) => (
        <div key={dir.fullPath} className="last:min-h-[100cqh]">
          <div
            ref={(node) => {
              if (!node) pdfRefs.current.delete(dir.path)
              else pdfRefs.current.set(dir.path, node)
            }}
            className="py-2 pl-1 min-w-0 flex justify-between truncate transition-colors duration-300"
          >
            <RenameFunc dirs={dir} reloadPdfList={reloadPdfList} disabled={isMock} />
            <div className="text-blue-600 flex gap-2 text-xl">
              <PdfDialog
                open={isMock ? false : undefined}
                fileName={dir.path}
                filePath={dir.fullPath}
                dialogContainer={dialogContainer}
                pdfBtnOnClick={() => {
                  handlePdfBtnClicked(dir.path)
                }}
              />
              <button
                type="button"
                className="cursor-pointer text-shadow-xs hover:text-blue-500"
                onClick={() => handleSaveUserLastPlayed(dir.path)}
              >
                <i className="fa-solid fa-floppy-disk" />
              </button>
              <button
                type="button"
                disabled={isMock}
                className="cursor-pointer text-shadow-xs hover:text-blue-500 disabled:cursor-default disabled:opacity-50"
                onClick={() => handleDeleteFile(dir)}
              >
                <i className="fa-solid fa-trash-can" />
              </button>
            </div>
          </div>
        </div>
      )),
    [
      pdfList,
      reloadPdfList,
      isMock,
      dialogContainer,
      handlePdfBtnClicked,
      handleSaveUserLastPlayed,
      handleDeleteFile
    ]
  )

  return (
    <div className="min-h-0 w-full flex-1 flex flex-col">
      <div className="shrink-0 m-1 p-2 border-2 rounded-md text-center text-lg font-bold bg-zinc-50">
        <pre dir="rtl" className="truncate">
          <bdi dir="ltr">{loadingDirectory ?? parentDir}</bdi>
        </pre>
        <div className="divide-x-2 flex justify-center">
          <div className="px-2 overflow-hidden">
            <pre className="truncate">
              {`Latest: `}
              <a
                href={loadingDirectory ? undefined : '#'}
                className="text-blue-600 text-shadow-xs hover:text-blue-500"
                onClick={loadingDirectory ? undefined : handleScrollToElement}
              >
                {currentUserLastPlayed}
              </a>
            </pre>
          </div>
          <div className="px-2 items-center" inert={isMock}>
            <UserListDialog
              dialogContainer={dialogContainer}
              setCurrentUserId={setCurrentUserId}
              setCurrentUserLastPlayed={setCurrentUserLastPlayed}
            />
          </div>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <ScrollAreaCustom
          key={parentDir}
          removeHighlight={removeHighlight}
          className={cn(
            'h-full w-full p-2 overflow-hidden **:data-[slot=scroll-area-viewport]:@container-[size]',
            loadingDirectory && 'invisible'
          )}
        >
          {pdfRows}
        </ScrollAreaCustom>
        {loadingDirectory && (
          <Spinner className="absolute inset-0 m-auto size-8" aria-label="Loading PDFs" />
        )}
      </div>
    </div>
  )
}

export default RightPanel
