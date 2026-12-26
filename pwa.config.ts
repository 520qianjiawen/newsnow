import process from "node:process"
import type { VitePWAOptions } from "vite-plugin-pwa"
import { VitePWA } from "vite-plugin-pwa"

const pwaOption: Partial<VitePWAOptions> = {
  includeAssets: ["icon.svg", "apple-touch-icon.png"],
  filename: "swx.js",
  manifest: {
    id: "/",
    name: "NewsNow",
    short_name: "NewsNow",
    description: "全球实时热搜新闻排行，汇聚各大平台实时热点，提供快速高效的阅读体验。",
    lang: "zh-CN",
    background_color: "#F8F8FA",
    theme_color: "#F8F8FA",
    icons: [
      {
        src: "pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
  workbox: {
    navigateFallbackDenylist: [
      /^\/api/,
      /^\/s/,
      /^\/oauth/,
      /\/ads\.txt$/,
      /\/robots\.txt$/,
      /\/sitemap\.xml$/,
      /\/feed\.xml$/,
    ],
  },
  devOptions: {
    enabled: process.env.SW_DEV === "true",
    type: "module",
    navigateFallback: "index.html",
  },
}

export default function pwa() {
  return VitePWA(pwaOption)
}
