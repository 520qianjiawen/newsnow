import type { NewsItem } from "@shared/types"
import { parseTimestamp } from "#/utils/feed"

export default defineSource(async () => {
  const html: string = await myFetch("https://www.ifeng.com/", { timeout: 8000, retry: 1 })
  const regex = /var\s+allData\s*=\s*(\{[\s\S]*?\});/
  const match = regex.exec(html)
  const news: NewsItem[] = []
  if (match) {
    let realData: { hotNews1?: Array<{ url?: string, title?: string, newsTime?: string }> }
    try {
      realData = JSON.parse(match[1])
    } catch {
      throw new Error("Invalid ifeng allData JSON")
    }
    const rawNews = Array.isArray(realData?.hotNews1) ? realData.hotNews1 : []
    rawNews.forEach((hotNews) => {
      if (!hotNews?.url || !hotNews?.title) return
      const parsedDate = parseTimestamp(hotNews.newsTime, "+08:00")
      news.push({
        id: hotNews.url,
        url: hotNews.url,
        title: hotNews.title,
        extra: parsedDate !== undefined
          ? { date: parsedDate }
          : {},
      })
    })
  }
  if (!news.length) throw new Error("Cannot fetch ifeng hot news")
  return news
})
