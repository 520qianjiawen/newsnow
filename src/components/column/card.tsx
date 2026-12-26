import type { NewsItem, SourceID, SourceResponse } from "@shared/types"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion, useInView } from "framer-motion"
import { forwardRef, useImperativeHandle } from "react"
import { OverlayScrollbar } from "../common/overlay-scrollbar"
import { getCardTheme } from "./card-theme"
import { safeParseString, toAppUrl } from "~/utils"

export interface ItemsProps extends React.HTMLAttributes<HTMLDivElement> {
  id: SourceID
  index: number
  /**
   * 是否显示透明度，拖动时原卡片的样式
   */
  isDragging?: boolean
  setHandleRef?: (ref: HTMLElement | null) => void
}

interface NewsCardProps {
  id: SourceID
  setHandleRef?: (ref: HTMLElement | null) => void
}

export const CardWrapper = forwardRef<HTMLElement, ItemsProps>(({ id, index, isDragging, setHandleRef, style, ...props }, dndRef) => {
  const ref = useRef<HTMLDivElement>(null)

  const inView = useInView(ref, {
    once: true,
  })

  useImperativeHandle(dndRef, () => ref.current! as HTMLDivElement)

  return (
    <div
      ref={ref}
      className={$(
        "news-card flex flex-col h-500px rounded-2xl p-4 max-md:px-7 cursor-default backdrop-blur-5",
        "transition-opacity-300",
        isDragging && "op-50",
      )}
      style={{
        ...getCardTheme(sources[id].color, index),
        transformOrigin: "50% 50%",
        ...style,
      }}
      {...props}
    >
      {inView && <NewsCard id={id} setHandleRef={setHandleRef} />}
    </div>
  )
})

function NewsCard({ id, setHandleRef }: NewsCardProps) {
  const { refresh } = useRefetch()
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["source", id],
    queryFn: async ({ queryKey }) => {
      const sourceId = queryKey[1] as SourceID
      let url = `/s?id=${sourceId}`
      const headers: Record<string, any> = {}
      if (refetchSources.has(sourceId)) {
        url = `/s?id=${sourceId}&latest`
        const jwt = safeParseString(localStorage.getItem("jwt"))
        if (jwt) headers.Authorization = `Bearer ${jwt}`
        refetchSources.delete(sourceId)
      } else if (cacheSources.has(sourceId)) {
        const cached = cacheSources.get(sourceId)!
        if (isFreshCache(cached.updatedTime)) {
          // wait animation
          await delay(200)
          return cached
        }
      }

      const rawResponse: SourceResponse = await myFetch(url, {
        headers,
      })

      const previous = cacheSources.get(sourceId)
      const items = (rawResponse.items && sources[sourceId].type === "hottest" && previous?.items?.length)
        ? rawResponse.items.map((item, i) => {
            const oldIndex = previous.items.findIndex(k => k.id === item.id)
            return {
              ...item,
              extra: {
                ...item.extra,
                diff: oldIndex === -1 ? undefined : oldIndex - i,
              },
            }
          })
        : rawResponse.items

      const response: SourceResponse = {
        ...rawResponse,
        items,
      }

      cacheSources.set(sourceId, response)
      return response
    },
    placeholderData: (prev) => {
      if (prev?.id === id && prev.items?.length) return prev
      const cached = cacheSources.get(id)
      return cached?.items?.length ? cached : undefined
    },
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
  })

  const { isFocused, toggleFocus } = useFocusWith(id)
  const source = sources[id]
  const sourceFullName = source.title ? `${source.name} ${source.title}` : source.name
  const hasItems = Boolean(data?.items?.length)

  return (
    <>
      <div className="news-card__header mx-2 mt-0 mb-3">
        <a
          className="news-card__brand rounded-full bg-cover"
          target="_blank"
          rel="noopener noreferrer"
          href={source.home}
          title={source.desc || sourceFullName}
          aria-label={`访问 ${sourceFullName}`}
          style={{
            backgroundImage: `url(/icons/${id.split("-")[0]}.png)`,
          }}
        />
        <div className="news-card__meta">
          <span
            className="news-card__source text-lg font-bold"
            title={source.desc || sourceFullName}
          >
            {source.name}
          </span>
          <div className="news-card__subline">
            <span className="news-card__updated text-xs op-70">
              <UpdatedTime isError={isError} status={data?.status} updatedTime={data?.updatedTime} />
            </span>
          </div>
        </div>
        <div className="news-card__actions">
          {source.title && <span className="news-card__badge">{source.title}</span>}
          <div className="news-card__toolbar flex text-lg">
            <button
              type="button"
              title={`刷新 ${sourceFullName}`}
              aria-label={`刷新 ${sourceFullName}`}
              aria-disabled={isFetching}
              className={$("news-card__tool btn i-ph:arrow-counter-clockwise-duotone", isFetching && "animate-spin i-ph:circle-dashed-duotone op-60")}
              onClick={() => {
                if (!isFetching) refresh(id)
              }}
            />
            <button
              type="button"
              title={isFocused ? `取消关注 ${sourceFullName}` : `关注 ${sourceFullName}`}
              aria-label={isFocused ? `取消关注 ${sourceFullName}` : `关注 ${sourceFullName}`}
              aria-pressed={isFocused}
              className={$("news-card__tool btn", isFocused ? "i-ph:star-fill" : "i-ph:star-duotone")}
              onClick={toggleFocus}
            />
            {/* firefox cannot drag a button */}
            {setHandleRef && (
              <div
                ref={setHandleRef}
                aria-hidden="true"
                title={`拖动排序 ${sourceFullName}`}
                className={$("news-card__tool btn", "i-ph:dots-six-vertical-duotone", "cursor-grab")}
              />
            )}
          </div>
        </div>
      </div>

      <OverlayScrollbar
        className={$([
          "news-card__panel h-full p-2 overflow-y-auto rounded-[14px]",
          isFetching && hasItems && "animate-pulse",
        ])}
        options={{
          overflow: { x: "hidden" },
        }}
        defer
      >
        {isPending && !hasItems
          ? (
              <NewsCardSkeleton />
            )
          : !hasItems
              ? (
                  <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 px-4 text-center text-sm text-neutral-500">
                    <span className={$(isError ? "i-ph:warning-circle-duotone text-amber-500" : "i-ph:newspaper-clipping-duotone", "text-3xl op-75")} aria-hidden="true" />
                    <p>{isError ? "暂无法获取该来源数据" : "当前暂无可展示内容"}</p>
                    <button
                      type="button"
                      className="rounded-lg border border-neutral-300/80 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      onClick={() => {
                        if (!isFetching) refetch()
                      }}
                    >
                      重新获取
                    </button>
                  </div>
                )
              : (
                  <div className={$("transition-opacity-500", isFetching && "op-20")}>
                    {source.type === "hottest"
                      ? <NewsListHot items={data!.items} sourceId={id} />
                      : <NewsListTimeLine items={data!.items} sourceId={id} />}
                  </div>
                )}
      </OverlayScrollbar>
    </>
  )
}

function NewsCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-1" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="h-6 w-6 shrink-0 rounded-[10px] bg-neutral-200/70 dark:bg-neutral-800 animate-pulse" />
          <div className="h-4 flex-1 rounded bg-neutral-200/70 dark:bg-neutral-800 animate-pulse" style={{ width: `${88 - (i % 3) * 14}%` }} />
        </div>
      ))}
    </div>
  )
}

function UpdatedTime({ isError, status, updatedTime }: { isError: boolean, status?: SourceResponse["status"], updatedTime: any }) {
  const relativeTime = useRelativeTime(updatedTime ?? "")
  const ts = typeof updatedTime === "number" ? updatedTime : Number(updatedTime)
  const isStaleCache = status === "cache" && Number.isFinite(ts) && ts > 0 && Date.now() - ts > 2 * 60 * 60 * 1000
  if (isError && relativeTime) return `刷新失败 · ${relativeTime}更新`
  if (isError) return "获取失败"
  if (isStaleCache && relativeTime) return `缓存 · ${relativeTime}更新`
  if (relativeTime) return `${relativeTime}更新`
  return "加载中..."
}

function DiffNumber({ diff }: { diff: number }) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    setShown(true)
    const timer = setTimeout(() => {
      setShown(false)
    }, 5000)
    return () => clearTimeout(timer)
  }, [setShown, diff])

  return (
    <AnimatePresence>
      {shown && (
        <motion.span
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 0.75, y: -7 }}
          exit={{ opacity: 0, y: -15 }}
          className={$("absolute left-0 text-xs font-medium pointer-events-none", diff < 0 ? "trend-down" : "trend-up")}
        >
          {diff > 0 ? `+${diff}` : diff}
        </motion.span>
      )}
    </AnimatePresence>
  )
}
function ExtraInfo({ item }: { item: NewsItem }) {
  if (item?.extra?.info) {
    return <>{item.extra.info}</>
  }
  if (item?.extra?.icon) {
    const { url, scale } = typeof item.extra.icon === "string" ? { url: item.extra.icon, scale: undefined } : item.extra.icon
    return (
      <img
        src={url}
        alt=""
        style={{
          transform: `scale(${scale ?? 1})`,
        }}
        className="h-4 inline mt--1"
        referrerPolicy="no-referrer"
        onError={e => e.currentTarget.style.display = "none"}
      />
    )
  }
}

function NewsUpdatedTime({ date }: { date: string | number }) {
  const relativeTime = useRelativeTime(date)
  return <>{relativeTime}</>
}
function NewsListHot({ items, sourceId }: { items: NewsItem[], sourceId: SourceID }) {
  return (
    <ol className="flex flex-col gap-2">
      {items?.map((item, i) => (
        <li key={item.id}>
          <a
            href={toAppUrl(item.url, sourceId)}
            target="_blank"
            rel="noopener noreferrer"
            title={item.extra?.hover}
            className={$(
              "news-card__item flex gap-2 items-stretch relative",
              "rounded-[12px] pr-1 visited:(text-neutral-400)",
            )}
          >
            <span className={$("news-card__rank min-w-6 flex justify-center items-center rounded-[10px] text-sm", i < 3 && "news-card__rank--top")}>
              {i + 1}
            </span>
            {!!item.extra?.diff && <DiffNumber diff={item.extra.diff} />}
            <span className="self-start line-height-none">
              <span className="mr-2 text-base news-card__title">
                {item.title}
              </span>
              <span className="text-xs text-neutral-400/80 truncate align-middle">
                <ExtraInfo item={item} />
              </span>
            </span>
          </a>
        </li>
      ))}
    </ol>
  )
}

function NewsListTimeLine({ items, sourceId }: { items: NewsItem[], sourceId: SourceID }) {
  return (
    <ol className="news-card__timeline border-s flex flex-col ml-1">
      {items?.map(item => (
        <li key={`${item.id}-${item.pubDate || item?.extra?.date || ""}`} className="flex flex-col">
          <span className="flex items-center gap-1 text-neutral-400/50 ml--1px">
            <span className="" aria-hidden="true">-</span>
            <span className="text-xs text-neutral-400/80">
              {(item.pubDate || item?.extra?.date) && <NewsUpdatedTime date={(item.pubDate || item?.extra?.date)!} />}
            </span>
            <span className="text-xs text-neutral-400/80">
              <ExtraInfo item={item} />
            </span>
          </span>
          <a
            className={$(
              "news-card__item news-card__title ml-2 px-1 rounded-md visited:(text-neutral-400/80)",
            )}
            href={toAppUrl(item.url, sourceId)}
            title={item.extra?.hover}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.title}
          </a>
        </li>
      ))}
    </ol>
  )
}
