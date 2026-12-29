// Builds the Chrome Web Store / Edge / AMO listing images into store/:
//   npm run build && npm run store:shots [-- outdir]
// Captures the built extension at 2x, then puts each capture in a window on a plain page, under one line of text.
// Store sizes: screenshots 1280x800, small promo tile 440x280, marquee 1400x560.
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch } from './harness.mjs'
import { commentsPage, watchPage } from './fixtures.mjs'
import { DEFAULT_SETTINGS } from '../../src/core/settings.ts'

const out = resolve(process.argv[2] ?? 'store')
mkdirSync(out, { recursive: true })
const light = { ...DEFAULT_SETTINGS, mode: 'light' }
const dark = { ...DEFAULT_SETTINGS, mode: 'dark' }
const base64 = (path) => readFileSync(path).toString('base64')

// The video in the player: a drawn dovetail joint, in place of the fixture's empty screen.
const VIDEO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="w" x2="0" y2="1"><stop stop-color="#e9c591"/><stop offset="1" stop-color="#cf9f63"/></linearGradient>
  <linearGradient id="d" x2="0" y2="1"><stop stop-color="#9a5f38"/><stop offset="1" stop-color="#6f4024"/></linearGradient></defs>
  <rect width="1600" height="900" fill="#2c3a38"/><rect y="700" width="1600" height="200" fill="#22302e"/>
  <rect x="700" y="210" width="640" height="490" fill="url(#d)"/>
  <path fill="url(#w)" d="M260 210H700V270L920 230V390L700 350V560L920 520V680L700 640V700H260Z"/>
  <g fill="none" stroke-width="4"><path stroke="#b98a50" d="M260 310C420 290 560 330 880 308M260 455C420 435 540 475 690 455M260 600C420 620 600 580 880 603"/>
  <path stroke="#5d341c" d="M960 310C1080 290 1200 330 1340 308M730 455C960 435 1180 475 1340 452M960 600C1080 620 1210 580 1340 602"/></g></svg>`
const COMMENTS = [
  { id: 'a', author: '@MaraLindqvist', text: 'Beautifully explained. This is the one that finally made it click for me.' },
  { id: 'b', author: '@tomás', text: 'No music, no jump cuts, just the work. More of this please.' },
  { id: 'c', author: '@PriyaK', text: 'Watched this twice. Going to try it myself this weekend.' },
]

const h = await launch({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
await h.context.route('**/youtubei/**', (r) => r.fulfill({ json: commentsPage(COMMENTS) }))
await h.context.route('**/watch?*', (r) => r.fulfill({
  contentType: 'text/html',
  body: watchPage().replace(/background: radial-gradient.*?72%\)/, `background: url(data:image/svg+xml;base64,${Buffer.from(VIDEO).toString('base64')}) center / cover`),
}))

const raw = {}
async function grab(page, name, width, height, ready, { wait = 1200, ...opts } = {}) {
  await page.setViewportSize({ width, height })
  await page.waitForSelector(ready)
  await page.waitForTimeout(wait)
  if (name === 'watch') await page.evaluate(() => document.activeElement.blur()) // the player's focus ring
  raw[name] = `data:image/png;base64,${(await page.screenshot(opts)).toString('base64')}`
}
async function capture(name, settings, path, width, height, ready = '.df-item-row:not(.df-skeleton)', opts) {
  await h.setSettings(settings)
  const page = await h.youtube(path)
  await grab(page, name, width, height, ready, opts)
  await page.close()
}

const CSS = `
@font-face { font-family: 'Inter Tight'; font-weight: 400 600; src: url(data:font/woff2;base64,${base64('docs/site/demo/fonts/inter-tight-400-latin.woff2')}) format('woff2') }
* { box-sizing: border-box; margin: 0 }
body { height: 100vh; background: #e9e5da; color: #2b2925; overflow: hidden; font-family: 'Inter Tight', system-ui, sans-serif; -webkit-font-smoothing: antialiased }
h1 { position: absolute; top: 40px; width: 100%; text-align: center; font-size: 44px; font-weight: 500; line-height: 1.2; letter-spacing: -.02em }
.win { position: absolute; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px rgb(0 0 0 / .14), 0 24px 50px -20px rgb(0 0 0 / .3) }
.win img { display: block; width: 100% }
.bar { height: 30px; display: flex; align-items: center; justify-content: center; font-size: 13px; background: #efece4; color: #4a4740 }
.bar.dark { background: #1d1c1a; color: #b9b5ab }
.bar i { position: absolute; left: 14px; width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; box-shadow: 18px 0 #febc2e, 36px 0 #28c840 }
.name { position: absolute; display: flex; align-items: center; font-weight: 500; letter-spacing: -.035em }
.name img { border-radius: 22% }
`
const win = (name, style, { bar = '', title = 'Dumbify' } = {}) =>
  `<div class="win" style="${style}"><div class="bar ${bar}"><i></i>${title}</div><img src="${raw[name]}"></div>`
const full = 'left: 115px; top: 124px; width: 1050px'
const night = { bar: 'dark' }

async function render(name, body, width = 1280, height = 800) {
  // A page each, given time to draw: a capture too soon after a resize repeats part of the picture.
  const page = await h.context.newPage()
  await page.setViewportSize({ width, height })
  await page.setContent(`<style>${CSS}</style>${body}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(out, `${name}.png`), scale: 'css' })
  await page.close()
  console.log('saved', name)
}
const slide = (name, text, body) => render(name, `<h1>${text}</h1>${body}`)

try {
  await capture('light', light, '/', 900, 590)
  await capture('dark', dark, '/', 900, 590)
  await capture('home', light, '/', 1050, 590)
  await capture('minimal', { ...light, level: 'minimal' }, '/', 1050, 590, '.df-search-input')
  // The player takes a few seconds to move into the page.
  await capture('watch', { ...dark, watchLayout: 'split' }, '/watch?v=vid00000000', 1180, 663, '.df-watch-side .df-comment', { wait: 4000 })

  await h.setSettings(light)
  const options = await h.options()
  await grab(options, 'settings', 1180, 663, '.looks')
  await options.setViewportSize({ width: 1120, height: 629 })
  await options.click('a[href="#about"]')
  await grab(options, 'about', 1120, 629, '.looks')
  await grab(await h.popup(), 'popup', 348, 100, '.pop-header', { fullPage: true }) // fullPage then fits the content

  await slide('1-cover', 'Make YouTube whatever you want',
    win('dark', 'right: 115px; top: 124px; width: 800px', night) + win('light', 'left: 115px; top: 190px; width: 800px'))
  await slide('2-home', 'Just titles. No thumbnails.', win('home', full))
  await slide('3-minimal', 'Minimal view: just a search box', win('minimal', full))
  await slide('4-watch', 'A quieter place to watch', win('watch', full, night))
  await slide('5-private', 'Private. No trackers. No ads. Free.', win('about', full, { title: 'Dumbify settings' }))
  await slide('6-settings', 'Change how everything looks', win('settings', full, { title: 'Dumbify settings' }))
  await slide('7-popup', 'Quick changes from the toolbar', win('home', full)
    + `<div class="win" style="right: 125px; top: 170px; width: 340px"><img src="${raw.popup}"></div>`)

  const name = (style, size) => `<div class="name" style="${style}; font-size: ${size}px; gap: ${size * 0.3}px">
    <img src="data:image/png;base64,${base64('assets/icon-master.png')}" height="${size * 1.1}">Dumbify</div>`
  // zoom shrinks the title bar along with the window.
  await render('promo-small-440x280', name('left: 0; right: 0; top: 26px; justify-content: center', 34)
    + win('light', 'zoom: .45; left: 89px; top: 200px; width: 800px'), 440, 280)
  await render('promo-marquee-1400x560', name('left: 80px; top: 200px', 68)
    + '<p style="position: absolute; left: 80px; top: 300px; font-size: 25px; line-height: 1.4">Make YouTube whatever you want.<br>Private. No trackers. No ads. Free.</p>'
    + win('light', 'left: 540px; top: 60px; width: 800px'), 1400, 560)

  console.log('page errors:', h.errors)
} finally {
  await h.close()
}
