# Homepage redesign: interactive topographic map

Handoff spec. Scope is **the homepage only** (`src/pages/index.astro`). Do not restyle any other page.

## Goal

Replace the homepage with a USGS-style topographic map of the Washington, DC area that fills the viewport, with a title card and a section legend on top. The map should be interactive (pan/zoom) without hurting page load.

## Current state (already in the working tree, uncommitted)

- `src/pages/index.astro`: rewritten. Full-viewport background image `public/images/dc-topo.jpg`, cream title card top-left (name, now/then, github/linkedin, the `dev` hover text), section links positioned as labelled map features (peak triangle / blue dot), list on a card below 760px.
- `scripts/generate-topo.mjs`: renders the static background from AWS Terrain Tiles (terrarium encoding) with `pngjs` (added as devDependency). Centre 38.9072, -77.0369; 0.9 degrees of longitude wide; 16:9; z12.
- `src/layouts/BaseLayout.astro`: added `<slot name="head" />` so the page can load fonts.
- `public/images/dc-topo.jpg`: ~1.8 MB. **Too heavy**; see Performance.
- `.claude/launch.json` (git-ignored): dev server config `astro` on port 4321.

The static image is the visual reference for the target look.

## Visual spec (USGS topo look, no streets)

Reference: https://www.usgs.gov/media/images/topographic-map-washington-dc (take the colours and line weights from it, but omit streets, buildings and road labels).

- Paper base `#f8f5ea`.
- Contours brown (`~#966437` minor, `~#80522a` index). Minor every 10 m, heavier index every 50 m.
- Water blue `~#a9d3e8`.
- Faint green wash for steep/rough ground as a stand-in for woodland. No hypsometric (green-to-tan) elevation tinting, and little or no hillshade.
- No street, road, rail, building or POI layers.
- Fonts: Newsreader (body/labels, italic for map labels) and IBM Plex Mono (small caps captions). Ink `#1d2b1f`, accent `#7a251e`, point blue `#12508a`.
- Keep the title card: cream (`rgba(250,246,232,.94)`) with a 2px ink border, top-left, containing the "Contour interval 10 m" caption, name with the wavy-underlined `dev` and its `^ i write code` hover text, now/then resume, github/linkedin links. Content must stay exactly as it is in the current file.

## Layout spec

- **Desktop (>760px):** map fills the viewport. Title card top-left. **The section legend goes bottom-right**, as a boxed map key (cream card, 2px ink border, mono "KEY" header with a rule beneath), listing: thoughts, cookbook, coffee, slots, wedding, travel, potd (`/thoughts`, `/cookbook`, `/coffee`, `/slots`, `/wedding`, `/travel`, `/potd`). Each row has a small marker (peak triangle `#7a251e` or blue dot `#12508a`, matching the current alternation) plus the label in Newsreader italic. Whole row is the link; visible focus and hover states (hover colour `#7a251e`).
- **Mobile (<=760px):** stacked: title card, then the legend as a full-width card, then the map visible below (or behind). Page must scroll normally; the map must not trap touch scrolling (see Interaction).
- Remove the scattered on-map place labels from the current version; the legend replaces them.
- Legend and title card sit above the map controls. Keep zoom controls away from the legend (top-right on desktop is fine).

## Interactive map spec

Use **MapLibre GL JS** (no API keys, no paid services). The agent should verify current versions and API before choosing exact packages.

Preferred data approach, because it matches the no-streets, contour-line look and needs no vector basemap:

- Elevation: AWS Terrain Tiles, terrarium encoding (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`), as a `raster-dem` source.
- Contours: generated client-side from that DEM with `maplibre-contour` (10 m minor, 50 m index; line colours above; thinner at low zoom).
- Water: needs a real water source, since elevation alone only approximates it. Options in order of preference: (a) a small self-hosted vector tile extract (e.g. a Protomaps PMTiles extract of the DC area, water layer only, hosted as a static file); (b) a hosted OSM-derived vector tile service with water polygons only; (c) a colour-relief layer that paints elevation <= ~1 m blue (approximation used in the static image). Pick one and note the tradeoff.
- Woodland tint: optional. If skipped, keep the paper base clean; do not fake it with hillshade.
- Attribution: add the required attribution (terrain data sources, map library) in a small, unobtrusive control.

Behaviour:

- Initial view must match the static poster image exactly (same centre/zoom/bounds) so the swap from image to live map is seamless.
- Constrain with `maxBounds` around the DC area and a sensible `minZoom`/`maxZoom` (roughly z9 to z14). No rotation or pitch (`dragRotate: false`, `pitchWithRotate: false`, `touchZoomRotate` without rotation).
- Do not trap scrolling. On desktop, enable scroll-zoom only after the map is focused/clicked or with ctrl/cmd; on touch, use one-finger scroll for the page and two-finger for the map (`cooperativeGestures: true` does this).
- Respect `prefers-reduced-motion` (no animated flyTo or easing).
- Map container is `aria-hidden` / decorative; all navigation remains in real DOM links.

## Performance requirements (page load must not regress)

The page is deployed as static files to GitHub Pages (`.github/workflows/deploy.yml`, `public/CNAME`), so no server-side tile rendering.

1. **First paint is the static poster.** The poster image is the LCP element and must render without any JS. The map library must never block rendering.
2. **Load the map lazily.** Dynamic-import MapLibre and the contour plugin after `window.load` plus `requestIdleCallback` (fallback `setTimeout`), or earlier on first pointer/touch interaction with the page. No map JS in the initial critical path.
3. **Skip the live map when appropriate:** `navigator.connection.saveData`, effective connection type `2g`/`slow-2g`, or `prefers-reduced-data`. In those cases keep the static poster only.
4. **Crossfade, no layout shift.** Reserve the map container at full size from the start; fade the live map in over the poster once the first `idle` event fires, then remove the poster from paint. CLS must be 0.
5. **Shrink the poster.** Current JPEG is ~1.8 MB. Target under ~250 KB for the default size by using AVIF/WebP (e.g. via `sharp` in the generator script, or Astro's image tooling) and serving responsive sizes (for example 800, 1600, 2600 px wide) with `srcset`/`<picture>`. Preload only the size the viewport will use. Mobile should fetch a small crop, not the 2600 px image.
6. **Fonts:** keep the Google Fonts request non-blocking (`display=swap`, preconnect to `fonts.googleapis.com` and `fonts.gstatic.com`) or self-host Newsreader and IBM Plex Mono with `font-display: swap` and subset to Latin.
7. **Tiles:** cap zoom range to limit tile count; DEM tiles are cached by the browser, set sensible request concurrency; prefer a single `raster-dem` source for both contours and anything else. If self-hosting any tile file, serve it as a single static file with range requests (PMTiles).
8. **Budgets (measure with Lighthouse on a mobile profile, run against `npm run build && npm run preview`):** LCP under 2.0 s, CLS 0, total blocking time under 150 ms before the map loads, performance score 90+. Map JS (gzipped) should be reported in the PR; flag it if it exceeds ~250 KB.
9. Generated assets (poster sizes) should be committed or produced by an npm script that the deploy workflow runs. Do not require network access at build time unless the workflow is updated to allow it; prefer committing the generated poster images and leaving `scripts/generate-topo.mjs` as the way to regenerate them.

## Files likely to change

- `src/pages/index.astro` (layout, legend bottom-right, poster `<picture>`, lazy map script)
- `src/scripts/` (new `home-map.js` for the dynamically imported map code)
- `scripts/generate-topo.mjs` (emit multiple sizes in modern formats; keep the USGS-style palette; add a bounds/centre export so the live map's initial view matches the poster)
- `public/images/` (new poster sizes; remove the 1.8 MB `dc-topo.jpg` once replaced)
- `package.json` / lockfile (`maplibre-gl`, `maplibre-contour`, `sharp` or equivalent)
- `src/layouts/BaseLayout.astro` (the `head` slot already exists; add preconnect/preload through it if needed)

## Out of scope

- Any other page (`/thoughts`, `/cookbook`, `/coffee`, `/slots`, `/wedding`, `/travel`, `/potd`) and the shared global styles other than what the homepage needs.
- Streets, buildings, POIs, routing, user geolocation, or any tracking.
- API keys or paid tile providers.

## Copy rules

- Do not add text that makes claims about the site owner beyond what is already on the page (name, now/then lines, links). No taglines or personal descriptors.

## Acceptance checklist

- [ ] Homepage shows the USGS-style DC topo: paper base, brown contours with index lines, blue water, no streets.
- [ ] Map is interactive (pan/zoom within bounds), loaded lazily; with JS disabled the static poster still shows the full page.
- [ ] Legend with the seven section links is bottom-right on desktop, stacked card on mobile; all links work and are keyboard-focusable.
- [ ] Title card content unchanged; `dev` hover text still works.
- [ ] Poster-to-live-map swap has no visible jump or layout shift.
- [ ] Lighthouse mobile: LCP under 2.0 s, CLS 0, performance 90+; results pasted in the PR.
- [ ] Save-data / slow connection / reduced-motion cases fall back gracefully.
- [ ] `npm run lint` and `npm run build` pass; other pages render unchanged.
- [ ] Attribution present.

## Git notes

- Do not add `Co-Authored-By` trailers to commits (standing preference for this repo's owner).
- Commit on a branch, not `main`.
