import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

const BAIJING_BASE = "https://www.baijingapp.com"

export default defineSource(async () => {
  const html = await myFetch<string>(`${BAIJING_BASE}/newsflashes/`, { responseType: "text" })
  const $ = cheerio.load(html)
  const seen = new Set<string>()
  const items: NewsItem[] = []

  $("a[href*=\"/article/\"]").each((_, el) => {
    const $el = $(el)
    const title = $el.text().replace(/\s+/g, " ").trim()
    const href = $el.attr("href")?.trim()
    if (!title || title.length < 5 || !href) return

    const url = new URL(href, BAIJING_BASE).toString()
    if (seen.has(url)) return
    seen.add(url)

    items.push({
      id: url,
      title,
      url,
    })
  })

  if (!items.length) throw new Error("Cannot fetch baijing articles")
  return items
})
