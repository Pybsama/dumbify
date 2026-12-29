import { mountUI, unmountUI, renderSignedOut, paintEarly, leftToYouTube } from './core/UIEngine'
import { onNavigate, getNavigationState } from './core/PageManager'
import type { Feature, NavigationState } from './types'
import { isSignedIn } from './core/DataExtractor'
import { blockYouTubeApp, prefetchLinks, restoreYouTubeApp } from './core/page-weight'
import { shellFeature } from './features/shell'
import { homeFeedFeature } from './features/home-feed'
import { watchPageFeature } from './features/watch-page'

let page: Feature | null = null

// A short or a live link plays through the normal watch page. The shorts feed itself has
// no equivalent here, so it falls back home.
function redirectToWatch(): boolean {
  const id = location.pathname.match(/^\/(?:shorts|live)\/([\w-]{11})(?:\/|$)/)?.[1]
  if (!id && !/^\/shorts(\/|$)/.test(location.pathname)) return false
  const t = new URLSearchParams(location.search).get('t')
  location.replace(id ? `/watch?v=${id}${t ? `&t=${encodeURIComponent(t)}` : ''}` : '/')
  return true
}

function sync(nav: NavigationState) {
  if (redirectToWatch()) return
  // Every route but /watch - 'unknown' too, which it turns into a message - is the feed.
  const next = nav.route === 'watch' ? watchPageFeature : homeFeedFeature
  if (page) {
    // YouTube moved by itself, and the page's scripts still describe the first address.
    if (page === next) page.update(nav)
    else location.reload()
    return
  }
  shellFeature.mount(nav)
  page = next
  page.mount(nav)
}

// main.css hides <body> so the real page never flashes, which means any throw that gets
// past us leaves a permanently blank youtube.com. This is the way back.
function bailToYouTube(err: unknown) {
  console.error('[Dumbify] failed, falling back to YouTube:', err)
  if (restoreYouTubeApp()) return
  document.documentElement.classList.add('df-failed')
  // The player lives inside our page by now: hand it back before the page goes.
  try { page?.unmount(); shellFeature.unmount() } catch { /* plain YouTube is still better than nothing */ }
  unmountUI()
}

function safeSync(nav: NavigationState) {
  if (document.documentElement.classList.contains('df-failed')) return
  try {
    sync(nav)
  } catch (err) {
    bailToYouTube(err)
  }
}

// chrome.runtime.id disappears when the extension reloads or updates while this tab stays
// open. Nothing works after that, so plain YouTube is better. Any other rejection is a
// failed fetch, which is not worth tearing the page down for.
function watchForLostContext() {
  window.addEventListener('unhandledrejection', (e) => {
    let alive = true
    try {
      alive = !!chrome.runtime?.id
    } catch {
      alive = false
    }
    if (alive) return
    bailToYouTube(e.reason)
  })
}

function init() {
  try {
    watchForLostContext()
    if (!isSignedIn() && restoreYouTubeApp()) return
    mountUI()
    if (!isSignedIn()) { renderSignedOut(); return }
    prefetchLinks()
    onNavigate(safeSync)
  } catch (err) {
    bailToYouTube(err)
    return
  }
  safeSync(getNavigationState())
}

if (!leftToYouTube() && !redirectToWatch()) {
  blockYouTubeApp()
  // Before YouTube paints anything: the page colour of the reader's own theme, so a
  // dark theme's first frame is dark.
  paintEarly()
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
}
