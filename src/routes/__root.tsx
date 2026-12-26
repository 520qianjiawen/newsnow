import React, { Suspense } from "react"
import "~/styles/globals.css"
import "virtual:uno.css"
import { Helmet } from "react-helmet-async"
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router"
import { TanStackRouterDevtools } from "@tanstack/router-devtools"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import type { QueryClient } from "@tanstack/react-query"
import { isMobile } from "react-device-detect"
import { Header } from "~/components/header"
import { goToTopAtom } from "~/atoms"

const Footer = React.lazy(() => import("~/components/footer").then(mod => ({ default: mod.Footer })))
const Toast = React.lazy(() => import("~/components/common/toast").then(mod => ({ default: mod.Toast })))
const SearchBar = React.lazy(() => import("~/components/common/search-bar").then(mod => ({ default: mod.SearchBar })))

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
})

function ErrorComponent({ error, reset }: { error: Error, reset?: () => void }) {
  useEffect(() => {
    console.error("Route error:", error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <h1 className="text-2xl font-bold">页面加载出现异常</h1>
      <p className="text-sm op-70">请尝试刷新页面或稍后再试。</p>
      <div className="flex items-center gap-3">
        {reset && (
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            重试
          </button>
        )}
        <Link to="/" className="color-primary-6 hover:underline text-sm">
          返回首页
        </Link>
      </div>
    </div>
  )
}

function NotFoundComponent() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <Helmet>
        <title>页面不存在 | NewsNow</title>
        <meta name="robots" content="noindex, follow" />
      </Helmet>
      <h1 className="text-2xl font-bold">页面不存在</h1>
      <p className="text-sm op-70">你访问的页面没有找到。</p>
      <Link to="/" className="color-primary-6 hover:underline">
        返回首页
      </Link>
    </div>
  )
}

function RootComponent() {
  useOnReload()
  useSync()
  usePWA()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const setGoToTop = useSetAtom(goToTopAtom)

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    let frameId: number | null = null
    let lastOk = el.scrollTop > 100
    const scrollToTop = () => el.scrollTo({ top: 0, behavior: "smooth" })

    setGoToTop({
      ok: lastOk,
      el,
      fn: scrollToTop,
    })

    const onScroll = () => {
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(() => {
        frameId = null
        const ok = el.scrollTop > 100
        if (ok !== lastOk) {
          lastOk = ok
          setGoToTop({
            ok,
            el,
            fn: scrollToTop,
          })
        }
      })
    }

    el.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      el.removeEventListener("scroll", onScroll)
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
      }
    }
  }, [setGoToTop])

  return (
    <>
      {/*
       * Wrap the entire scrollable layout in a flex container to allow
       * persistent sidebars on large screens. On screens narrower than
       * the xl breakpoint the sidebars are hidden. These sidebars are left empty so that
       * Google Auto Ads can insert advertisements automatically when enabled.
       */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-neutral-900 focus:shadow-lg dark:focus:bg-neutral-900 dark:focus:text-white"
      >
        跳转到主要内容
      </a>
      <div
        ref={scrollContainerRef}
        className={$([
          !isMobile && "px-4",
          "h-full overflow-x-hidden overflow-y-auto",
          "md:(px-10)",
          "lg:(px-20)",
        ])}
      >
        <header
          className={$([
            "app-header",
            "sticky top-0 z-10",
            !isMobile && "backdrop-blur-md",
          ])}
        >
          <Header />
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className={$([
            "mt-2",
            "min-h-[calc(100vh-180px)]",
            "md:(min-h-[calc(100vh-175px)])",
            "lg:(min-h-[calc(100vh-194px)])",
          ])}
        >
          <Outlet />
        </main>
        <footer className="py-6 flex flex-col items-center justify-center text-sm text-neutral-500 font-mono">
          <Suspense fallback={null}>
            <Footer />
          </Suspense>
        </footer>
      </div>
      <Suspense fallback={null}>
        <Toast />
        <SearchBar />
      </Suspense>
      {import.meta.env.DEV && (
        <>
          <ReactQueryDevtools buttonPosition="bottom-left" />
          <TanStackRouterDevtools position="bottom-right" />
        </>
      )}
    </>
  )
}
