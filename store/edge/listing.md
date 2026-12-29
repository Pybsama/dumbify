# Microsoft Edge Add-ons listing: Dumbify 2.1.0

Paste-ready answers for each Partner Center page, in the order Partner Center asks for them.
Everything here avoids naming other browsers (Edge policy 1.1.2), and the privacy policy is
browser-neutral (policy 1.5.2).

Register (free, no fee): https://partner.microsoft.com/dashboard/microsoftedge/public/login
Sign in with a Microsoft account or GitHub, choose **Individual** (faster verification).
Publisher display name: max 50 characters.

## 1. Package

Upload `dumbify-edge-2.1.0.zip` (repo root). It is the Chromium build with:
- the name `Dumbify - Text-based YouTube, no thumbnails` (43 chars; Edge Add-ons allows 45),
- "Rate Dumbify" pointing at Edge Add-ons when running in Edge (`src/ui/rate.ts`).

Name and short description come from the manifest and are read-only in Partner Center.

## 2. Availability

- Visibility: **Public**
- Markets: **All markets** (default)

## 3. Properties

- Category: **Productivity**
- Website: `https://edenrebello.me/dumbify/`
- Support contact: `https://github.com/ednrb/dumbify/issues`
- Mature content: leave **unchecked**

## 4. Privacy

**Single purpose description**

> Dumbify replaces YouTube's thumbnail-heavy interface on youtube.com with a calm, customizable, text-first reading view.

**Permission justification**

| Permission | Justification |
| --- | --- |
| `storage` | Saves the user's display preferences (theme, layout, fonts, wallpaper choice) locally on the device. |
| `scripting` | Registers the script that renders the reading view on youtube.com, and reads YouTube's own page data (ytInitialData, ytcfg) that the page already contains, to build that view. |
| `unlimitedStorage` | Lets a wallpaper the user picks (an animated GIF or short video loop of a few megabytes) be saved locally; such files exceed the default 10 MB extension storage allowance. It grants no other access. |
| Host: `https://www.youtube.com/*` | Dumbify runs only on youtube.com, to replace its interface with the reading view. It requests access to no other site. |

**Are you using remote code?** No, I am not using remote code.

**Data usage**: check none of the data types. Dumbify has no server and sends nothing to the
developer. The requests it makes go to YouTube itself: pages, lists and comments (a page may be
fetched when the pointer rests on its link), and subscribing, liking, saving or commenting when
the user asks. Then tick all three certifications. Keep this consistent with the Chrome Web
Store privacy tab.

**Privacy policy URL**: `https://github.com/ednrb/dumbify/blob/main/PRIVACY.md`
(push the updated, browser-neutral PRIVACY.md to main first).

## 5. Store listing (English)

**Description** (paste as-is; 1,814 characters, the minimum is 250):

```
Dumbify turns YouTube into a calm, text-first reading list. No thumbnails, no autoplay, no end-screen suggestions: just titles, channels, views and dates you can scan and pick from.

It works across home, search, channel pages, subscriptions, history and watch later. And it is not a read-only mirror: you can still subscribe, like, save to playlists, comment and reply, all through YouTube itself with your signed-in session.

You need to be signed in to YouTube to use the reading view. Dumbify's own interface is in English only.

A CALMER WATCH PAGE
Title, description and comments. Nothing plays next on its own, except the next video in a playlist. Choose Classic, Theater (wide video) or Split (comments and playlist beside the video).

MAKE IT YOURS
• Six ready-made looks to start from: Paper, Library, Aurora, Terminal, Sunset and Notebook
• A Minimal view: just a search box, your subscriptions and the video
• 19 themes, 8 light and 11 dark, each tested for contrast, with Auto to follow your system
• Feeds as a List, Cards or a dense Table, with your choice of page width, sidebar, corners and density
• 12 fonts: Sans, Serif, Mono and nine system styles, with text size from 12 to 32px and line spacing
• Accent colours: the theme's own, nine presets, any custom colour, or one taken from your wallpaper
• Wallpapers: your own image, animated GIF or short video loop, or a built-in gradient, pattern or live wallpaper, under solid, frosted glass or clear panels
• Quick controls in the toolbar, a live preview in settings, keyboard shortcuts, and settings backup

PRIVATE BY DESIGN
No Dumbify account, no server, no analytics, no ads. Your settings stay on your device, and Dumbify only runs on youtube.com.

FREE AND OPEN SOURCE
Free forever, and open source under GPL-3.0: github.com/ednrb/dumbify
```

**Images** (in `store/`, shared with the Chrome listing; the logo is in `store/edge/`):

| Field | File |
| --- | --- |
| Extension logo (1:1, 300×300) | `edge/logo-300x300.png` |
| Small promotional tile (440×280) | `promo-small-440x280.png` |
| Large promotional tile (1400×560) | `promo-marquee-1400x560.png` |
| Screenshots (max 6, 1280×800), in this order | `1-cover.png` … `5-private.png` |

The film frame in `3-watch.png` is from *Big Buck Bunny*, (c) copyright 2008, Blender Foundation / www.bigbuckbunny.org,
under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

**YouTube video URL**: leave empty for now. The promo's outro says "Free for Chrome and
Firefox", which names other browsers (policy 1.1.2). Add an Edge-safe cut later.

**Search terms** (7 terms, 17 words; limits are 7 terms, 30 characters each, 21 words):

```
youtube without thumbnails
distraction free youtube
text only youtube
no autoplay
youtube themes
minimal youtube
focus mode
```

## 6. Notes for certification

```
The reading view needs a signed-in YouTube account; any account works, and Dumbify has none of its own. Signed out, youtube.com shows a page that asks you to sign in.

1. Sign in to YouTube and open https://www.youtube.com. The page switches to Dumbify's text-first reading view: the home feed is a list of titles, channels and dates, with no thumbnails.
2. Open any video. The watch page shows the video, title, description and comments, and nothing autoplays next (a playlist still moves on to its next video).
3. Click the Dumbify toolbar button: the switch turns Dumbify off and on, and the popup changes mode, theme, accent, text size, font and feed style (list, cards, table), and turns the wallpaper on or off.
4. "All settings" opens the full settings page with a live preview.

Dumbify runs only on youtube.com, has no backend, sends no data to the developer, and contains no remote code. The JavaScript is minified by the Vite build, not obfuscated; the full source is public at https://github.com/ednrb/dumbify.
```

## After it is live

Partner Center shows the listing URL on the extension's Overview page. Then:

1. Put that URL in `src/ui/rate.ts` in place of the search URL, so "Rate" opens the listing.
2. Add an "Add to Edge" link to the site (`index.html`) and the README.
3. Certification takes up to 7 business days.
