import { useState } from 'react'
import { ExternalLink, ListVideo, LoaderCircle, MonitorPlay, X } from 'lucide-react'
import type { YouTubeSearchResult, YouTubeVideo } from '@shared/types'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from './ui/dialog'

function YouTubeDialog({
  fileName,
  container
}: {
  fileName: string
  container?: HTMLElement | null
}): React.JSX.Element {
  const [selected, setSelected] = useState<YouTubeVideo | null>(null)
  const [result, setResult] = useState<YouTubeSearchResult | null>(null)
  const [loading, setLoading] = useState(false)

  async function search(): Promise<void> {
    setLoading(true)
    setResult(await window.api.searchYouTubeVideos(fileName))
    setLoading(false)
  }

  function handleOpenChange(open: boolean): void {
    if (!open) return
    setSelected(null)
    if (!result && !loading) void search()
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-sm font-medium hover:bg-gray-300 hover:text-blue-600"
          title="Search YouTube and play in PDF Manager"
        >
          <MonitorPlay size={20} />
          Player
        </button>
      </DialogTrigger>
      <DialogContent
        container={container}
        showCloseButton={false}
        aria-describedby={undefined}
        className={`flex max-h-[95%] flex-col gap-0 overflow-hidden bg-gray-200 p-0 sm:max-w-none ${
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
          <DialogTitle className="flex-1 truncate text-sm">
            {selected ? selected.title : 'YouTube results'}
          </DialogTitle>
          <DialogClose
            aria-label="Close YouTube player"
            className="flex h-full w-12 cursor-pointer items-center justify-center hover:bg-red-400"
          >
            <X size={18} />
          </DialogClose>
        </div>
        {selected ? (
          <iframe
            title={selected.title}
            className="aspect-video min-h-50 w-full bg-black"
            src={`https://www.youtube.com/embed/${selected.id}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col bg-white">
            <div className="shrink-0 border-b border-gray-200 px-4 py-3 text-sm font-medium wrap-anywhere">
              {fileName.replace(/\.pdf$/i, '').trim()}
            </div>
            {loading || !result ? (
              <div role="status" className="flex items-center justify-center gap-2 p-6 text-sm">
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
                <button
                  type="button"
                  className="flex cursor-pointer items-center gap-1 text-blue-600 hover:underline"
                  onClick={() => window.api.ytSearchFilename(fileName)}
                >
                  Search in browser <ExternalLink size={14} />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-200 overflow-y-auto">
                {result.videos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-3 p-3 text-left hover:bg-blue-50 focus-visible:outline-offset-[-2px]"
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
      </DialogContent>
    </Dialog>
  )
}

export default YouTubeDialog
