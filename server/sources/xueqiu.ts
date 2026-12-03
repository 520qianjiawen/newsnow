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
  const cookie = (await $fetch.raw("https://xueqiu.com/hq")).headers.getSetCookie()
  const headers = { cookie: cookie.join("; ") }
  const pages = await Promise.all(
    [1, 2, 3, 4].map(page =>
      myFetch<StockRes>(`https://stock.xueqiu.com/v5/stock/hot_stock/list.json?size=30&page=${page}&_type=10&type=10`, {
        headers,
      }),
    ),
  )

  const seen = new Set<string>()
  const items: StockItem[] = []
  for (const res of pages) {
    for (const item of res?.data?.items || []) {
      if (item.ad || seen.has(item.code)) continue
      seen.add(item.code)
      items.push(item)
    }
  }

  if (!items.length) throw new Error("Cannot fetch xueqiu hotstock")

  return items.slice(0, 30).map(k => ({
    id: k.code,
    url: `https://xueqiu.com/s/${k.code}`,
    title: k.name,
    extra: {
      info: `${k.percent}% ${k.exchange}`,
    },
  }))
})

export default defineSource({
  "xueqiu": hotstock,
  "xueqiu-hotstock": hotstock,
})
