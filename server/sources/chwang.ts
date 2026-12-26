import { load } from "cheerio"
import type { NewsItem } from "@shared/types"
import { parseTimestamp } from "#/utils/feed"

interface ChwangNewsItem {
  title: string
  url?: string
  description?: string
  time?: string
  publishTime?: number
}

interface ChwangGroup {
  date?: string
  data?: ChwangNewsItem[]
}

interface ChwangResponse {
  data?: ChwangGroup[]
}

function cleanDescription(html?: string) {
  if (!html) return undefined
  const text = load(html).text().replace(/\s+/g, " ").trim()
  return text || undefined
}

function resolvePublishTime(item: ChwangNewsItem) {
  return parseTimestamp(item.publishTime, "+08:00") ?? parseTimestamp(item.time, "+08:00")
}

async function fetchChwang(day: number, retry: number) {
  return await myFetch<ChwangResponse>(`https://fetch.chwang.com/news?day=${day}`, {
    timeout: 6000,
    retry,
  })
}

export default defineSource(async () => {
  let res: ChwangResponse
  try {
    res = await fetchChwang(3, 0)
  } catch {
    // Fall back to a smaller payload when the 3-day query times out upstream.
    res = await fetchChwang(1, 1)
  }
  const groups = Array.isArray(res?.data) ? res.data : []
  const seen = new Set<string>()
  const items: NewsItem[] = []

  for (const group of groups) {
    for (const raw of group.data || []) {
      const title = raw.title?.trim()
      if (!title) continue
      const url = raw.url
        ? new URL(raw.url, "https://www.chwang.com").toString()
        : "https://www.chwang.com/"
      const id = raw.url || title
      if (seen.has(id)) continue
      seen.add(id)

      items.push({
        id,
        title,
        url,
        pubDate: resolvePublishTime(raw),
        extra: {
          hover: cleanDescription(raw.description),
        },
      })
    }
  }

  if (!items.length) throw new Error("Cannot fetch chwang news")
  return items
})
