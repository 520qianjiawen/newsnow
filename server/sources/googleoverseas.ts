import type { NewsItem } from "@shared/types"

const GOOGLE_OVERSEAS_RSS
  = "https://news.google.com/rss/search?q=%E5%87%BA%E6%B5%B7+OR+%E8%B7%A8%E5%A2%83%E7%94%B5%E5%95%86+OR+%22Chinese+companies+overseas%22&hl=zh-CN&gl=CN&ceid=CN:zh-Hans"

export default defineSource(async () => {
  const data = await rss2json(GOOGLE_OVERSEAS_RSS)
  if (!data?.items?.length) throw new Error("Cannot fetch google overseas rss")

  return data.items.map((item): NewsItem => {
    const rawTitle = String(item.title || "").trim()
    const sepIdx = rawTitle.lastIndexOf(" - ")
    const title = sepIdx > 0 ? rawTitle.slice(0, sepIdx).trim() : rawTitle
    const publisher = sepIdx > 0 ? rawTitle.slice(sepIdx + 3).trim() : undefined

    return {
      id: item.id || item.link,
      title,
      url: item.link,
      pubDate: item.created,
      extra: publisher ? { info: publisher } : undefined,
    }
  })
})
