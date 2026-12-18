# Changelog

All notable changes to Lucid Glass are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Support for the current Spotify desktop DOM: `.Root__cinema-view` lyrics
  view, `.Root__right-sidebar` peek/overlay structure, and the semantic
  home/entity header classes, alongside the existing pre-dwp selectors.
- Active/passed lyric line tracking (`lucid-line-active`,
  `lucid-line-passed`) for `.Root__cinema-view` lines.

### Fixed
- Blurred album-art backdrop no longer buried under an opaque
  `.Root__top-container` or `.Root__now-playing-bar`.
- Left sidebar no longer stacks the library fill into a dark slab.
- Right sidebar panel uses the regular-glass treatment, and the collapsed
  rail no longer leaks clipped Now Playing preview content.
- Empty Now Playing sidebar shell is hidden in cinema view so lyrics span
  the full width.
- Cinema view clears stock fills and the opaque top-container gradient,
  restores the pane radius, and removes the right-side scrollbar rail.
- Home and entity headers fade into the page wash instead of ending in
  hard horizontal cuts.
- Cinema lyric colours, active glow/scale, and passed-line blur work on the
  current Spotify build.

## [0.1.0] - 2026-12-11

### Added
- Initial release: Apple Liquid Glass-inspired translucent surfaces,
  refractive player/search controls, album-reactive blurred backdrop,
  cover-derived lyrics cinema palette, scroll-edge fades, companion
  translation styling, and reduced-motion/transparency/contrast support.
- Search dropdown stacking fix and cinema background polish.
