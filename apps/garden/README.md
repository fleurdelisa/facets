# Garden

The site at [fleurdelisa.dev](https://fleurdelisa.dev). For now it's a single landing page: a full-screen Three.js scene of glass hydrangea wind chimes (hanafurin) lining a pergola walkway, with a short welcome over it.

It's a static Next.js export, so there is no server or database.

## Run it

From the repo root:

```bash
pnpm install
pnpm --filter garden dev     # http://localhost:3000
pnpm --filter garden build   # writes the static site to apps/garden/out
```

## How the scene works

- `src/components/WindChimes.tsx` renders four stacked canvases: a painted sky, the WebGL walkway, a light-and-petals overlay, and a breeze overlay.
- `src/components/windChimesScene.js` draws them. The scene renders once and redraws only on resize or a light/dark change. Every 18 to 34 seconds a breeze crosses from left to right and sways the chimes, unless the visitor prefers reduced motion.

## Deploy (Cloudflare Pages)

| Setting | Value |
| --- | --- |
| Root directory | `apps/garden` |
| Build command | `pnpm install --frozen-lockfile && pnpm build` |
| Build output directory | `out` |
| Environment variable | `NODE_VERSION=22` |
