# Aiman Uddin Siam — 3D Portfolio

A scroll-driven 3D portfolio: one continuous WebGL journey from a cherry-blossom
hillside, through a ruined stone chapel and a warm wooden hall, past a
movie-poster lightbox wall, up into a golden-star guestbook sky, and out over
sunset clouds behind a low-poly airliner.

Design language inspired by award-style 3D portfolios (elegant light serif,
italic burnt-orange accents, uppercase letter-spaced labels, parchment project
cards, dark About/Work pages). All copy, projects and staging are Aiman's own.

## Stack

- **Next.js 15** (App Router, TypeScript)
- **Three.js** via **@react-three/fiber** + **@react-three/drei**
- **GSAP + ScrollTrigger** — scrubbed scroll timeline driving the camera rig
  (`lib/store.ts` shares progress with the render loop) and HTML overlays
- **Lenis** — smooth scrolling (disabled for `prefers-reduced-motion`)
- Fonts: Fraunces (serif display) + Inter (body) via `next/font`

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
```

## Scenes (in scroll order)

1. **Loading screen** — name, progress %, aviation-flavoured phrases.
2. **Hero hillside** — rolling green hills, cherry-blossom trees, drifting
   petals, stone path, ruined chapel, "Open for work" billboard, floating
   paper note, huge serif name.
3. **What I do** — camera pushes toward/through the chapel.
4. **Interior hall** — wooden floor, columns, hanging warm lamps, narrative
   overlay.
5. **Selected work** — HTML carousel (browser-frame mockup + parchment card,
   01/04 counter, prev/next) for CineOrbit, FreshHire, Wavvy, Falcon Warriors.
6. **My favourites** — backlit poster lightbox wall inside the hall, camera
   pans across; caption ties it to CineOrbit.
7. **Star guestbook** — night sky, moon, golden stars; hover a star to see a
   name + favourite title; "Add yours to the sky" adds a star persisted in
   `localStorage` (v1 is local-only, no backend).
8. **Next one's yours** — sunset clouds.
9. **Finale** — low-poly airliner (banked, contrails) above sunset clouds with
   birds, "Let's take off" CTA (mailto), About + Fiverr links, credits line.

Subpages: `/about` (dark, portrait, bio, "What I build" cards) and `/work`
(dark, drag-to-explore curved gallery of 6 projects). Header has a live
Asia/Dhaka clock.

Sky/fog colour, environment intensity, sun and hemisphere light all transition
per scene (day → warm interior → navy night → peach sunset). Pixel ratio is
capped at 1.75; particle/grass/cloud counts drop on mobile widths.

## Assets & licenses

Real downloaded models (free, no account needed), in `public/models/` and
`public/hdri/`:

| Asset | Source | License |
| --- | --- | --- |
| `small-church.glb` — “Small church” (hero house; user-supplied, optimised 10.3 MB → 435 KB, simplified, 1024px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/small-church-c544ccb6eab84bc482baf0f120116acb | **CC Attribution** — “Small church” by mthirshath |
| `black-castle.glb` — “Low Poly Black Castle” (castle on hill behind church; user-supplied, optimised 14.3 MB → 594 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/low-poly-black-castle-57cd59cff9014e1abbe276457e555413 | **CC Attribution** — “Low Poly Black Castle” by Bl4ckGh0st |
| `starry-sky.glb` — “Starry night sky HDRi background photosphere” (guestbook backdrop; user-supplied, optimised 706 KB → 43 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/starry-night-sky-hdri-background-photosphere-b344e9ef1c3246169d0a312188e213fc | **CC Attribution** — “Starry night sky” by Aliaksandr.melas |
| `airliner.glb` — “Low Poly Airliner” (finale plane; optimised 257 KB → 38 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/low-poly-airliner-f06d488f08764e3ca26f2917d4053c69 | **CC Attribution** — “Low Poly Airliner” by Mauro3D |
| `grass-chunks.glb` — “Simple grass chunks” (tiled as the ground cover; user-supplied, optimised 20.2 MB → 990 KB, 78k → 12.3k triangles, 512px WebP textures, meshopt) | Sketchfab — https://sketchfab.com/3d-models/simple-grass-chunks-eb4f6dc9d4e3455ea3435385faf58b60 | **CC Attribution** — credit shown in site footer + finale: “Simple grass chunks” by 3dhdscan, CC Attribution |
| `golden_gate_hills_1k.hdr` — “Golden Gate Hills” HDRI (environment lighting) | Poly Haven — https://polyhaven.com | CC0 |
| `sakura-tree.glb` — “Sakura Tree 01 - Low Poly Model” (ALL hillside trees; optimised 2.3 MB → 160 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/sakura-tree-01-low-poly-model-147ae7d0d332456a99ec6195e9b0cd4f | **CC BY 4.0** — “Sakura Tree 01” by Jogoss |
| `pine-tree.glb` — “Pine Tree - PS1 Low Poly” (scattered sides/back; user-supplied, optimised 127 KB → 46 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/pine-tree-ps1-low-poly-d71ceeb303644e649d09fe8038aa5e47 | **CC BY 4.0** — “Pine Tree” by Wersaus33 |
| `textures/grass-ground.webp` — “Generic grass” tileable grass texture (ground + hills; user-supplied GLB 9.5 MB, texture extracted, 512px WebP 63 KB + normal 108 KB) | Sketchfab — https://sketchfab.com/3d-models/generic-grass-58f3852680bb428b942a45410c0c4bcf | **CC BY 4.0** — “Generic grass” by Aartee |
| `stylized-clouds.glb` — “Stylized clouds” (finale + hero clouds; user-supplied, optimised 4.6 MB → 202 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/stylized-clouds-e326c36890364526910cba03c1393ebc | **CC BY 4.0** — “Stylized clouds” by lavakongen |
| `fireball-sun.glb` — “Fireball \| energy sphere” (finale sun; user-supplied, optimised 2.4 MB → 303 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/fireball-energy-sphere-4d8f95f28398453d8d5620fe301d39f8 | **CC Attribution** — “Fireball” by DaBoRi |
| `posters/*.webp` — real movie/drama posters (poster wall, w342) | TMDB image CDN via CineOrbit | © respective owners — this product uses the TMDB API but is not endorsed or certified by TMDB |
| `day-skybox.glb` — “Forest Clearing 1 Ground Skybox” (day sky; user-supplied, optimised 912 KB → 113 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/forest-clearing-1-ground-skybox-a78ae6a11957401a83fd074004aafcc0 | **CC BY 4.0** — “Forest Clearing 1 Ground Skybox” by Luis Vidal |
| `sunset-skybox.glb` — “Skybox Pink Beach and Fantasy Sky” (finale sky; user-supplied, optimised 1.24 MB → 277 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/skybox-pink-beach-and-fantasy-sky-7831e8588ba0429b94a1f99d08320347 | **CC Attribution** — “Skybox Pink Beach and Fantasy Sky” by skybox3dArchitect |
| `grass-tufts.glb` — “Grass” standing tufts (instanced ×130; user-supplied, optimised 8 MB → 154 KB, simplified, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/grass-f2f2bddb2728483a9105c5f5114eb15e | **CC Attribution** — “Grass” by Cosmic_dust |
| `flower.glb` / `flowering-plant.glb` / `palm-tree.glb` / `street-lamp.glb` — meadow flowers, palms, path lamps (user-supplied, optimised 1.64 MB → 55 KB, 2.36 MB → 76 KB, 1.87 MB → 181 KB, 74 KB → 18 KB) | Sketchfab | **CC BY 4.0 / CC Attribution** — alexerhart, yanix, iGauravRajput, kotelev |
| `snow-mountain.glb` — “Snow Mountain” background range (user-supplied, optimised 4 MB → 159 KB, WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/snow-mountain-e84a8e5edb2040c591be36350e2536f5 | **CC BY 4.0** — “Snow Mountain” by hkp941111 |
| `old-table.glb` / `mosswood-chair.glb` — hall desk + chairs (user-supplied, optimised 2.95 MB → 69 KB, 5.28 MB → 355 KB) | Sketchfab | **CC BY 4.0** — EricKos, iGauravRajput |
| `victorian-bookshelf.glb` / `moon.glb` — hall bookshelves + guestbook moon (user-supplied, optimised 6.4 MB → 197 KB, 551 KB → 56 KB) | Sketchfab | **CC Attribution** — Jonnie, Waiz |
| `birds.glb` — “Birds” (animated flock, finale + hero; optimised 191 KB → 47 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/birds-3a9bb97be78944f9bffc23fb25c2154e | Sketchfab Standard — “Birds” by Zacxophone |
| `park-bench.glb` — “Wooden Park Bench” (×2 beside hero path; optimised 3.6 MB → 84 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/wooden-park-bench-e53ad46c604c44e59a98bad27041cb19 | **CC Attribution** — “Wooden Park Bench” by TheMadraver |
| `stepping-stones.glb` — “Slate Stepping Stones” (path to chapel; optimised 174 KB → 52 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/slate-stepping-stones-4b5d673e6b96490ab8040ead64586fcb | **CC BY 4.0** — “Slate Stepping Stones” by Oyugi Mark |
| `textures/wood-floor.webp` + `wood-floor-normal.webp` — “Tileable Stylized Wooden Floor Texture” (hall floor; extracted from user-supplied GLB, 512px WebP, 52 KB total) | Sketchfab — https://sketchfab.com/3d-models/tileable-stylized-wooden-floor-texture-167a3fd14d65456dacfacd9eee793e6f | **CC Attribution** — “Tileable Stylized Wooden Floor Texture” by JennyB |
| `historic-pillar.glb` — “Historic Pillar” (hall columns ×10; optimised 2.9 MB → 78 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/historic-pillar-a852a89c2fab4b77a59a649210bcc121 | **CC Attribution** — “Historic Pillar” by PionX |
| `metal-lantern.glb` — “Metal hanging lantern” (hall lanterns ×4, sway + glow; optimised 3.6 MB → 121 KB) | Sketchfab — https://sketchfab.com/3d-models/metal-hanging-lantern-1bdbe7ea2e5242948f6cd7cccfd7206e | **CC Attribution** — “Metal hanging lantern” by Qwert Models |
| `rocks.glb` — “Free Rock Assets Pack” (scattered hillside rocks; optimised 5.5 MB → 276 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/free-rock-assets-pack-227f976b7675401e978858ddcb7fc0b1 | **CC Attribution** — “Free Rock Assets Pack” by JonhGillessen |

Procedural (built in code with Three.js primitives/instancing/canvas
textures): hills and terrain, small grass tufts (filler between the real
grass-chunk patches), falling petals, stone path,
billboard, floating paper note, interior hall shell (walls, beams; floor,
pillars and lanterns are real models above),
poster lightboxes (canvas-generated title posters — no copyrighted poster
art), moon and star field.

Other files: `public/aiman-portrait.webp` (Aiman’s suit portrait, /about),
`public/aiman-cutout.webp` (transparent cutout on the hero paper note),
`public/freshhire.png`
(FreshHire homepage screenshot used in the carousel/work gallery).

## Known limitations

- Guestbook stars persist only in the visitor's own browser (`localStorage`);
  a shared backend would be needed for everyone to see everyone else's stars.
- Poster lightboxes use generated title cards, not real movie poster art.
- Heavy scene: first load pulls ~4.3 MB of models + HDRI; the loader covers
  this, and counts are reduced on mobile.

© 2026 Aiman Uddin Siam. Built in Bangladesh.
