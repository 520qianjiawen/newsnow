import type { NewsItem } from "@shared/types"

export interface FeedEntry {
  title: string
  link: string
  guid: string
  description: string
  pubDate: number
}

interface BuildFeedXmlOptions {
  title: string
  description: string
  siteUrl: string
  feedUrl: string
  items: FeedEntry[]
}

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&apos;")
}

export function toAbsoluteUrl(url: string, origin: string) {
  try {
    const resolved = new URL(url, origin)
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return origin
    }
    return resolved.toString()
  } catch {
    return origin
  }
}

const MAX_FUTURE_SKEW_MS = 10 * 60 * 1000
const NAIVE_DATETIME_RE = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/
const HAS_TIMEZONE_RE = /(?:Z|[+-]\d{2}:?\d{2})$/i

function parseTimezoneOffsetMs(offset: string): number {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(offset)
  if (!m) return 0
  const sign = m[1] === "-" ? -1 : 1
  return sign * (Number(m[2]) * 60 + Number(m[3])) * 60 * 1000
}

function isValidCalendarDate(year: number, month: number, day: number, hour: number, minute: number, second: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return false
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  return (
    check.getUTCFullYear() === year
    && check.getUTCMonth() === month - 1
    && check.getUTCDate() === day
    && check.getUTCHours() === hour
    && check.getUTCMinutes() === minute
    && check.getUTCSeconds() === second
  )
}

export function parseTimestamp(value: unknown, defaultTimezoneOffset: string = "+08:00"): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    // Normalize 10-digit Unix timestamps (seconds) to milliseconds.
    return value >= 1e9 && value < 1e11 ? Math.round(value * 1000) : value
  }
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined

  // Naive datetime strings from Chinese sources (e.g. "2026-12-26 14:00:01")
  // lack timezone info; validate calendar components and apply source offset
  // instead of falling back to server local/UTC timezone.
  if (!HAS_TIMEZONE_RE.test(trimmed)) {
    const naive = NAIVE_DATETIME_RE.exec(trimmed)
    if (naive) {
      const year = Number(naive[1])
      const month = Number(naive[2])
      const day = Number(naive[3])
      const hour = Number(naive[4] ?? 0)
      const minute = Number(naive[5] ?? 0)
      const second = Number(naive[6] ?? 0)
      const ms = naive[7] ? Number(naive[7].padEnd(3, "0")) : 0
      if (!isValidCalendarDate(year, month, day, hour, minute, second)) return undefined
      return Date.UTC(year, month - 1, day, hour, minute, second, ms) - parseTimezoneOffsetMs(defaultTimezoneOffset)
    }
  }

  const parsed = Date.parse(trimmed)
  if (Number.isFinite(parsed)) return parsed
  return undefined
}

export function getNewsItemTimestamp(item: NewsItem, fallback: number, now: number = Date.now()) {
  const candidates = [item.pubDate, item.extra?.date]
  for (const value of candidates) {
    const parsed = parseTimestamp(value)
    if (parsed !== undefined && parsed <= now + MAX_FUTURE_SKEW_MS) {
      return parsed
    }
  }
  return fallback <= now + MAX_FUTURE_SKEW_MS ? fallback : now
}

export function buildFeedXml({ title, description, siteUrl, feedUrl, items }: BuildFeedXmlOptions) {
  const now = Date.now()
  const latestItemDate = items.reduce(
    (max, item) => (Number.isFinite(item.pubDate) && item.pubDate > max ? item.pubDate : max),
    0,
  )
  const lastBuildDate = new Date(Math.min(latestItemDate || now, now)).toUTCString()
  const xmlItems = items.map(item => [
    "<item>",
    `<title>${escapeXml(item.title)}</title>`,
    `<link>${escapeXml(item.link)}</link>`,
    `<guid isPermaLink="false">${escapeXml(item.guid)}</guid>`,
    `<description>${escapeXml(item.description)}</description>`,
    `<pubDate>${new Date(item.pubDate).toUTCString()}</pubDate>`,
    "</item>",
  ].join("")).join("")

  return [
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    "<rss version=\"2.0\" xmlns:atom=\"http://www.w3.org/2005/Atom\">",
    "<channel>",
    `<title>${escapeXml(title)}</title>`,
    `<description>${escapeXml(description)}</description>`,
    `<link>${escapeXml(siteUrl)}</link>`,
    `<language>zh-CN</language>`,
    `<ttl>5</ttl>`,
    `<lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `<atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    xmlItems,
    "</channel>",
    "</rss>",
  ].join("")
}
