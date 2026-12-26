const reutersFeeds = [
  "https://news.google.com/rss/search?q=source:Reuters&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=site:reuters.com+when:24h&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=site:reuters.com&hl=en-US&gl=US&ceid=US:en",
]

const apNewsFeeds = [
  "https://news.google.com/rss/search?q=source:%22AP+News%22+when:2d&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=source:%22Associated+Press%22+when:2d&hl=en-US&gl=US&ceid=US:en",
  "https://news.google.com/rss/search?q=site:apnews.com+when:24h&hl=en-US&gl=US&ceid=US:en",
]

function isSourceItem(item: { title?: string, source?: string }, sourcePattern: RegExp, suffixPattern: RegExp) {
  const source = typeof item.source === "string" ? item.source : ""
  const title = item.title ?? ""
  return sourcePattern.test(source) || suffixPattern.test(title)
}

async function fetchGoogleNewsPublisher(
  feeds: string[],
  sourcePattern: RegExp,
  suffixPattern: RegExp,
) {
  for (const url of feeds) {
    try {
      const data = await rss2json(url, { timeout: 5000, retry: 0 })
      const items = (data?.items ?? []).filter(item => isSourceItem(item, sourcePattern, suffixPattern))
      if (items.length) {
        return items.map(item => ({
          title: item.title.replace(suffixPattern, "").trim() || item.title,
          url: item.link,
          id: item.link,
          pubDate: item.created,
        }))
      }
    } catch (err) {
      logger.warn(`Google News feed failed (${url}):`, err)
    }
  }
  throw new Error("Cannot fetch rss data")
}

export default defineSource({
  reuters: () => fetchGoogleNewsPublisher(reutersFeeds, /reuters/i, /\s*-\s*reuters$/i),
  bbc: defineRSSSource("https://feeds.bbci.co.uk/news/world/rss.xml"),
  apnews: () => fetchGoogleNewsPublisher(apNewsFeeds, /\bap\s*news\b|associated press/i, /\s*-\s*(?:ap\s*news|associated press)$/i),
  aljazeera: defineRSSSource("https://www.aljazeera.com/xml/rss/all.xml"),
  guardian: defineRSSSource("https://www.theguardian.com/world/rss"),
})
