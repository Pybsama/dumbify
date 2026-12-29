// Stand-in youtube.com pages for the end-to-end tests: just enough of the real page
// shape (ytcfg, ytInitialData, ytInitialPlayerResponse, a player element) for the
// content script to render its reading view. No request ever leaves the machine.

const CHANNELS = [
  ['Workshop Notes', 'UCworkshopnotes000000001'],
  ['City Lines', 'UCcitylines0000000000002'],
  ['Deep Field', 'UCdeepfield0000000000003'],
  ['The Kitchen Lab', 'UCkitchenlab000000000004'],
  ['Late Bloomer', 'UClatebloomer00000000005'],
  ['Proof by Example', 'UCproofbyexample0000006'],
  ['Coastline', 'UCcoastline0000000000007'],
]

const TITLES = [
  'The quiet genius of Japanese joinery',
  'Why cities are rediscovering the tram',
  'A slow tour of the Milky Way, in true scale',
  'How sourdough actually works',
  'Learning the cello at 40: one year in',
  'The mathematics of paper folding',
  'What the tide tables don’t tell you',
  'Restoring a 1960s typewriter, start to finish',
  'The hidden logic of airport layouts',
  'Building a dry stone wall by hand',
  'How lighthouses were lit before electricity',
  'An hour in a Norwegian fjord, no narration',
  'The engineering behind a violin bridge',
  'Why old maps got the coastline wrong',
  'Fermenting hot sauce: a beginner’s guide',
  'Watching glass get blown, up close',
  'The long history of the humble pencil',
  'Night train from Vienna to Venice',
]

const WHEN = ['2 hours ago', '5 hours ago', '1 day ago', '1 day ago', '3 days ago', '5 days ago', '1 week ago', '2 weeks ago', '3 weeks ago', '1 month ago', '2 months ago', '8 months ago']

export function videoId(i) {
  return `vid${String(i).padStart(8, '0')}`
}

export function sampleVideos(n = 18) {
  return Array.from({ length: n }, (_, i) => {
    const [channel, channelId] = CHANNELS[i % CHANNELS.length]
    const live = i === 2
    return {
      id: videoId(i),
      title: TITLES[i % TITLES.length],
      channel,
      channelId,
      views: live ? '12K watching' : `${(((i * 7919) % 900) + 12) / 10}K views`.replace('.0K', 'K'),
      published: live ? '' : WHEN[i % WHEN.length],
      duration: live ? '' : `${(i * 7) % 50 + 3}:${String((i * 13) % 60).padStart(2, '0')}`,
      live,
    }
  })
}

function videoRenderer(v) {
  const r = {
    videoId: v.id,
    title: { runs: [{ text: v.title }] },
    ownerText: { runs: [{ text: v.channel, navigationEndpoint: { browseEndpoint: { browseId: v.channelId } } }] },
    viewCountText: { simpleText: v.views },
  }
  if (v.published) r.publishedTimeText = { simpleText: v.published }
  if (v.startTime) r.upcomingEventData = { startTime: String(v.startTime) }
  if (v.progress) r.thumbnailOverlays = [{ thumbnailOverlayResumePlaybackRenderer: { percentDurationWatched: v.progress } }]
  if (v.duration) r.lengthText = { simpleText: v.duration }
  if (v.live) r.badges = [{ metadataBadgeRenderer: { style: 'BADGE_STYLE_TYPE_LIVE_NOW', label: 'LIVE' } }]
  return r
}

const YTCFG = {
  INNERTUBE_API_KEY: 'e2e-test-key',
  LOGGED_IN: true,
  DATASYNC_ID: 'user-1||',
  INNERTUBE_CLIENT_NAME: 'WEB',
  INNERTUBE_CLIENT_VERSION: '2.20260901.00.00',
  INNERTUBE_CONTEXT: { client: { clientName: 'WEB', clientVersion: '2.20260901.00.00', hl: 'en', gl: 'US' } },
}

function page({ title = 'YouTube', initialData, playerResponse, body = '' }) {
  const scripts = [
    `<script>var ytcfg = { data_: {}, set: function (o) { Object.assign(this.data_, o) } }; ytcfg.set(${JSON.stringify(YTCFG)});</script>`,
  ]
  if (initialData) scripts.push(`<script>var ytInitialData = ${JSON.stringify(initialData)};</script>`)
  if (playerResponse) scripts.push(`<script>var ytInitialPlayerResponse = ${JSON.stringify(playerResponse)};</script>`)
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>${scripts.join('\n')}</head><body><ytd-app>${body}</ytd-app></body></html>`
}

function feedItems(videos, token) {
  const items = videos.map((v) => ({ richItemRenderer: { content: { videoRenderer: videoRenderer(v) } } }))
  if (token) items.push({ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token } } } })
  return items
}

export function homePage(videos = sampleVideos(), token) {
  return page({
    initialData: {
      contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { selected: true, content: { richGridRenderer: {
        contents: feedItems(videos, token),
      } } } }] } },
    },
  })
}

// The chips above a channel's videos, trimmed from a live page (29 Dec 2026, signed out).
// Their words are translated; their order is not.
const sortChip = (text, token) => ({ chipViewModel: { text, selected: text === 'Latest', tapCommand: { innertubeCommand: {
  continuationCommand: { token, request: 'CONTINUATION_REQUEST_TYPE_BROWSE' },
} } } })

export function channelPage(videos = sampleVideos(), { token, chips = true } = {}) {
  const [title, externalId] = CHANNELS[0]
  const channelIds = [externalId]
  return page({
    initialData: {
      metadata: { channelMetadataRenderer: { title, externalId, description: 'Slow, careful woodworking.' } },
      header: { subscribeButtonRenderer: {
        subscribed: true,
        onSubscribeEndpoints: [{ subscribeEndpoint: { channelIds, params: 'sub' } }],
        onUnsubscribeEndpoints: [{ unsubscribeEndpoint: { channelIds, params: 'unsub' } }],
      } },
      contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { selected: true, content: { richGridRenderer: {
        contents: feedItems(videos, token),
        ...(chips ? { header: { chipBarViewModel: { chips: [sortChip('Latest', 'latest'), sortChip('Popular', 'popular'), sortChip('Oldest', 'oldest')] } } } : {}),
      } } } }] } },
    },
  })
}

export function playlistPage(title = 'Evening watching', videos = sampleVideos(6), token) {
  return page({
    initialData: {
      metadata: { playlistMetadataRenderer: { title } },
      contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { selected: true, content: { sectionListRenderer: { contents: [{
        itemSectionRenderer: { contents: feedItems(videos, token) },
      }] } } } }] } },
    },
  })
}

/** What following a chip returns: the chips again, then the videos in place of the old ones. */
export function reloadedFeed(videos, token) {
  return { onResponseReceivedActions: [
    { reloadContinuationItemsCommand: { slot: 'RELOAD_CONTINUATION_SLOT_HEADER', continuationItems: [{ chipBarViewModel: { chips: [] } }] } },
    { reloadContinuationItemsCommand: { slot: 'RELOAD_CONTINUATION_SLOT_BODY', continuationItems: feedItems(videos, token) } },
  ] }
}

export function subscriptionsPage(videos = sampleVideos(), token) {
  return homePage(videos, token)
}

export function feedContinuation(videos, token) {
  return { onResponseReceivedEndpoints: [{ appendContinuationItemsAction: { continuationItems: feedItems(videos, token) } }] }
}

export function searchContinuation(videos, token) {
  const items = [{ itemSectionRenderer: { contents: videos.map((v) => ({ videoRenderer: videoRenderer(v) })) } }]
  if (token) items.push(feedItems([], token)[0])
  return { onResponseReceivedCommands: [{ appendContinuationItemsAction: { continuationItems: items } }] }
}

export function historyPage(videos = sampleVideos(12)) {
  const shorts = (n, from) => ({
    reelShelfRenderer: {
      items: Array.from({ length: n }, (_, k) => ({
        reelItemRenderer: { videoId: `short${String(from + k).padStart(6, '0')}`, headline: { simpleText: `A short, number ${from + k}` } },
      })),
    },
  })
  const section = (label, items) => ({
    itemSectionRenderer: {
      header: { itemSectionHeaderRenderer: { title: { simpleText: label } } },
      contents: items,
    },
  })
  return page({
    initialData: {
      contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { selected: true, content: { sectionListRenderer: { contents: [
        section('Today', [
          { videoRenderer: videoRenderer(videos[0]) },
          shorts(3, 1),
          { videoRenderer: videoRenderer(videos[1]) },
          { videoRenderer: videoRenderer(videos[3]) },
        ]),
        section('Yesterday', videos.slice(4, 8).map((v) => ({ videoRenderer: videoRenderer(v) }))),
        section('Sep 18, 2026', videos.slice(8, 12).map((v) => ({ videoRenderer: videoRenderer(v) }))),
      ] } } } }] } },
    },
  })
}

const continuation = (token) => ({ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token } } } })

/** YouTube's answer for one page of comments. Each is { id, text, author?, replies?, runs? }; replies come as `reply`. */
export function commentsPage(comments, { token, reply = false } = {}) {
  const items = comments.map((c) => {
    const view = { commentViewModel: { commentKey: `key-${c.id}`, toolbarSurfaceKey: `tools-${c.id}` } }
    if (reply) return view
    return { commentThreadRenderer: {
      commentViewModel: view,
      ...(c.replies ? { replies: { commentRepliesRenderer: { contents: [continuation(`replies-${c.id}`)] } } } : {}),
    } }
  })
  if (token) items.push(continuation(token))
  return {
    createCommentParams: 'create',
    onResponseReceivedEndpoints: [{ appendContinuationItemsAction: { continuationItems: items } }],
    frameworkUpdates: { entityBatchUpdate: { mutations: comments.flatMap((c) => [
      { entityKey: `key-${c.id}`, payload: { commentEntityPayload: {
        properties: { commentId: c.id, content: { content: c.text, commandRuns: c.runs }, publishedTime: '1 day ago' },
        author: { displayName: c.author ?? '@someone' },
        toolbar: { replyCount: String(c.replies ?? ''), likeCountLiked: '1', likeCountNotliked: '' },
      } } },
      { entityKey: `tools-${c.id}`, payload: { engagementToolbarSurfaceEntityPayload: {
        likeCommand: { innertubeCommand: { performCommentActionEndpoint: { action: `like-${c.id}` } } },
        replyCommand: { innertubeCommand: { createCommentReplyEndpoint: { createReplyParams: `reply-${c.id}` } } },
      } } },
    ]) } },
  }
}

// The watch page's own playlist panel, cut down from live pages (a mix and a 446-video
// playlist opened at 151, signed out, December 2026).
export function playlistPanel({ videos, title = 'Joinery', before = 0, current = 0, total = videos.length, endless = false, token }) {
  return {
    title,
    contents: videos.map((v, i) => ({ playlistPanelVideoRenderer: {
      title: { accessibility: { accessibilityData: { label: v.title } }, simpleText: v.title },
      lengthText: { simpleText: v.duration },
      indexText: { simpleText: i === current ? '▶' : String(before + i + 1) },
      selected: i === current,
      videoId: v.id,
      shortBylineText: { runs: [{ text: v.channel, navigationEndpoint: { browseEndpoint: { browseId: v.channelId } } }] },
    } })),
    currentIndex: before + current,
    localCurrentIndex: current,
    isInfinite: endless,
    // A mix has neither a total nor a continuation.
    ...(endless ? {} : { totalVideos: total }),
    ...(token ? { continuations: [{ nextContinuationData: { continuation: token } }] } : {}),
  }
}

export function watchPage(v = sampleVideos()[0], { playability = { status: 'OK' }, panel, player = true, details = true } = {}) {
  const description = 'Six joints, no nails, no glue.\n\nIn this video we cut a kanawa tsugi by hand and look at why it holds.\n\nChapters\n0:00 Intro\n2:10 Marking out\n9:45 Cutting\n15:30 The reveal\n\nPlans (https://example.com/plans?a=1&b=2). Not links: 16:9:1, 7:75, javascript:alert(1), <b>bold</b>'
  return page({
    title: `${v.title} - YouTube`,
    playerResponse: {
      playabilityStatus: playability,
      videoDetails: !details ? undefined : {
        videoId: v.id, title: v.title, author: v.channel, channelId: v.channelId,
        viewCount: '1204331', lengthSeconds: '1122', shortDescription: description, isLive: false,
      },
      microformat: { playerMicroformatRenderer: { publishDate: '2026-09-21T08:00:00-07:00' } },
    },
    initialData: {
      contents: { twoColumnWatchNextResults: { results: { results: { contents: [] } }, ...(panel ? { playlist: { playlist: panel } } : {}) } },
      engagementPanels: [{ itemSectionRenderer: { header: { commentsHeaderRenderer: {} }, contents: [continuation('comments')] } }],
    },
    // A player shaped like YouTube's: #movie_player with a <video> inside it, painted so a
    // screenshot shows where it went.
    body: !player ? '' : `<div id="player"><div id="movie_player" class="html5-video-player" tabindex="-1" style="background: radial-gradient(circle at 30% 35%, #4a5160, #0d0e11 72%)"><video style="width:100%;height:100%"></video></div></div>`,
  })
}

function channelRenderer(name, id, subs, videos, description, verified = false) {
  return {
    channelRenderer: {
      channelId: id,
      title: { simpleText: name },
      navigationEndpoint: { browseEndpoint: { browseId: id, canonicalBaseUrl: `/@${name.replace(/\s+/g, '')}` } },
      subscriberCountText: { simpleText: subs },
      videoCountText: { simpleText: videos },
      descriptionSnippet: { runs: [{ text: description }] },
      ownerBadges: verified ? [{ metadataBadgeRenderer: { tooltip: 'Verified' } }] : [],
    },
  }
}

export function searchPage(query = 'joinery', videos = sampleVideos(10), token) {
  return page({
    title: `${query} - YouTube`,
    initialData: {
      contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [{
        itemSectionRenderer: { contents: [
          channelRenderer('Workshop Notes', 'UCworkshopnotes000000001', '1.2M subscribers', '340 videos',
            'Slow, careful woodworking. Joinery, hand tools and restoration - no music, no jump cuts.', true),
          ...videos.slice(0, 4).map((v) => ({ videoRenderer: videoRenderer(v) })),
          channelRenderer('Joinery Journal', 'UCjoineryjournal00000009', '48K subscribers', '112 videos',
            'A notebook of traditional joints from around the world.'),
          ...videos.slice(4).map((v) => ({ videoRenderer: videoRenderer(v) })),
        ] },
      }, ...(token ? feedItems([], token) : [])] } } } },
    },
  })
}

/** Serves a youtube.com URL from the fixtures above. */
// ?csp=strict serves the page under a policy that allows images and media from the
// network and data: URLs - but not blob:, the way a stricter site than YouTube might.
const STRICT_CSP = "img-src 'self' https: data:; media-src 'self' https: data:"

export function fixtureFor(url) {
  const f = route(url)
  if (new URL(url).searchParams.get('csp') === 'strict' && f.contentType === 'text/html') {
    return { ...f, headers: { 'Content-Security-Policy': STRICT_CSP } }
  }
  return f
}

function route(url) {
  const u = new URL(url)
  if (u.pathname.startsWith('/youtubei/')) return { status: 200, contentType: 'application/json', body: '{}' }
  if (u.pathname === '/' || u.pathname === '') return { status: 200, contentType: 'text/html', body: homePage() }
  if (u.pathname === '/feed/subscriptions') return { status: 200, contentType: 'text/html', body: subscriptionsPage() }
  if (u.pathname === '/feed/history') return { status: 200, contentType: 'text/html', body: historyPage() }
  if (u.pathname === '/watch' || /^\/(embed|live)\//.test(u.pathname)) return { status: 200, contentType: 'text/html', body: watchPage() }
  if (u.pathname.startsWith('/hashtag/')) return { status: 200, contentType: 'text/html', body: homePage() }
  if (u.pathname.startsWith('/channel/') || u.pathname.startsWith('/@')) {
    return { status: 200, contentType: 'text/html', body: page({ initialData: { contents: { twoColumnBrowseResultsRenderer: { tabs: [] } } } }) }
  }
  if (u.pathname === '/results') return { status: 200, contentType: 'text/html', body: searchPage(u.searchParams.get('search_query') ?? '') }
  return { status: 404, contentType: 'text/plain', body: '' }
}
