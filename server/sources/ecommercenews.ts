import * as cheerio from "cheerio"

export default defineSource(async () => {
  const data = await rss2json("https://ecommercenews.eu/feed/")
  if (!data?.items?.length) throw new Error("Cannot fetch ecommercenews rss")

  return data.items.map(item => ({
    id: item.link,
    title: cheerio.load(`<span>${item.title}</span>`).text().trim(),
    url: item.link,
    pubDate: item.created,
  }))
})
