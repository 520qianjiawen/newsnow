import { load } from "cheerio"
import type { NewsItem } from "@shared/types"

const FEED_URL = "https://www.freebuf.com/feed"

function extractIdFromUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const segments = parsed.pathname.split("/").filter(Boolean)
    const lastPart = segments[segments.length - 1] ?? ""
    const match = /^(\d+)(?:\.html)?$/i.exec(lastPart)
    if (match) return match[1]
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return url
  }
}

function stripHtml(value?: string): string | undefined {
  if (!value) return undefined
  const text = load(value).text().replace(/\s+/g, " ").trim()
  return text || undefined
}

// Homepage returns 405 behind WAF; use the official RSS feed instead.
export default defineSource(async () => {
  const data = await rss2json(FEED_URL, { timeout: 7000, retry: 1 })
  const rawItems = data?.items ?? []
  const items: NewsItem[] = rawItems.flatMap((item) => {
    const title = String(item.title ?? "").trim()
    const url = String(item.link ?? "").trim()
    if (!title || !url) return []
    const hover = stripHtml(typeof item.description === "string" ? item.description : undefined)
    const rawCat = Array.isArray(item.category) ? item.category[0] : item.category
    const catText = typeof rawCat === "string"
      ? rawCat
      : rawCat && typeof rawCat === "object" && "$text" in rawCat
        ? String((rawCat as { $text?: unknown }).$text ?? "")
        : ""
    const info = catText.trim() || undefined
    return [{
      id: extractIdFromUrl(url),
      title,
      url,
      pubDate: item.created,
      extra: {
        hover,
        info,
      },
    }]
  })

  if (!items.length) throw new Error("Cannot fetch freebuf rss")
  return items
})
