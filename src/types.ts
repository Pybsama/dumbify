export interface Video {
  id: string
  title: string
  channel: string
  channelId: string
  url: string
  views: string
  published: string
  duration: string
  /** How much of it has been watched, in percent. */
  progress?: number
  live: boolean
  /** Scheduled, and not started yet. */
  upcoming?: boolean
  short?: boolean
  watchedOn?: string
  description?: string
}

export interface Channel {
  id: string
  name: string
  handle: string
  subscribers: string
  videoCount: string
  description: string
  verified: boolean
  subscribed?: boolean
  subParams?: string
  unsubParams?: string
}

export type Route =
  | 'home'
  | 'watch'
  | 'search'
  | 'subscriptions'
  | 'history'
  | 'watch-later'
  | 'liked'
  | 'playlists'
  | 'playlist'
  | 'channel'
  | 'unknown'

export interface NavigationState {
  route: Route
  searchQuery: string | null
  channelId: string | null
  videoId: string | null
  playlistId: string | null
}

export interface Feature {
  mount(nav: NavigationState): void
  update(nav: NavigationState): void
  unmount(): void
}
