import type { NewsItem } from "@shared/types"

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
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
  return text || undefined
}

function resolvePublishTime(item: ChwangNewsItem) {
  if (item.publishTime && Number.isFinite(item.publishTime)) return item.publishTime
  if (item.time) {
    const parsed = Date.parse(item.time.replace(/-/g, "/"))
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

export default defineSource(async () => {
  const res = await myFetch<ChwangResponse>("https://fetch.chwang.com/news?day=3")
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
