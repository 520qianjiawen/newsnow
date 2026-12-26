interface StockItem {
  code: string
  name: string
  percent: number
  exchange: string
  // 1
  ad: number
}

interface StockRes {
  data: {
    items: StockItem[]
  }
}

const hotstock = defineSource(async () => {
  const setCookies = (await $fetch.raw("https://xueqiu.com/hq", {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    },
    timeout: 6000,
  })).headers.getSetCookie()
  const headers = { cookie: setCookies.map(c => c.split(";")[0]?.trim()).filter(Boolean).join("; ") }
  const seen = new Set<string>()
  const items: StockItem[] = []
  const appendItems = (res?: StockRes) => {
    for (const item of res?.data?.items || []) {
      if (item.ad || seen.has(item.code)) continue
      seen.add(item.code)
      items.push(item)
      if (items.length >= 30) break
    }
  }

  const fetchPage = (page: number) =>
    myFetch<StockRes>(`https://stock.xueqiu.com/v5/stock/hot_stock/list.json?size=30&page=${page}&_type=10&type=10`, {
      headers,
      timeout: 6000,
      retry: 1,
    })

  // Fetch page 1 first; only request follow-up pages (in parallel) when needed.
  appendItems(await fetchPage(1))
  if (items.length < 30) {
    const more = await Promise.allSettled([2, 3, 4].map(fetchPage))
    for (const result of more) {
      if (result.status !== "fulfilled") continue
      appendItems(result.value)
      if (items.length >= 30) break
    }
  }

  if (!items.length) throw new Error("Cannot fetch xueqiu hotstock")

  return items.slice(0, 30).map((k) => {
    const rawPct = k.percent as unknown
    const hasPct = rawPct !== null && rawPct !== undefined && String(rawPct).trim() !== ""
    const pct = hasPct ? Number(rawPct) : Number.NaN
    const normalized = pct === 0 ? 0 : pct
    const pctText = Number.isFinite(normalized)
      ? `${normalized > 0 ? "+" : ""}${normalized.toFixed(2)}%`
      : ""
    return {
      id: k.code,
      url: `https://xueqiu.com/s/${k.code}`,
      title: k.name,
      extra: {
        info: [pctText, k.exchange].filter(Boolean).join(" "),
      },
    }
  })
})

export default defineSource({
  "xueqiu": hotstock,
  "xueqiu-hotstock": hotstock,
})
