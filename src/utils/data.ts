import type { SourceID, SourceResponse } from "@shared/types"
import { TTL } from "@shared/consts"

export const cacheSources = new Map<SourceID, SourceResponse>()
export const refetchSources = new Set<SourceID>()

/** Convert a response updatedTime (epoch ms or date string) into epoch milliseconds. */
export function toTimestamp(updatedTime: number | string | undefined): number {
  if (typeof updatedTime === "number") return Number.isFinite(updatedTime) ? updatedTime : 0
  if (typeof updatedTime === "string") {
    const asNum = Number(updatedTime)
    if (Number.isFinite(asNum)) return asNum
    const parsed = Date.parse(updatedTime)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

/** Return true if a cached source response is still within the client freshness TTL. */
export function isFreshCache(updatedTime: number | string | undefined, ttl = TTL): boolean {
  const ts = toTimestamp(updatedTime)
  return ts > 0 && Date.now() - ts < ttl
}
