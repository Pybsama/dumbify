import type { FeedPage } from './DataExtractor'

// Lists as they were left, so that Back returns to one instead of fetching a new one.
// Kept in the tab's own sessionStorage, which YouTube shares: hence the cap.
const KEY = 'dumbify:lists'
const MAX_CHARS = 500_000
// A tab the browser reopens the next day counts as "back" too, and should start fresh.
const MAX_AGE = 6 * 60 * 60 * 1000

export interface SavedList {
  page: FeedPage
  /** The labels of the filters, or the channel tab, that were on. */
  view: string[]
  /** Which Shorts bundles were open, in order. */
  open: boolean[]
  scroll: number
}

interface Entry extends SavedList {
  id: string
  account: string
  at: number
}

// The history entry where the browser names it, so two visits to Home stay two lists. The
// version, so an update never reads the shape an older one wrote.
function entryId(): string {
  const key = window.navigation?.currentEntry?.key ?? ''
  return [chrome.runtime.getManifest().version, key, location.pathname + location.search].join(' ')
}

function entriesOf(account: string): Entry[] {
  return (JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Entry[]).filter((e) => e.account === account)
}

export function saveList(account: string | null, list: SavedList) {
  if (!account) return
  try {
    const id = entryId()
    const entry = { ...list, id, account, at: Date.now() }
    if (JSON.stringify([entry]).length > MAX_CHARS) return
    const entries = [...entriesOf(account).filter((e) => e.id !== id), entry]
    while (JSON.stringify(entries).length > MAX_CHARS) entries.shift()
    sessionStorage.setItem(KEY, JSON.stringify(entries))
  } catch { /* storage full or blocked: Back just loads the list again */ }
}

/** The list left at this history entry, if Back or Forward is what brought us here. */
export function savedList(account: string | null): SavedList | null {
  try {
    const [nav] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (!account || nav?.type !== 'back_forward') return null
    const id = entryId()
    return entriesOf(account).find((e) => e.id === id && Date.now() - e.at < MAX_AGE) ?? null
  } catch {
    return null
  }
}
