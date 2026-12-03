import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

const AMZ123_BASE = "https://www.amz123.com"
const AMZ123_KX_URL = `${AMZ123_BASE}/kx`

async function loadAmz123Kx() {
  const html = await myFetch<string>(AMZ123_KX_URL, { responseType: "text" })
  return cheerio.load(html)
}

function extractLinks($: cheerio.CheerioAPI, selector: string, errorLabel: string): NewsItem[] {
  const seen = new Set<string>()
  const items: NewsItem[] = []

  $(selector).each((_, el) => {
    const $el = $(el)
    const title = $el.text().replace(/\s+/g, " ").trim()
    const href = $el.attr("href")?.trim()
    if (!title || !href) return

    const url = new URL(href, AMZ123_BASE).toString()
    if (seen.has(url)) return
    seen.add(url)

    items.push({
      id: url,
      title,
      url,
    })
  })

  if (!items.length) throw new Error(`Cannot fetch amz123 ${errorLabel}`)
  return items
}

const kx = defineSource(async () => {
  const $ = await loadAmz123Kx()
  return extractLinks($, "a.kx-item-title", "kx")
})

const zb = defineSource(async () => {
  const $ = await loadAmz123Kx()
  return extractLinks($, "a.zb-item", "zb")
})

export default defineSource({
  "amz123": kx,
  "amz123-kx": kx,
  "amz123-zb": zb,
})
