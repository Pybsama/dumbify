import { h } from '../ui/dom'

// These pages need only the data YouTube writes into the HTML. /watch needs the player, and
// a channel's live subscribe state is only in the header YouTube's app renders.
const DATA_ONLY = /^\/(results|playlist|feed\/(subscriptions|history|playlists))?$/

// Inline scripts stay: the background worker's fallback reads the ytcfg they set.
const POLICY = "script-src 'unsafe-inline'; style-src 'unsafe-inline'"

const FULL_PAGE = 'dumbify:full-page'
let blocking = false

/**
 * Runs at document_start. Stops YouTube's own app - megabytes of script and style behind
 * our page - from running. Signed out, YouTube's scripts may be what signs the reader in.
 *
 * The browser still fetches the two bundles YouTube preloads in its first bytes of HTML,
 * once: they stay in its cache. window.stop() would drop them, but then fetches part of
 * them again on every page, and sometimes keeps the page's load event from firing.
 */
export function blockYouTubeApp() {
  if (document.readyState !== 'loading' || !DATA_ONLY.test(location.pathname)) return
  if (!/(^|; )(SAPISID|__Secure-3PAPISID)=/.test(document.cookie)) return
  try {
    if (sessionStorage.getItem(FULL_PAGE)) return sessionStorage.removeItem(FULL_PAGE)
  } catch {
    return // without it there would be no way back
  }
  // A policy counts from the moment its tag enters a <head>, and outlives the tag.
  const head = document.createElement('head')
  document.documentElement.append(head)
  head.append(h('meta', { 'http-equiv': 'Content-Security-Policy', content: POLICY }))
  head.remove()
  blocking = true
}

/** Brings back the YouTube blocked above, which takes a reload. False when nothing was. */
export function restoreYouTubeApp(): boolean {
  if (!blocking) return false
  try {
    sessionStorage.setItem(FULL_PAGE, '1')
  } catch {
    return false
  }
  location.reload()
  return true
}

/** Chrome and Edge fetch a link's page while the pointer rests on it. Firefox ignores this. */
export function prefetchLinks() {
  // Named pages only: a link in a comment must not reach its site, or /logout, before a click.
  const links = (eagerness: string, ...pages: string[]) =>
    ({ where: { and: [{ selector_matches: '#dumbify-root a' }, { href_matches: pages }] }, eagerness })
  const rules = { prefetch: [
    links('moderate', '/', '/watch\\?*', '/results\\?*', '/@*', '/channel/*', '/feed/subscriptions'),
    // Lists that change under the reader wait for the press: a copy from an earlier hover
    // could miss the video just saved or watched.
    links('conservative', '/playlist\\?*', '/feed/history', '/feed/playlists'),
  ] }
  const nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce
  document.body.append(h('script', { type: 'speculationrules', nonce, text: JSON.stringify(rules) }))
}

/** Pages fetched before a change still show the old state. Without its rules, the browser drops them. */
export function dropPrefetched() {
  document.querySelector('script[type="speculationrules"]')?.remove()
}
