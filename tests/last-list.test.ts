import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { saveList, savedList } from '../src/core/last-list.ts'

let type = 'back_forward'
let stored: string | null = null
const at = { pathname: '/', search: '' }
Object.assign(globalThis, {
  window: {},
  location: at,
  chrome: { runtime: { getManifest: () => ({ version: '1' }) } },
  sessionStorage: { getItem: () => stored, setItem: (_: string, v: string) => { stored = v } },
})
performance.getEntriesByType = (() => [{ type }]) as never

const list = (title = '') => ({ page: { videos: [], token: null, title }, view: '', open: [], scroll: 40 })
beforeEach(() => { type = 'back_forward'; stored = null; at.pathname = '/' })

test('a list comes back only on Back or Forward, at its own address, to its own account', () => {
  saveList('me', list())
  assert.equal(savedList('me')?.scroll, 40)
  assert.equal(savedList('someone else'), null)
  assert.equal(savedList(null), null)
  at.pathname = '/feed/history'
  assert.equal(savedList('me'), null)
  at.pathname = '/'
  type = 'navigate'
  assert.equal(savedList('me'), null)
})

test('an old list and unreadable storage both mean a normal load', (t) => {
  saveList('me', list())
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 7 * 60 * 60 * 1000 })
  assert.equal(savedList('me'), null)
  stored = '{nonsense'
  assert.equal(savedList('me'), null)
})

test('the oldest lists make room for new ones', () => {
  for (const path of ['/a', '/b', '/c']) {
    at.pathname = path
    saveList('me', list('x'.repeat(200_000)))
  }
  assert.ok(stored!.length <= 500_000)
  assert.ok(savedList('me'))
  at.pathname = '/a'
  assert.equal(savedList('me'), null)
})

test('a list too long to keep leaves the others alone', () => {
  saveList('me', list())
  at.pathname = '/long'
  saveList('me', list('x'.repeat(500_000)))
  assert.equal(savedList('me'), null)
  at.pathname = '/'
  assert.ok(savedList('me'))
})
