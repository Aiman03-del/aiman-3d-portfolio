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
| `ruined-chapel.glb` — Ruined Chapel (hero building) | vinish.dev — https://vinish.dev/free-3d-models/churches-and-chapels | **CC BY 4.0** — credit shown in site footer + finale: “Ruined Chapel” by vinish.dev, CC BY 4.0 |
| `cherry-tree.glb` — Cherry Tree in Blossom (cloned ~20×) | 3DAssets.dev — https://3dassets.dev/assets/japanese-school-and-city-street-cherry-tree-blossom-618a9f6d | CC0 1.0 |
| `airliner.glb` — “Low Poly Airliner” (finale plane; optimised 257 KB → 38 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/low-poly-airliner-f06d488f08764e3ca26f2917d4053c69 | **CC Attribution** — “Low Poly Airliner” by Mauro3D |
| `grass-chunks.glb` — “Simple grass chunks” (grass patches along path/chapel; user-supplied, optimised 20.2 MB → 990 KB, 78k → 12.3k triangles, 512px WebP textures, meshopt) | Sketchfab — https://sketchfab.com/3d-models/simple-grass-chunks-eb4f6dc9d4e3455ea3435385faf58b60 | **CC Attribution** — credit shown in site footer + finale: “Simple grass chunks” by 3dhdscan, CC Attribution |
| `golden_gate_hills_1k.hdr` — “Golden Gate Hills” HDRI (environment lighting) | Poly Haven — https://polyhaven.com | CC0 |
| `sakura-tree.glb` — “Sakura Tree 01 - Low Poly Model” (primary hillside trees, mixed with CC0 cherry; optimised 2.3 MB → 160 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/sakura-tree-01-low-poly-model-147ae7d0d332456a99ec6195e9b0cd4f | **CC BY 4.0** — “Sakura Tree 01” by Jogoss |
| `birds.glb` — “Birds” (animated flock, finale + hero; optimised 191 KB → 47 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/birds-3a9bb97be78944f9bffc23fb25c2154e | Sketchfab Standard — “Birds” by Zacxophone |
| `park-bench.glb` — “Wooden Park Bench” (×2 beside hero path; optimised 3.6 MB → 84 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/wooden-park-bench-e53ad46c604c44e59a98bad27041cb19 | **CC Attribution** — “Wooden Park Bench” by TheMadraver |
| `stepping-stones.glb` — “Slate Stepping Stones” (path to chapel; optimised 174 KB → 52 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/slate-stepping-stones-4b5d673e6b96490ab8040ead64586fcb | **CC BY 4.0** — “Slate Stepping Stones” by Oyugi Mark |
| `textures/wood-floor.webp` + `wood-floor-normal.webp` — “Tileable Stylized Wooden Floor Texture” (hall floor; extracted from user-supplied GLB, 512px WebP, 52 KB total) | Sketchfab — https://sketchfab.com/3d-models/tileable-stylized-wooden-floor-texture-167a3fd14d65456dacfacd9eee793e6f | **CC Attribution** — “Tileable Stylized Wooden Floor Texture” by JennyB |
| `historic-pillar.glb` — “Historic Pillar” (hall columns ×10; optimised 2.9 MB → 78 KB, 512px WebP, meshopt) | Sketchfab — https://sketchfab.com/3d-models/historic-pillar-a852a89c2fab4b77a59a649210bcc121 | **CC Attribution** — “Historic Pillar” by PionX |
| `metal-lantern.glb` — “Metal hanging lantern” (hall lanterns ×4, sway + glow; optimised 3.6 MB → 121 KB) | Sketchfab — https://sketchfab.com/3d-models/metal-hanging-lantern-1bdbe7ea2e5242948f6cd7cccfd7206e | **CC Attribution** — “Metal hanging lantern” by Qwert Models |
| `clouds.glb` — “Low-Poly Clouds pack” (17 shapes, sunset + hero sky; optimised 277 KB → 95 KB, meshopt) | Sketchfab — https://sketchfab.com/3d-models/low-poly-clouds-pack-2298341e0585451e83aa2a363f5949bf | **CC Attribution** — “Low-Poly Clouds pack” by Mahdi.G |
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
