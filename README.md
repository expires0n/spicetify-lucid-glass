# Lucid Glass

A Spicetify theme inspired by Apple's **Liquid Glass** design language:
translucent surfaces that float over your music, refractive player
controls, specular edge highlights, and backgrounds that are derived
from the album artwork of the track that's playing.

![Home](screenshots/home.png)

## Screenshots

### Home

![Home](screenshots/home.png)

### Playlist page (Liked Songs)

![Liked Songs playlist](screenshots/liked-songs.png)

### Now Playing panel

![Now Playing panel](screenshots/now-playing.png)

### Lyrics cinema

![Lyrics cinema](screenshots/lyrics-cinema.png)

## Features

- **Liquid Glass surfaces** — clear glass for floating controls
  (player bar, search) and denser regular glass for reading surfaces
  (sidebar, menus, now-playing panel), following Apple's material model.
- **Refractive optics** — the player and search pills bend the artwork
  behind them at their rims and react to your pointer with a moving
  specular glint (`theme.js`).
- **Album-reactive background** — the blurred cover art crossfades
  behind the whole app (~1.1s) whenever the track changes, so every
  screen is tinted by what you're listening to.
- **Lyrics cinema** — the fullscreen lyrics background is generated
  from the cover itself: dominant colour becomes a dark gradient,
  the most vibrant colour becomes the accent used for the active
  line's glow. Palette transitions are smooth (registered CSS custom
  properties, 900ms). Line changes run on a long settle curve instead
  of Spotify's snap, with passed/upcoming lines softly blurred for depth.
- **Apple typography for lyrics** — SF Pro first (`-apple-system`),
  Inter as the substitute elsewhere, with Apple's measured tracking
  values (`+0.004em` at 64pt).
- **Scroll-edge fades** — content dissolves into panels at their edges
  instead of being cut by hard lines, like Apple's scroll edge effect.
- **Accessibility respected** — `prefers-reduced-motion`,
  `prefers-reduced-transparency`, and `prefers-contrast` are honored.

## Companion extension (recommended)

[**spicetify-lyrics-translate**](https://github.com/expires0n/spicetify-lyrics-translate)
adds per-line translations under the lyrics (the screenshots above
show Turkish). Lucid Glass styles its output and automatically cleans
cached entries that were stored in the combined `original|translation`
format. The theme works without it — install it from the Marketplace
Extensions tab if you want translations.

## Installation

### Via Spicetify Marketplace (recommended)

1. Open Spotify with Spicetify applied and launch the **Marketplace** app.
2. Go to the **Themes** tab, search for **Lucid Glass**, and install it.
3. Apply a colour scheme if asked (the bundled scheme is `lucid`).

### Manual installation

```bash
git clone https://github.com/expires0n/spicetify-lucid-glass.git
cp -r spicetify-lucid-glass ~/.config/spicetify/Themes/lucid-glass
# (Windows: %LOCALAPPDATA%\spicetify\Themes\lucid-glass)

spicetify config current_theme lucid-glass color_scheme lucid inject_theme_js 1
spicetify apply
```

`theme.js` must be enabled (`inject_theme_js 1`) — it drives the
album-art background, the refractive controls, the cinema palette
extraction and the line-state tracking. When installed through the
Marketplace, the manifest's `include` entry loads it for you.

## Requirements

- [Spicetify](https://github.com/spicetify/cli) v2.x
- Spotify desktop client

## Notes

- Cover art is sampled from `i.scdn.co` (which serves
  `Access-Control-Allow-Origin: *`) to build the cinema palette.
  If sampling ever fails, the theme falls back to Spotify's stock
  cinema colours.
- The colour scheme in `color.ini` is a fixed dark palette. Material
  alphas live in `user.css` as `--lucid-*` custom properties — tweak
  them there if you want more/less transparency.

## License

[MIT](LICENSE) — by [expires0n](https://github.com/expires0n).
