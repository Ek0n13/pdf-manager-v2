// import Versions from './components/Versions'
// import electronLogo from './assets/electron.svg'
import { startTransition, useCallback, useRef, useState } from 'react'
import { Button } from './components/ui/button'
import ScrollAreaCustom from './components/ScrollAreaCustom'
import RightPanel from './components/RightPanel'
import type { PathFullPath } from '@shared/types'
import TitleBar from './components/TitleBar'

// In pnpm dev, set this to e.g. 1500 to simulate PDFs in every subfolder. 0 uses real files.
const MOCK_PDF_COUNT = 1500

async function getPdfList(directory: string): Promise<PathFullPath[] | null> {
  if (import.meta.env.DEV && MOCK_PDF_COUNT > 0) {
    return Array.from({ length: MOCK_PDF_COUNT }, (_, index) => {
      const path = `Test PDF ${String(index + 1).padStart(5, '0')}.pdf`
      return { path, fullPath: `mock://${directory}/${path}` }
    })
  }
  return window.api.getPdfList(directory)
}

function App(): React.JSX.Element {
  const [currentParentDirectory, setCurrentParentDirectory] = useState<string>('')
  const [currentSubDirectories, setCurrentSubDirectories] = useState<PathFullPath[]>([])
  const [currentPdfDirectory, setCurrentPdfDirectory] = useState<string>('')
  const [currentPdfList, setCurrentPdfList] = useState<PathFullPath[]>([])
  const [loadingPdfDirectory, setLoadingPdfDirectory] = useState<string | null>(null)
  const pdfRequestId = useRef(0)
  const isMock =
    import.meta.env.DEV && (currentPdfList[0]?.fullPath.startsWith('mock://') ?? MOCK_PDF_COUNT > 0)

  const nonTitleBarArea = useRef<HTMLDivElement>(null)

  const handleChooseDirectory = useCallback(async () => {
    const lastDirectory = localStorage.getItem('lastChosenDirectory') ?? undefined
    const dir = await window.api.chooseDirectory(lastDirectory)
    if (dir) {
      localStorage.setItem('lastChosenDirectory', dir)
      setCurrentParentDirectory(dir)
    }
  }, [])

  const handleGetSubDirectories = useCallback(async () => {
    if (!currentParentDirectory) return
    const dirs = await window.api.getSubDirectories(currentParentDirectory)
    if (!dirs) return
    // setCurrentSubDirectories(dirs)
    setCurrentSubDirectories(Array(1).fill(dirs).flat())
  }, [currentParentDirectory])

  const handleGetPdfList = useCallback(async (directory: string) => {
    const requestId = ++pdfRequestId.current
    setLoadingPdfDirectory(directory)
    const list = await getPdfList(directory).catch((error) => {
      console.error('Failed to load PDFs', error)
      return null
    })
    if (requestId !== pdfRequestId.current) return

    // Keep the spinner visible until React finishes rendering the new rows.
    startTransition(() => {
      if (list) {
        setCurrentPdfList(list)
        setCurrentPdfDirectory(directory)
      }
      setLoadingPdfDirectory(null)
    })
  }, [])

  const reloadPdfList = useCallback(async () => {
    const list = await getPdfList(currentPdfDirectory)
    if (!list) return
    setCurrentPdfList(list)
  }, [currentPdfDirectory])

  const stdContainerClasses = 'h-full p-2 flex flex-col bg-zinc-300 shadow-md ring-1 min-w-0'
  const stdBtnClasses = 'cursor-pointer flex-1 not-lg:py-6 bg-black text-white whitespace-normal'
  return (
    <div className="h-screen flex flex-col bg-zinc-100">
      <TitleBar />
      <div
        ref={nonTitleBarArea}
        className="relative flex-1 min-h-0 w-full p-2 flex items-center justify-center"
      >
        {/* two outer containers to center the gray areas*/}
        <div className="h-full w-full max-w-270 flex">
          {/* left parent */}
          <div className={`flex-1 rounded-s-md ${stdContainerClasses}`}>
            <div className="p-1 flex justify-center gap-1">
              <Button variant={'outline'} className={stdBtnClasses} onClick={handleChooseDirectory}>
                Choose Folder
              </Button>
              <Button
                variant={'outline'}
                className={stdBtnClasses}
                disabled={!currentParentDirectory}
                onClick={handleGetSubDirectories}
              >
                Get SubFolders
              </Button>
            </div>
            {currentParentDirectory && (
              <div className="min-h-0 w-full flex-1 flex flex-col">
                <pre className="m-1 p-2 border-2 rounded-md text-center text-lg font-bold line-clamp-1 bg-zinc-50">{`Current Folder: ${window.api.basename(
                  currentParentDirectory
                )}`}</pre>
                <ScrollAreaCustom className="h-full w-full p-2 flex-1 overflow-hidden">
                  {currentSubDirectories?.map((dir) => (
                    <div key={dir.fullPath} className="py-2 min-w-0 truncate">
                      <a
                        href="#"
                        className="text-blue-600 font-bold text-shadow-xs hover:text-blue-500"
                        onClick={() => handleGetPdfList(dir.fullPath)}
                      >
                        {dir.path}
                      </a>
                    </div>
                  ))}
                </ScrollAreaCustom>
              </div>
            )}
          </div>
          {/* right parent */}
          <div className={`flex-2 rounded-e-md ${stdContainerClasses}`}>
            {(loadingPdfDirectory || currentPdfList.length > 0) && (
              <RightPanel
                parentDir={currentPdfDirectory}
                loadingDirectory={loadingPdfDirectory}
                isMock={isMock}
                pdfList={currentPdfList}
                reloadPdfList={reloadPdfList}
                dialogContainer={nonTitleBarArea}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
