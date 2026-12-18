import { win32 } from 'node:path'
import { z } from 'zod'
import { tryCatch } from '../shared/tryCatch'
import type { YouTubeSearchResult } from '../shared/types'
import { runtimeEnvPath } from './env'

export const videoId = z.string().regex(/^[\w-]{11}$/)
const searchResponse = z.object({
  items: z.array(z.object({ id: z.object({ videoId }) }))
})
const videoResponse = z.object({
  items: z.array(
    z.object({
      id: videoId,
      snippet: z.object({ title: z.string(), channelTitle: z.string() }),
      contentDetails: z.object({ duration: z.string() }),
      status: z.object({ embeddable: z.boolean() })
    })
  )
})

class YouTubeError extends Error {}

async function request(
  endpoint: 'search' | 'videos',
  params: Record<string, string>,
  apiKey: string
): Promise<unknown> {
  const url = new URL(`https://youtube.googleapis.com/youtube/v3/${endpoint}`)
  url.search = new URLSearchParams(params).toString()
  const response = await fetch(url, {
    headers: { 'X-Goog-Api-Key': apiKey },
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  })
  const body = await response.json()
  if (response.ok) return body

  // Never send Google's raw errors or request details across IPC.
  const reason = body?.error?.errors?.[0]?.reason
  if (
    response.status === 429 ||
    ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded'].includes(reason)
  ) {
    throw new YouTubeError('YouTube’s request limit was reached. Try again later.')
  }
  if ([400, 401, 403].includes(response.status)) {
    throw new YouTubeError(
      'Check YOUTUBE_API_KEY and make sure YouTube Data API v3 is enabled for this key.'
    )
  }
  throw new YouTubeError('YouTube is unavailable. Try again later.')
}

function formatDuration(duration: string): string {
  const parts = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration)
  if (!parts) return ''
  const [, hours, minutes = '0', seconds = '0'] = parts
  return [hours, hours ? minutes.padStart(2, '0') : minutes, seconds.padStart(2, '0')]
    .filter(Boolean)
    .join(':')
}

export async function searchYouTubeVideos(fileName: unknown): Promise<YouTubeSearchResult> {
  const name = typeof fileName === 'string' ? win32.basename(fileName) : ''
  const title = name.replace(/\.pdf$/i, '').trim()
  if (!/\.pdf$/i.test(name) || !title || name.length > 255) {
    return { error: 'Choose a PDF with a searchable filename.' }
  }
  const query = `${title} hq`
  const apiKey = process.env.YOUTUBE_API_KEY?.trim()
  if (!apiKey) {
    return { query, error: `Add YOUTUBE_API_KEY to ${runtimeEnvPath()} and restart PDF Manager.` }
  }

  const [videos, error] = await tryCatch(async () => {
    const search = await request(
      'search',
      {
        q: query,
        type: 'video',
        part: 'snippet',
        maxResults: '10',
        videoEmbeddable: 'true',
        videoSyndicated: 'true',
        regionCode: 'GR',
        fields: 'items(id/videoId)'
      },
      apiKey
    )
    const ids = searchResponse.parse(search).items.map(({ id }) => id.videoId)
    if (!ids.length) return []

    // Fetch durations and plain-text titles in one batch, retaining search rank.
    const details = await request(
      'videos',
      {
        id: ids.join(','),
        part: 'snippet,contentDetails,status',
        fields: 'items(id,snippet(title,channelTitle),contentDetails/duration,status/embeddable)'
      },
      apiKey
    )
    const { items } = videoResponse.parse(details)
    return items
      .filter((item) => item.status.embeddable && ids.includes(item.id))
      .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      .map(({ id, snippet, contentDetails }) => ({
        id,
        title: snippet.title,
        channel: snippet.channelTitle,
        duration: formatDuration(contentDetails.duration)
      }))
  })

  if (videos === null) {
    return {
      query,
      error:
        error instanceof YouTubeError
          ? error.message
          : 'Could not load YouTube results. Check your connection and try again.'
    }
  }
  return { query, videos }
}
