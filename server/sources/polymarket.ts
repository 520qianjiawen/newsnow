import * as cheerio from "cheerio"

interface PolymarketEvent {
  id: string
  title: string
  slug: string
  volume24hr?: string | number
}

const polymarketBaseUrl = "https://polymarket.com"
const TITLE_CACHE_TTL_MS = 6 * 60 * 60 * 1000
const FALLBACK_CACHE_TTL_MS = 5 * 60 * 1000
const TITLE_CACHE_MAX_SIZE = 200
const zhTitleCache = new Map<string, { title: string, expiresAt: number }>()
const inflightTitleRequests = new Map<string, Promise<string>>()

function setCachedTitle(slug: string, title: string, ttlMs: number, now: number) {
  if (zhTitleCache.has(slug)) {
    zhTitleCache.delete(slug)
  } else if (zhTitleCache.size >= TITLE_CACHE_MAX_SIZE) {
    for (const [key, entry] of zhTitleCache) {
      if (entry.expiresAt <= now) zhTitleCache.delete(key)
    }
    while (zhTitleCache.size >= TITLE_CACHE_MAX_SIZE) {
      const oldestKey = zhTitleCache.keys().next().value
      if (oldestKey === undefined) break
      zhTitleCache.delete(oldestKey)
    }
  }
  zhTitleCache.set(slug, { title, expiresAt: now + ttlMs })
}

function formatVolume(value?: string | number) {
  const volume = Number(value || 0)
  if (!Number.isFinite(volume)) return ""
  return new Intl.NumberFormat("zh-CN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(volume)
}

async function getChineseTitle(event: PolymarketEvent) {
  const now = Date.now()
  const cached = zhTitleCache.get(event.slug)
  if (cached && cached.expiresAt > now) {
    // Promote entry in Map to maintain LRU ordering.
    zhTitleCache.delete(event.slug)
    zhTitleCache.set(event.slug, cached)
    return cached.title
  }

  const inflight = inflightTitleRequests.get(event.slug)
  if (inflight) return await inflight

  const request = (async () => {
    try {
      const html = await myFetch<string>(`${polymarketBaseUrl}/zh/event/${event.slug}`, {
        retry: 0,
        timeout: 4500,
      })
      const $ = cheerio.load(html)
      const ogTitle = $("meta[property=\"og:title\"]").attr("content")?.trim()
      const localized = ogTitle?.replace(/\s+(?:交易)?赔率与预测.*?\|\s*Polymarket$/u, "").trim()
      if (localized) {
        setCachedTitle(event.slug, localized, TITLE_CACHE_TTL_MS, Date.now())
        return localized
      }
      setCachedTitle(event.slug, event.title, FALLBACK_CACHE_TTL_MS, Date.now())
      return event.title
    } catch {
      setCachedTitle(event.slug, event.title, FALLBACK_CACHE_TTL_MS, Date.now())
      return event.title
    } finally {
      inflightTitleRequests.delete(event.slug)
    }
  })()

  inflightTitleRequests.set(event.slug, request)
  return await request
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = Array.from({ length: items.length })
  let nextIndex = 0
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++
      results[index] = await fn(items[index])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

export default defineSource({
  polymarket: async () => {
    const url = "https://gamma-api.polymarket.com/events?active=true&closed=false&limit=20&order=volume24hr&ascending=false"
    const res: PolymarketEvent[] = await myFetch(url, { timeout: 8000, retry: 1 })
    if (!Array.isArray(res) || !res.length) {
      throw new Error("Cannot fetch polymarket events")
    }

    return await mapWithConcurrency(res, 5, async (event) => {
      const title = await getChineseTitle(event)
      return {
        id: event.id,
        title,
        url: `${polymarketBaseUrl}/zh/event/${event.slug}`,
        extra: {
          info: `24h 交易 $${formatVolume(event.volume24hr)}`,
          hover: title === event.title ? undefined : `原文：${event.title}`,
        },
      }
    })
  },
})
