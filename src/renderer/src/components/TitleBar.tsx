import { CSSProperties, useCallback, useEffect, useState } from 'react'
import { Toaster, toast } from 'sonner'
import icon from '@renderer/assets/icon.png'
import type { UpdateStatus } from '../../../shared/types'

function TitleBar(): React.JSX.Element {
  const [isWindowMaximized, setIsWindowMaximized] = useState<boolean>(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>('idle')

  useEffect(() => {
    let active = true
    let lastStatus: UpdateStatus | undefined

    function handleStatus(status: UpdateStatus): void {
      if (status === lastStatus) return
      lastStatus = status
      setUpdateStatus(status)
      if (!(status === 'ready')) {
        toast('Update ready to install', {
          id: 'update-ready',
          icon: <i className="fa-solid fa-rotate text-emerald-700 text-base" aria-hidden="true" />,
          className: 'bg-zinc-300! text-black! border-black! rounded-md! shadow-md!'
        })
      }
    }

    const unsubscribe = window.api.onUpdateStatusChanged(handleStatus)
    window.api
      .getUpdateStatus()
      .then((status) => {
        if (active && lastStatus === undefined) handleStatus(status)
      })
      .catch(console.error)

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    let useInitialState = true
    const unsubscribe = window.api.onMaximizedChanged((maximized) => {
      useInitialState = false
      setIsWindowMaximized(maximized)
    })

    window.api
      .isMaximized()
      .then((maximized) => {
        if (useInitialState) setIsWindowMaximized(maximized)
      })
      .catch(console.error)

    return () => {
      useInitialState = false
      unsubscribe()
    }
  }, [])

  const handleWindowMinimize = useCallback(() => {
    window.api.windowMinimize()
  }, [])
  const handleWindowMaximize = useCallback(() => {
    window.api.windowMaximize()
  }, [])
  const handleWindowClose = useCallback(() => {
    window.api.windowClose()
  }, [])

  return (
    <div
      data-titlebar="true"
      className="relative h-8 shrink-0 flex justify-between bg-neutral-800 text-white z-9999"
      style={{ WebkitAppRegion: 'drag' } as CSSProperties}
    >
      <div
        className="px-2 py-2 flex gap-x-2 items-center"
        // style={{ '-webkit-app-region': 'drag' } as CSSProperties}
      >
        <img src={icon} className="w-5 h-5" />
        <span>PDF Manager v2</span>
      </div>
      <div
        className="h-full flex pointer-events-auto"
        style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}
      >
        {updateStatus === 'downloading' && (
          <div
            className="flex w-10 items-center justify-center"
            role="status"
            title="Downloading update"
          >
            <i className="fa-solid fa-spinner motion-safe:animate-spin" aria-hidden="true" />
            <span className="sr-only">Downloading update</span>
          </div>
        )}
        {updateStatus === 'ready' && (
          <button
            type="button"
            className="w-10 cursor-pointer text-emerald-300 hover:bg-neutral-600"
            aria-label="Restart to update"
            title="Restart to update"
            onClick={() => window.api.confirmUpdateRestart().catch(console.error)}
          >
            <i className="fa-solid fa-rotate" aria-hidden="true" />
          </button>
        )}
        <button className="px-3 hover:bg-neutral-400" onClick={handleWindowMinimize}>
          <i className="fa-solid fa-window-minimize" />
        </button>
        <button className="px-3 hover:bg-neutral-400" onClick={handleWindowMaximize}>
          {isWindowMaximized ? (
            <i className="fa-solid fa-compress" />
          ) : (
            <i className="fa-solid fa-expand" />
          )}
        </button>
        <button className="px-3 hover:bg-red-400" onClick={handleWindowClose}>
          <i className="fa-solid fa-xmark" />
        </button>
      </div>
      <div className="absolute inset-x-0 top-full">
        <Toaster
          position="top-right"
          offset={8}
          mobileOffset={8}
          style={{ top: 'calc(2rem + 8px)', WebkitAppRegion: 'no-drag' } as CSSProperties}
        />
      </div>
    </div>
  )
}

export default TitleBar
