import { expect, it } from "vitest"
import { SITE_ORIGIN, getColumnSeo, isFixedColumnId, normalizeColumnParam, sitemapColumnIds } from "@shared/seo"

it("normalizes china to news and keeps other columns", () => {
  expect(normalizeColumnParam("China")).toBe("news")
  expect(normalizeColumnParam("tech")).toBe("tech")
  expect(isFixedColumnId("tech")).toBe(true)
  expect(isFixedColumnId("not-a-column")).toBe(false)
})

it("uses a single homepage title and canonical", () => {
  const home = getColumnSeo("hottest")
  const focus = getColumnSeo("focus")
  expect(home.canonical).toBe(`${SITE_ORIGIN}/`)
  expect(focus.canonical).toBe(`${SITE_ORIGIN}/`)
  expect(home.title).toBe(focus.title)
  expect(home.title).toContain("NewsNow")
})

it("gives all sitemap column pages unique titles and canonicals", () => {
  const titles = new Set<string>([getColumnSeo("hottest").title])
  const canonicals = new Set<string>([getColumnSeo("hottest").canonical])

  for (const id of sitemapColumnIds) {
    expect(isFixedColumnId(id)).toBe(true)
    const seo = getColumnSeo(id)
    expect(seo.canonical).toBe(`${SITE_ORIGIN}/c/${id}`)
    expect(titles.has(seo.title)).toBe(false)
    expect(canonicals.has(seo.canonical)).toBe(false)
    titles.add(seo.title)
    canonicals.add(seo.canonical)
  }
})
