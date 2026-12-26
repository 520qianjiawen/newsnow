import { Buffer } from "node:buffer"
import crypto from "node:crypto"
import type { NewsItem } from "@shared/types"
import { load } from "cheerio"
import { parseTimestamp } from "#/utils/feed"

const commonHeaders = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
}
const rootUrl = "https://36kr.com"

function getShanghaiDateString() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

const b64tou8a = (str: string) => Uint8Array.from(Buffer.from(str, "base64"))
const b64tohex = (str: string) => Buffer.from(str, "base64").toString("hex")
function s256(s1: Uint8Array, s2: string) {
  const sha = crypto.createHash("sha256")
  sha.update(s1)
  sha.update(s2)
  return sha.digest("hex")
}

function solveWafChallenge(cs: string) {
  const c = JSON.parse(Buffer.from(cs, "base64").toString())
  const prefix = b64tou8a(c.v.a)
  const expect = b64tohex(c.v.c)
  const startedAt = Date.now()

  // Cap iterations and wall time so a changed challenge cannot stall the server event loop.
  for (let i = 0; i < 150000; i++) {
    if (i % 5000 === 0 && Date.now() - startedAt > 600) return null
    const hash = s256(prefix, i.toString())
    if (hash === expect) {
      c.d = Buffer.from(i.toString()).toString("base64")
      return Buffer.from(JSON.stringify(c)).toString("base64")
    }
  }
  return null
}

let wafTokenCache: { token: string, expires: number } | null = null
let inflightWafToken: Promise<string | null> | null = null

function extractWafToken(res: Response): string | null {
  const setCookies = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : (res.headers.get("set-cookie") ?? "").split(/,(?=\s*[^;=,\s]+=)/)
  for (const cookie of setCookies) {
    const firstPair = cookie.split(";")[0]?.trim()
    if (!firstPair) continue
    const eq = firstPair.indexOf("=")
    if (eq === -1) continue
    const name = firstPair.slice(0, eq).trim()
    const value = firstPair.slice(eq + 1).trim()
    if (name === "_waftokenid" && value && value.toLowerCase() !== "deleted") {
      return value
    }
  }
  return null
}

async function fetchWafToken(): Promise<string | null> {
  try {
    const res1 = await fetch(rootUrl, {
      headers: commonHeaders,
      signal: AbortSignal.timeout(8000),
    })
    if (!res1.ok) return null

    const html = await res1.text()
    const $ = load(html)
    const wafScript = $("script").toArray().map(el => $(el).text()).join("\n")

    let payload = wafScript.match(/atob\('(.*?)'\)\),/)?.[1]
    if (!payload && wafScript.includes("_wafchallengeid")) {
      payload = wafScript.match(/cs="(.*?)",c/)?.[1]
    }
    if (!payload) return null

    const response = solveWafChallenge(payload)
    if (!response) return null
    const res2 = await fetch(rootUrl, {
      headers: { ...commonHeaders, Cookie: `_wafchallengeid=${response};` },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    })

    const wafTokenId = extractWafToken(res2)
    if (wafTokenId) {
      wafTokenCache = { token: wafTokenId, expires: Date.now() + 1000 * 60 * 5 }
    }
    return wafTokenId
  } catch {
    return null
  }
}

async function getWafToken(): Promise<string | null> {
  if (wafTokenCache && wafTokenCache.expires > Date.now()) {
    return wafTokenCache.token
  }
  if (!inflightWafToken) {
    inflightWafToken = fetchWafToken().finally(() => {
      inflightWafToken = null
    })
  }
  return await inflightWafToken
}

const quick = defineSource(async () => {
  const token = await getWafToken()
  const headers: Record<string, string> = { ...commonHeaders }
  if (token) headers.Cookie = `_waftokenid=${token};`

  const baseURL = rootUrl
  const url = `${baseURL}/newsflashes`
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`36kr newsflashes HTTP ${res.status}`)
  const response = await res.text()

  const $ = load(response)
  const news: NewsItem[] = []
  const $items = $(".newsflash-item")
  $items.each((_, el) => {
    const $el = $(el)
    const $a = $el.find("a.item-title")
    const href = $a.attr("href")
    const title = $a.text().trim()
    const relativeDate = $el.find(".time").text().trim()
    if (href && title && relativeDate) {
      const parsed = parseRelativeDate(relativeDate, "Asia/Shanghai")
      const ts = parsed instanceof Date ? parsed.valueOf() : parseTimestamp(parsed, "+08:00")
      news.push({
        url: href.startsWith("http") ? href : `${baseURL}${href}`,
        title,
        id: href,
        extra: ts !== undefined && Number.isFinite(ts) ? { date: ts } : {},
      })
    }
  })

  if (!news.length) throw new Error("Cannot fetch 36kr newsflashes")
  return news
})

const renqi = defineSource(async () => {
  try {
    const token = await getWafToken()
    const headers: Record<string, string> = {
      ...commonHeaders,
      Referer: `${rootUrl}/`,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    }
    if (token) headers.Cookie = `_waftokenid=${token};`

    const baseURL = rootUrl
    const formatted = getShanghaiDateString()
    const url = `${baseURL}/hot-list/renqi/${formatted}/1`

    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`36kr renqi HTTP ${res.status}`)
    const response = await res.text()

    const $ = load(response)
    const articles: NewsItem[] = []

    const $items = $(".article-item-info")

    $items.each((_, el) => {
      const $el = $(el)
      const $a = $el.find("a.article-item-title.weight-bold")
      const href = $a.attr("href") || ""
      const title = $a.text().trim()
      const description = $el.find("a.article-item-description.ellipsis-2").text().trim()
      const author = $el.find(".kr-flow-bar-author").text().trim()
      const hot = $el.find(".kr-flow-bar-hot span").text().trim()

      if (href && title) {
        articles.push({
          url: href.startsWith("http") ? href : `${baseURL}${href}`,
          title,
          id: href,
          extra: {
            info: `${author}  |  ${hot}`,
            hover: description,
          },
        })
      }
    })

    if (articles.length) return articles
  } catch (err) {
    logger.warn("36kr renqi fetch failed, falling back to quick:", err)
  }

  return quick()
})

export default defineSource({
  "36kr": quick,
  "36kr-quick": quick,
  "36kr-renqi": renqi,
})
