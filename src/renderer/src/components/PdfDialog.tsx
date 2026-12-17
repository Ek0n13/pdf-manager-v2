import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from './ui/dialog'
import { MouseEventHandler, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import YouTubeDialog from './YouTubeDialog'

function PdfDialog({
  filePath,
  fileName,
  dialogContainer,
  pdfBtnOnClick,
  onOpenChange,
  ...props
}: {
  filePath: string
  fileName: string
  dialogContainer?: React.RefObject<HTMLDivElement | null>
  pdfBtnOnClick?: MouseEventHandler<HTMLButtonElement>
} & React.ComponentProps<typeof Dialog>): React.JSX.Element {
  const pdfUrl = useMemo(() => `app-pdf://local?path=${encodeURIComponent(filePath)}`, [filePath])
  const isOpenRef = useRef(false)
  const [content, setContent] = useState<HTMLDivElement | null>(null)

  const handleOpenChange = useCallback(
    (open: boolean) => {
      isOpenRef.current = open
      window.api.setPdfOpen(open)
      onOpenChange?.(open)
    },
    [onOpenChange]
  )

  useEffect(
    () => () => {
      if (isOpenRef.current) window.api.setPdfOpen(false)
    },
    []
  )

  const handleShowFile = useCallback((fullPath: string) => {
    window.api.showFile(fullPath)
  }, [])

  const handleYtSearchFilename = useCallback(async (fullPath: string) => {
    await window.api.ytSearchFilename(fullPath)
  }, [])

  return (
    <Dialog {...props} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="cursor-pointer text-shadow-xs hover:text-blue-500"
          onClick={pdfBtnOnClick}
        >
          <i className="fa-solid fa-file-pdf" />
        </button>
      </DialogTrigger>

      <DialogContent
        ref={setContent}
        className="h-[99%] min-w-[99%] p-0 gap-0 flex flex-col overflow-hidden bg-gray-200 **:data-[slot=dialog-close]:cursor-pointer"
        showCloseButton={false}
        container={dialogContainer?.current}
        onInteractOutside={(e) => {
          const target = e.target as HTMLElement
          if (target.closest('[data-titlebar="true"]')) e.preventDefault()
        }}
      >
        <DialogHeader className="border-b-2">
          <div className="flex justify-between">
            <div className="flex min-w-0 items-center gap-4 divide-x-2 divide-black">
              <button
                type="button"
                className="min-w-0 p-3 cursor-pointer pr-4"
                title={fileName}
                onClick={() => handleShowFile(filePath)}
              >
                <DialogTitle className="truncate text-blue-600">{fileName}</DialogTitle>
              </button>
              <button
                type="button"
                className="shrink-0 cursor-pointer self-stretch pr-4 text-2xl text-red-600 hover:text-blue-600"
                title="Search YouTube in browser"
                aria-label="Search YouTube in browser"
                onClick={() => handleYtSearchFilename(fileName)}
              >
                <i className="fa-brands fa-youtube fa-lg" />
              </button>
              <YouTubeDialog key={fileName} fileName={fileName} container={content} />
            </div>
            <div className="flex items-center">
              <DialogClose className="py-2 px-4 hover:bg-red-400">
                <i className="fa-solid fa-xmark" />
              </DialogClose>
            </div>
          </div>
        </DialogHeader>
        <DialogDescription></DialogDescription>
        <div className="flex-1 h-full w-full rounded-b-md">
          <embed
            src={`${pdfUrl}#toolbar=0&view=FitH`}
            type="application/pdf"
            className="h-full w-full"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default PdfDialog
