# RIDE website

A scroll-driven 3D product site for RIDE energy drink. Next.js, React and Three.js.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # writes the finished site to /out
```

`/out` is plain static files, so it can go on any host (Vercel, Netlify, cPanel, S3).
Use `npm run build:preview` when the site will live in a sub-folder.

## Where things are

| To change | Open |
| --- | --- |
| Flavour names, copy, colours | `src/data/flavours.ts` |
| All other copy, FAQ, links | `src/components/Experience.tsx` |
| Page styling | `src/app/globals.css` |
| Can labels | `public/tex/*.webp` (`-l` desktop, `-m` phones) |
| Scroll timeline and camera | `src/three/engine.ts` |
| Can, liquid, fruit and ice, island, cricket | `src/three/can.ts`, `liquid.ts`, `props.ts`, `island.ts`, `ball.ts` |
| Backdrop colours for later chapters | `src/three/stage.ts` |

## Label artwork

Each label is one flat image that wraps the whole can, 3072 x 2304 px. The front of the can is
centred at 25% and 75% of the width. The current files were rebuilt from small product photos.
Replace them with an export of the real print artwork at the same size and file name.

## How it behaves

- Phones and slower machines get smaller textures and simpler ice. Resolution drops automatically if frames run slow.
- Visitors who ask for reduced motion get still scenes without spinning or drifting.
- If 3D cannot run, a flat version with `public/cans.webp` is shown.

Fonts: Bowlby One and Archivo, both under the SIL Open Font License (`src/fonts`).
Map outline: Natural Earth, public domain. Terrain heights are stylised.
