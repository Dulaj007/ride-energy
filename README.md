<h1 align="center">RIDE</h1>

<p align="center"><b>Real Energy, made in Sri Lanka.</b><br>
A product site for an energy drink, told as one long scroll in 3D.</p>

<p align="center">
  <a href="#run-it">Run it</a> ·
  <a href="#change-it">Change it</a> ·
  <a href="#how-it-is-built">How it is built</a> ·
  <a href="#put-it-online">Put it online</a>
</p>

![A blue RIDE can stands in for the I between large 3D letters](docs/hero.webp)

One can leads through the whole page. It takes a new colour for every flavour, opens up, rides around the island, meets a cricket ball and ends up next to the other three. Everything around it, from the splashes to the raspberries, is made in code while the page loads. There is no video and there are no 3D model files.

## The page

| | |
|---|---|
| ![A red can in a splash of juice, with raspberries around it](docs/red-berry.webp) | ![A light blue can between ice cubes](docs/sugar-free.webp) |
| **Four flavours.** The next colour rises inside the can like liquid. Drag the can to spin it. | **Clear ice.** The cubes bend the light of everything behind them. |
| ![The open can from above, with green drink jumping out](docs/inside.webp) | ![A paper-like model of Sri Lanka with a red route along the coast](docs/road.webp) |
| **Crack it open.** The tab lifts and the drink jumps out. | **Around the pearl.** 1,800 km along the coast, drawn as you scroll. |
| ![A cricket ball flies past the can towards the wicket](docs/cricket.webp) | ![Four cans side by side, each in front of its colour](docs/line-up.webp) |
| **Cricket.** A ball with a real seam, and bails that fly. | **The line-up.** Pick one and the page takes you back to it. |

With a mouse you hold a drop of the drink you are looking at. It leaves a ribbon behind, splashes when you click, turns red on the road around the island and becomes a cricket ball in front of the wicket.

![The pointer: a blue drop, a red one that splashes, the route colour on the island, and a cricket ball](docs/pointer.webp)

On phones the letters move above the can, and the textures and the ice get lighter.

![Three phones: Glow Apple, the island and the line-up](docs/phones.webp)

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev            # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run build` | Writes the finished static site to `out/` |
| `npm run build:preview` | The same with relative links, for a site in a sub-folder |
| `npm start` | Serves `out/` on http://localhost:4000 |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |
| `npm test` | Unit tests for the content, the letters and the movement |
| `npm run test:browser` | Uses the built site in your Chrome: links, keyboard, mouse, phone, no 3D, no JavaScript |

Every pull request has to pass the checks, the build and both kinds of tests.

## Change it

| To change | Open |
|---|---|
| Names, texts and colours of the flavours | `src/data/flavours.ts` |
| All other texts, questions and links | `src/components/Experience.tsx` |
| Towns on the island | `src/data/towns.ts`, and `stops` in `src/data/island.json` |
| Page styling | `src/app/globals.css` |
| Can labels | `public/tex/*.webp` (`-l` for desktop, `-m` for phones) |
| Camera and timing of the chapters | `src/three/engine.ts` |
| Backdrop colours of the later chapters | `src/three/stage.ts` |
| Icons for browser tabs and home screens | `tools/icons.mjs`, then `node tools/icons.mjs` |
| Name and texts for search engines and link previews | `src/app/layout.tsx`, `public/manifest.webmanifest` |

**Labels.** Each label is one flat picture that wraps the whole can, 3072 × 2304 px. The front of the can is at 25% and 75% of the width. The current files were rebuilt from small product photos. Replace them with an export of the print artwork in the same size and with the same name.

**Names in 3D.** The large names can use A to Z, 0 to 9 and &. A test checks that every name has its letters.

## How it is built

Next.js 16 and React 19 for the page, three.js for the picture, Lenis for smooth scrolling, plain CSS.

```
src/
  app/              page, styles
  components/       all texts, the pointer, and the link between scrolling and the picture
  data/             flavours, towns, outlines of the island and the letters
  three/
    engine.ts       scroll position -> can, camera and light, once per frame
    can.ts          the can with its label, tab and drops of water
    liquid.ts       ribbons, crowns, drops
    props.ts        berries, ice, rocks, apples
    letters.ts      3D letters
    island.ts       Sri Lanka and the route
    ball.ts         cricket ball and wicket
    env.ts          the studio light that the metal reflects
    stage.ts        backdrop
tools/              makes the icons
tests/              unit tests, and a visit to the finished site in Chrome
```

**No stutter while scrolling.** The first time a graphics card meets a new material it has to build a program for it. For the clear ice that took more than two seconds in the middle of the page. Now everything is built behind the loading screen, and every chapter is drawn there once at the size of a single pixel.

**It works for everybody.**

- Every chapter is there for screen readers and the Tab key, also while it is faded out.
- Menu links are real links, with an address of their own and a working Back button.
- People who ask their system for less motion get still scenes.
- Without 3D or without JavaScript, and when a file does not arrive, the page shows pictures of the cans with all texts.
- The resolution drops by itself when a computer cannot keep up.

## Put it online

`out/` holds plain files, so any web host will do. Set `SITE_URL` while building to get a picture in link previews:

```bash
SITE_URL=https://example.com npm run build
```

## Credits and rights

RIDE, its logo and the design of the cans belong to their owner. They are shown here to present the product, and this repository gives nobody a licence to use them.

- Typefaces: Bowlby One and Archivo, SIL Open Font License, texts in `src/fonts`
- Outline of the island: Natural Earth, public domain. The mountains are only a sketch.
