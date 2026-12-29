import { getSettings, getWallpaper, onSettingsChange, onUploadChange } from './storage'
import {
  applyAppearance, computeAppearance, onSystemSchemeChange, prefersReducedMotion,
  systemPrefersDark, type Appearance,
} from './appearance'
import { DEFAULT_SETTINGS, type DumbifySettings } from './settings'
import { WallpaperLayer } from '../ui/wallpaper-layer'
import { h } from '../ui/dom'
import { icon, type IconName } from '../ui/icons'

export let root: HTMLElement
export let content: HTMLElement
export let sidebar: HTMLElement
let main: HTMLElement
/** The page panel - and the element that scrolls. */
export let sheet: HTMLElement
export let topbar: HTMLElement

let layout: HTMLElement
let wallpaper: WallpaperLayer | null = null

let settings: DumbifySettings = DEFAULT_SETTINGS
let appearance: Appearance = computeAppearance(DEFAULT_SETTINGS, systemPrefersDark())
let loaded = false
const listeners = new Set<(s: DumbifySettings, a: Appearance) => void>()

/** The settings as last applied. Features read layout choices from here. */
export function currentSettings(): DumbifySettings {
  return settings
}

/**
 * Called with the settings on every change - and immediately, if they have already
 * loaded, so a feature mounted late still paints correctly the first time.
 */
export function onAppearance(cb: (s: DumbifySettings, a: Appearance) => void): () => void {
  listeners.add(cb)
  if (loaded) cb(settings, appearance)
  return () => listeners.delete(cb)
}

// ---- First paint ----

// The last appearance this browser applied, kept in youtube.com's own localStorage
// because it is the only storage a content script can read synchronously. Reading
// chrome.storage is async, so without this every page load painted the default light
// theme for a frame before switching - a white flash in the face of a dark-theme reader.
// It holds colours and layout names only.
const APPEARANCE_CACHE = 'dumbify:appearance'

interface CachedAppearance {
  vars: Record<string, string>
  attrs: Record<string, string>
  paint: string
}

function readCache(): CachedAppearance | null {
  try {
    const raw = localStorage.getItem(APPEARANCE_CACHE)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedAppearance
    const clean = (obj: unknown, keyOk: (k: string) => boolean): Record<string, string> | null => {
      if (typeof obj !== 'object' || obj === null) return null
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(obj)) {
        // This is the page's origin: anything in here could have been written by the
        // page itself, so take only plain values under our own names.
        if (!keyOk(k) || typeof v !== 'string' || v.length > 400 || /url\s*\(|expression|javascript:/i.test(v)) continue
        out[k] = v
      }
      return out
    }
    const vars = clean(parsed.vars, (k) => k.startsWith('--df-'))
    const attrs = clean(parsed.attrs, (k) => /^[a-z]+$/.test(k))
    if (!vars || !attrs || typeof parsed.paint !== 'string' || !/^#[0-9a-f]{6}$/i.test(parsed.paint)) return null
    return { vars, attrs, paint: parsed.paint }
  } catch {
    return null
  }
}

function writeCache(a: Appearance) {
  try {
    localStorage.setItem(APPEARANCE_CACHE, JSON.stringify({ vars: a.vars, attrs: a.attrs, paint: a.paint }))
  } catch {
    // Storage full or blocked - the next load just flashes once.
  }
}

/** Runs at document_start, before YouTube has painted anything. */
export function paintEarly() {
  const cached = readCache()
  if (cached) document.documentElement.style.setProperty('--df-paint', cached.paint)
}

// ---- Normal YouTube, for one tab ----

const NORMAL_TAB = 'dumbify:normal-youtube'

/** Leaves this tab to YouTube until the reader comes back or closes it. */
export function useNormalYouTube() {
  try {
    sessionStorage.setItem(NORMAL_TAB, '1')
  } catch {
    showToast('Couldn’t switch this tab. Turn Dumbify off from the toolbar instead.')
    return
  }
  location.reload()
}

/** True in a tab left to YouTube, which then gets a button back and nothing else. */
export function leftToYouTube(): boolean {
  try {
    if (!sessionStorage.getItem(NORMAL_TAB)) return false
  } catch {
    return false
  }
  document.documentElement.classList.add('df-failed')
  const back = h('button', { class: 'df-return', type: 'button', text: 'Back to Dumbify', onclick: () => {
    sessionStorage.removeItem(NORMAL_TAB)
    location.reload()
  } })
  if (document.body) document.body.append(back)
  else document.addEventListener('DOMContentLoaded', () => document.body.append(back))
  return true
}

// ---- Applying settings ----

function apply() {
  // A drawer left open when the sidebar stops being one would leave the page inert.
  if (isDrawerOpen() && !drawerLayout()) closeDrawer()
  appearance = computeAppearance(settings, systemPrefersDark())
  applyAppearance(root, appearance)
  document.documentElement.style.setProperty('--df-paint', appearance.paint)
  writeCache(appearance)
  void wallpaper?.sync(settings, appearance.wallpaper, !settings.wallpaperAnimate || prefersReducedMotion())
  for (const cb of listeners) cb(settings, appearance)
}

// ---- Mount ----

export function mountUI() {
  document.documentElement.style.overflow = 'hidden'
  document.documentElement.style.overscrollBehaviorY = 'none'
  document.body.style.overflow = 'hidden'
  document.body.style.overscrollBehaviorY = 'none'

  // Our words are English, whatever language and direction YouTube's page is in.
  root = h('div', { id: 'dumbify-root', dir: 'ltr', lang: 'en' })
  // Inline and !important: the stylesheet hides <body> with !important, and nothing
  // YouTube ships may pull the reading view out of its place over the page.
  root.style.setProperty('position', 'fixed', 'important')
  root.style.setProperty('inset', '0', 'important')
  root.style.setProperty('z-index', '2147483647', 'important')
  root.style.setProperty('visibility', 'visible', 'important')

  applyAppearance(root, readCache() ?? appearance)

  const backdrop = h('div', { class: 'df-backdrop', 'aria-hidden': 'true' }, h('div', { class: 'df-wall-fade' }))
  layout = h('div', { class: 'df-layout' })
  sidebar = h('aside', { class: 'df-sidebar', 'aria-label': 'Dumbify navigation' })
  main = h('main', { class: 'df-main' })
  sheet = h('div', { class: 'df-sheet' })
  topbar = h('header', { class: 'df-topbar' })
  const cover = h('div', { class: 'df-cover', 'aria-hidden': 'true' })
  content = h('div', { id: 'dumbify-content' })
  const scrim = h('div', { class: 'df-scrim', onclick: () => closeDrawer() })

  const skip = h('button', { class: 'df-btn df-skip', type: 'button', text: 'Skip to content', onclick: () => {
    content.tabIndex = -1
    ;(content.querySelector<HTMLElement>('a.df-item-row') ?? content).focus()
  } })

  sheet.append(skip, topbar, cover, content)
  main.append(sheet)
  // The scrim shares .df-layout's stacking context with the drawer, beneath it.
  layout.append(scrim, sidebar, main)
  // Here from the start: most screen readers don't read a status that arrives with its text.
  toasts = h('div', { role: 'status' })
  root.append(backdrop, layout, toasts)
  document.body.appendChild(root)

  // The document is locked, so Space, Page Down and the arrows need the sheet focused. Once
  // only: a click on the page should not take focus from the player later.
  if (document.activeElement === document.body) {
    sheet.tabIndex = -1
    sheet.focus()
    sheet.addEventListener('blur', () => sheet.removeAttribute('tabindex'), { once: true })
  }

  sheet.addEventListener('scroll', () => {
    root.classList.toggle('df-scrolled', sheet.scrollTop > 2)
  }, { passive: true })

  wallpaper = new WallpaperLayer({ window: backdrop, cover }, getWallpaper)

  const adopt = (s: DumbifySettings) => {
    settings = s
    loaded = true
    apply()
  }
  getSettings().then(adopt)
  onSettingsChange(adopt)
  // Bytes stored again under the id on screen (a restored backup) or deleted from under
  // it: look again. A new upload has a new id, and arrives with the settings naming it.
  onUploadChange((id) => {
    if (settings.wallpaper.source === 'upload' && settings.wallpaper.uploadId === id) wallpaper?.reload()
  })
  onSystemSchemeChange(() => { if (settings.mode === 'auto') apply() })
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => apply())

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer()
  })
  window.matchMedia('(max-width: 860px)').addEventListener('change', () => {
    if (isDrawerOpen() && !drawerLayout()) closeDrawer()
  })
}

// Full teardown, used as the failure path in content.iife.ts: mountUI locks scrolling and
// repaints the page background, so removing the root alone would leave YouTube
// unscrollable underneath.
export function unmountUI() {
  wallpaper?.destroy()
  wallpaper = null
  root?.remove()
  for (const node of [document.documentElement, document.body]) {
    node.style.overflow = ''
    node.style.overscrollBehaviorY = ''
  }
  document.documentElement.style.removeProperty('--df-paint')
}

// ---- Drawer ----

function drawerButton(): HTMLElement | null {
  return topbar.querySelector<HTMLElement>('.df-drawer-btn')
}

/** Whether the sidebar is a drawer at all: hidden, or a window too narrow for it. */
function drawerLayout(): boolean {
  return settings.sidebar === 'hidden' || window.matchMedia('(max-width: 860px)').matches
}

export function openDrawer() {
  root.classList.add('df-drawer-open')
  // Modal while open, like the scrim says: Tab stays in the drawer, and nothing behind it
  // can be reached until it closes.
  main.inert = true
  drawerButton()?.setAttribute('aria-expanded', 'true')
  // After the visibility flip, or the link is not yet focusable.
  requestAnimationFrame(() => sidebar.querySelector<HTMLElement>('.df-nav-link')?.focus())
}

export function closeDrawer() {
  if (!isDrawerOpen()) return
  root.classList.remove('df-drawer-open')
  main.inert = false
  const btn = drawerButton()
  btn?.setAttribute('aria-expanded', 'false')
  // Focus inside a drawer that is sliding away would be lost with it.
  if (sidebar.contains(document.activeElement)) btn?.focus()
}

export function isDrawerOpen(): boolean {
  return root.classList.contains('df-drawer-open')
}

// ---- Shared bits of page ----

let toasts: HTMLElement
let toastTimer: number | null = null

/** A brief message at the bottom of the window. One that offers an Undo stays longer. */
export function showToast(message: string, undo?: () => void) {
  const t = h('div', { class: 'df-toast' }, message,
    undo ? h('button', { class: 'df-toast-action', type: 'button', text: 'Undo', onclick: () => { t.remove(); undo() } }) : null)
  toasts.replaceChildren(t)
  if (toastTimer !== null) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => t.remove(), undo ? 8000 : 2600)
}

/** A centred state with an icon: nothing found, nothing here, and so on. */
export function emptyState(iconName: IconName, title: string, detail = ''): HTMLElement {
  return h('div', { class: 'df-empty' },
    icon(iconName),
    h('div', { class: 'df-empty-title', text: title }),
    detail ? h('div', { text: detail }) : null,
  )
}

/** The request failed, which is not the same as having nothing to show. */
export function failedState(retry: () => void): HTMLElement {
  const el = emptyState('info', 'Couldn’t load this', 'Check your connection, then try again.')
  el.append(h('button', { class: 'df-btn', type: 'button', onclick: retry }, 'Try again'))
  return el
}

export function renderNotFound(detail?: string) {
  content.appendChild(h('div', { class: 'df-404' },
    h('div', { class: 'df-page-icon' }, icon('search')),
    h('p', { class: 'df-404-msg', text: 'This page doesn’t exist.' }),
    detail ? h('p', { class: 'df-404-detail', text: detail }) : null,
    h('a', { class: 'df-btn', href: '/' }, icon('home'), 'Back to home'),
  ))
}

/** A real YouTube page - a post, a clip, account settings - that Dumbify doesn't draw. */
export function renderNoView() {
  content.append(h('div', { class: 'df-404' },
    h('div', { class: 'df-page-icon' }, icon('info')),
    h('p', { class: 'df-404-msg', text: 'Dumbify has no view for this page' }),
    h('button', { class: 'df-btn df-btn-primary', type: 'button', onclick: useNormalYouTube }, 'Open it in normal YouTube'),
    h('a', { class: 'df-btn', href: '/' }, icon('home'), 'Home'),
  ))
}

// Signed-out gate: replaces the layout, since none of the features can render anything
// useful without a session. The wallpaper stays - it is the reader's, not YouTube's.
export function renderSignedOut() {
  layout.remove()
  // The player is hidden, not gone: no sound with nothing on screen to stop it. A video
  // wallpaper may play on.
  const pause = (v: EventTarget | null) => { if (v instanceof HTMLVideoElement && !root.contains(v)) v.pause() }
  document.querySelectorAll('video').forEach(pause)
  document.addEventListener('play', (e) => pause(e.target), true)
  root.appendChild(h('div', { class: 'df-signin' },
    h('div', { class: 'df-page-icon' }, icon('user')),
    h('p', { class: 'df-signin-msg', text: 'Sign in to YouTube to use Dumbify.' }),
    h('p', { class: 'df-404-detail', text: 'Dumbify shows your own subscriptions, history and playlists, so it needs your YouTube session.' }),
    h('a', {
      class: 'df-btn df-btn-primary',
      href: `https://accounts.google.com/ServiceLogin?service=youtube&continue=${encodeURIComponent(location.href)}`,
    }, 'Sign in'),
    h('button', { class: 'df-btn', type: 'button', onclick: useNormalYouTube }, 'Use normal YouTube'),
  ))
}
