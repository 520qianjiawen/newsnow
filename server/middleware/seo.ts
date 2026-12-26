import { isFixedColumnId, normalizeColumnParam } from "@shared/seo"
import { buildColumnHtml, buildNotFoundHtml } from "#/utils/seo-html"

const BOT_UA = /Googlebot|Google-InspectionTool|Bingbot|Baiduspider|Bytespider|YandexBot|DuckDuckBot|Slurp|facebookexternalhit|Twitterbot|LinkedInBot|WhatsApp|Applebot|PetalBot|Sogou|360Spider|Yeti|ia_archiver/i

function isCrawler(userAgent: string | undefined) {
  return !!userAgent && BOT_UA.test(userAgent)
}

function addVaryUserAgent(event: Parameters<typeof getHeader>[0]) {
  const existing = getResponseHeader(event, "vary")
  const tokens = typeof existing === "string"
    ? existing.split(",").map(v => v.trim().toLowerCase()).filter(Boolean)
    : Array.isArray(existing)
      ? existing.flatMap(v => String(v).split(",").map(t => t.trim().toLowerCase())).filter(Boolean)
      : []
  if (!tokens.includes("user-agent")) {
    appendResponseHeader(event, "vary", "User-Agent")
  }
}

export default defineEventHandler(async (event) => {
  const method = event.method
  if (method !== "GET" && method !== "HEAD") return

  const url = getRequestURL(event)
  const pathname = url.pathname.replace(/\/+$/, "") || "/"

  if (pathname.toLowerCase() === "/c/china") {
    return sendRedirect(event, "/c/news", 301)
  }

  const columnMatch = pathname.match(/^\/c\/([^/]+)$/)
  const crawler = isCrawler(getHeader(event, "user-agent"))

  // Same URL serves SSR HTML to crawlers and SPA shell to browsers;
  // append Vary: User-Agent without overwriting Accept-Encoding.
  if (pathname === "/" || columnMatch) {
    addVaryUserAgent(event)
  }

  if (columnMatch) {
    const columnId = normalizeColumnParam(columnMatch[1])
    if (!isFixedColumnId(columnId)) {
      if (!crawler) return
      setResponseStatus(event, 404)
      setResponseHeader(event, "content-type", "text/html; charset=utf-8")
      setResponseHeader(event, "cache-control", "public, max-age=300")
      return buildNotFoundHtml()
    }

    if (!crawler) return
    if (columnId === "focus" || columnId === "hottest") {
      return sendRedirect(event, "/", 301)
    }
    setResponseHeader(event, "content-type", "text/html; charset=utf-8")
    setResponseHeader(event, "cache-control", "public, max-age=300")
    return await buildColumnHtml(columnId)
  }

  if (pathname === "/" && crawler) {
    setResponseHeader(event, "content-type", "text/html; charset=utf-8")
    setResponseHeader(event, "cache-control", "public, max-age=300")
    return await buildColumnHtml("hottest")
  }

  if (crawler && !pathname.includes(".") && !["/api", "/oauth", "/s"].some(p => pathname === p || pathname.startsWith(`${p}/`))) {
    setResponseStatus(event, 404)
    setResponseHeader(event, "content-type", "text/html; charset=utf-8")
    addVaryUserAgent(event)
    setResponseHeader(event, "cache-control", "public, max-age=300")
    return buildNotFoundHtml()
  }
})
