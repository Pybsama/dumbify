// Builds the Chrome Web Store / Edge / AMO listing images into store/:
//   npm run build && npm run store:shots [-- outdir]
// Captures the built extension at 2x, then puts each capture in a window on a plain page, under one line of text.
// Store sizes: screenshots 1280x800, small promo tile 440x280, marquee 1400x560.
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch } from './harness.mjs'
import { homePage, watchPage } from './fixtures.mjs'
import { LOOKS, lookPatch } from '../../src/core/looks.ts'
import { DEFAULT_SETTINGS } from '../../src/core/settings.ts'

const out = resolve(process.argv[2] ?? 'store')
mkdirSync(out, { recursive: true })
const light = { ...DEFAULT_SETTINGS, mode: 'light' }
const dark = { ...DEFAULT_SETTINGS, mode: 'dark' }
const base64 = (path) => readFileSync(path).toString('base64')

// Real videos from open projects and public bodies, as YouTube listed them on 29 December 2026.
const VIDEOS = [
  ['YE7VzlLtp-4', 'Big Buck Bunny', 'Blender', 'UCSMOQeBJ2RAnuFungnQOxLg', '9M views', '18 years ago', '9:57'],
  ['_T8cn2J13-4', 'How We Are Going to the Moon - 4K', 'NASA', 'UCLA_DiR1FfKNvjuUpBHmylQ', '11M views', '7 years ago', '5:31'],
  ['WhWc3b3KhnY', 'Spring - Blender Open Movie', 'Blender Studio', 'UCz75RVbH8q2jdBJ4SnwuZZQ', '11M views', '7 years ago', '7:45'],
  ['iTHUUjTA-LI', 'Seeing Earth as Only NASA Can', 'NASA', 'UCLA_DiR1FfKNvjuUpBHmylQ', '1M views', '1 year ago', '1:24'],
  ['xAcTmDO6NTI', 'Lecture 1: Introduction to CS and Programming Using Python', 'MIT OpenCourseWare', 'UCEBb1b_L6zDS3xTUrIALZOw', '2.6M views', '2 years ago', '1:03:30'],
].map(([id, title, channel, channelId, views, published, duration]) => ({ id, title, channel, channelId, views, published, duration }))
// A frame of the film, (c) 2008 Blender Foundation / www.bigbuckbunny.org, CC BY 3.0. Fetched, to keep it out of the repo.
const frame = await fetch('https://i.ytimg.com/vi/aqz-KE-bpKQ/maxres1.jpg')
if (!frame.ok) throw new Error(`no video frame: ${frame.status}`)
const still = Buffer.from(await frame.arrayBuffer()).toString('base64')

const h = await launch({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
await h.context.route('https://www.youtube.com/', (r) => r.fulfill({ contentType: 'text/html', body: homePage(VIDEOS) }))
await h.context.route('**/watch?*', (r) => r.fulfill({
  contentType: 'text/html',
  body: watchPage(VIDEOS[0]).replace('1204331', '9070967').replace('2026-09-21', '2008-05-29')
    .replace('Six joints, no nails, no glue.', 'Support Blender and open movie productions at https://studio.blender.org')
    .replace(/background: radial-gradient.*?72%\)/, `background: url(data:image/jpeg;base64,${still}) center / cover`),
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
p { position: absolute; font-size: 25px; line-height: 1.4 }
.win { position: absolute; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px rgb(0 0 0 / .14), 0 24px 50px -20px rgb(0 0 0 / .3) }
.win img { display: block; width: 100% }
.bar { height: 30px; display: flex; align-items: center; justify-content: center; font-size: 13px; background: #efece4; color: #4a4740 }
.bar b { font-size: 17px; font-weight: 500 }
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
  await capture('minimal', { ...light, level: 'minimal' }, '/', 900, 590, '.df-search-input')
  // The player takes a few seconds to move into the page.
  await capture('watch', light, '/watch?v=YE7VzlLtp-4', 1050, 590, '.df-watch-title', { wait: 4000 })
  const library = { ...light, ...lookPatch(LOOKS.find((l) => l.id === 'library'), light), density: 'comfortable' }
  await capture('library', library, '/', 1050, 590)
  await grab(await h.popup(), 'popup', 348, 100, '.pop-header', { fullPage: true }) // fullPage then fits the content

  await slide('1-cover', 'Make YouTube whatever you want',
    win('dark', 'right: 115px; top: 124px; width: 800px', night) + win('light', 'left: 115px; top: 190px; width: 800px'))
  await slide('2-modes', 'Choose between two modes', win('light', 'left: 50px; top: 124px; width: 740px', { title: '<b>Calm</b>' })
    + win('minimal', 'right: 50px; top: 306px; width: 620px', { title: '<b>Minimal</b>' }))
  await slide('3-watch', 'Just the video you came for', win('watch', full))
  await slide('4-customize', 'Infinitely customizable', win('library', full)
    + `<div class="win" style="right: 125px; top: 170px; width: 340px"><img src="${raw.popup}"></div>`)
  await slide('5-private', 'Completely private, completely free',
    `<p style="top: 108px; width: 100%; text-align: center">Dumbify has no ads, no trackers and no account.<br>Your settings stay on your device.</p>
    ${win('dark', 'left: 115px; top: 220px; width: 1050px', night)}`)

  const name = (style, size) => `<div class="name" style="${style}; font-size: ${size}px; gap: ${size * 0.3}px">
    <img src="data:image/png;base64,${base64('assets/icon-master.png')}" height="${size * 1.1}">Dumbify</div>`
  // zoom shrinks the title bar along with the window.
  await render('promo-small-440x280', name('left: 0; right: 0; top: 26px; justify-content: center', 34)
    + win('light', 'zoom: .45; left: 89px; top: 200px; width: 800px'), 440, 280)
  await render('promo-marquee-1400x560', name('left: 80px; top: 200px', 68)
    + '<p style="left: 80px; top: 300px">Make YouTube whatever you want.<br>Completely private, completely free.</p>'
    + win('light', 'left: 540px; top: 60px; width: 800px'), 1400, 560)

  console.log('page errors:', h.errors)
} finally {
  await h.close()
}
