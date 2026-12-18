import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AudioLines, ExternalLink, ListVideo, LoaderCircle, Minus, X } from 'lucide-react'
import type { YouTubeSearchResult, YouTubeVideo } from '@shared/types'

// Rendered inside the PDF dialog instead of as a nested Radix dialog, so minimizing can hide the
// player without unmounting the iframe and without blocking the PDF behind it.
function YouTubeDialog({
  fileName,
  container
}: {
  fileName: string
  container: HTMLElement | null
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<YouTubeVideo | null>(null)
  const [result, setResult] = useState<YouTubeSearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const triggerLabel =
    !open && selected ? 'Show YouTube player' : 'Search YouTube and play in PDF Manager'
  const query = result?.query

  async function search(): Promise<void> {
    setLoading(true)
    setResult(await window.api.searchYouTubeVideos(fileName))
    setLoading(false)
  }

  function show(): void {
    setOpen(true)
    if (!result && !loading) void search()
  }

  function close(): void {
    setSelected(null)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    panelRef.current?.focus()

    // Capture on window so Escape closes the player before the PDF dialog handles it.
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setSelected(null)
      setOpen(false)
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      trigger?.focus()
    }
  }, [open])

  // The embed reports its state as JSON messages once it has heard "listening". It can miss that
  // while it starts up, so repeat it until the first answer.
  useEffect(() => {
    if (!selected) return

    const listening = setInterval(() => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: selected.id, channel: 'widget' }),
        'https://www.youtube.com'
      )
    }, 500)

    function onMessage(event: MessageEvent): void {
      if (event.source !== iframeRef.current?.contentWindow) return
      if (event.origin !== 'https://www.youtube.com' || typeof event.data !== 'string') return
      clearInterval(listening)
      const state = JSON.parse(event.data)?.info?.playerState
      // 1 is playing. 3 is buffering, which happens mid-play and mid-pause, so it changes nothing.
      if (typeof state === 'number' && state !== 3) setPlaying(state === 1)
    }

    window.addEventListener('message', onMessage)
    return () => {
      clearInterval(listening)
      window.removeEventListener('message', onMessage)
      setPlaying(false)
    }
  }, [selected])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="flex shrink-0 cursor-pointer items-center gap-1.5 self-stretch pr-4 text-2xl text-red-600 hover:text-blue-600"
        title={triggerLabel}
        aria-label={playing ? `${triggerLabel}, playing` : triggerLabel}
        onClick={show}
      >
        <i className="fa-brands fa-youtube fa-lg" />
        {playing && <AudioLines className="audio-playing" size={20} />}
      </button>
      {container &&
        (open || selected) &&
        createPortal(
          <div
            className={
              open
                ? 'animate-in fade-in-0 absolute inset-0 z-10 flex items-center justify-center bg-black/50'
                : 'hidden'
            }
            // Clicking outside hides the player like minimize, so a playing video keeps playing.
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false)
            }}
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="YouTube player"
              tabIndex={-1}
              className={`animate-in zoom-in-95 flex max-h-[95%] flex-col overflow-hidden rounded-lg border bg-gray-200 shadow-lg outline-none ${
                selected ? 'w-[min(94%,150vh,64rem)]' : 'h-[min(84%,40rem)] w-[min(94%,29rem)]'
              }`}
            >
              <div className="flex h-10 shrink-0 items-center gap-3 pl-3">
                {selected && (
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="flex cursor-pointer items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
                  >
                    <ListVideo size={18} />
                    Results
                  </button>
                )}
                <h2 className="flex min-w-0 flex-1 text-sm font-semibold">
                  {selected ? (
                    <button
                      type="button"
                      title="Open in browser"
                      className="flex min-w-0 cursor-pointer items-center gap-2 hover:text-blue-600"
                      onClick={() => window.api.ytOpenVideo(selected.id)}
                    >
                      <span className="truncate">{selected.title}</span>
                      <ExternalLink className="shrink-0" size={14} />
                    </button>
                  ) : (
                    'YouTube results'
                  )}
                </h2>
                <div className="flex h-full">
                  {selected && (
                    <button
                      type="button"
                      title="Hide the player and keep playing"
                      aria-label="Minimize YouTube player"
                      className="flex h-full w-12 cursor-pointer items-center justify-center hover:bg-gray-300"
                      onClick={() => setOpen(false)}
                    >
                      <Minus size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Close YouTube player"
                    className="flex h-full w-12 cursor-pointer items-center justify-center hover:bg-red-400"
                    onClick={close}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              {selected ? (
                <iframe
                  ref={iframeRef}
                  title={selected.title}
                  className="aspect-video min-h-50 w-full bg-black"
                  src={`https://www.youtube.com/embed/${selected.id}?enablejsapi=1`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="flex min-h-0 flex-1 flex-col bg-white">
                  {query && (
                    <div className="shrink-0 border-b border-gray-200 px-4 py-3">
                      <button
                        type="button"
                        role="link"
                        title="Search YouTube in browser"
                        className="flex max-w-full cursor-pointer items-center gap-2 text-left text-sm font-medium text-blue-600 hover:underline"
                        onClick={() => window.api.ytOpenSearch(query)}
                      >
                        <span className="wrap-anywhere">{query}</span>
                        <ExternalLink className="shrink-0" size={14} />
                      </button>
                    </div>
                  )}
                  {loading || !result ? (
                    <div
                      role="status"
                      className="flex items-center justify-center gap-2 p-6 text-sm"
                    >
                      <LoaderCircle className="animate-spin" size={18} />
                      Searching YouTube…
                    </div>
                  ) : 'error' in result || result.videos.length === 0 ? (
                    <div className="flex flex-col items-center gap-4 p-6 text-center text-sm">
                      <p role="status" className="wrap-anywhere">
                        {'error' in result ? result.error : 'No embeddable videos found.'}
                      </p>
                      <button
                        type="button"
                        className="cursor-pointer rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
                        onClick={search}
                      >
                        Try again
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-200 overflow-y-auto">
                      {result.videos.map((video) => (
                        <button
                          key={video.id}
                          type="button"
                          className="flex w-full cursor-pointer items-center gap-3 p-3 text-left hover:bg-blue-50 focus-visible:-outline-offset-2"
                          onClick={() => setSelected(video)}
                        >
                          <span className="relative w-32 shrink-0">
                            <img
                              className="aspect-video w-full rounded bg-gray-200 object-cover"
                              alt=""
                              src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
                            />
                            {video.duration && (
                              <span className="absolute right-1 bottom-1 rounded bg-black/85 px-1 text-xs tabular-nums text-white">
                                {video.duration}
                              </span>
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="line-clamp-2 text-sm font-medium" title={video.title}>
                              {video.title}
                            </span>
                            <span className="mt-1 block truncate text-sm text-gray-600">
                              {video.channel}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>,
          container
        )}
    </>
  )
}

export default YouTubeDialog
