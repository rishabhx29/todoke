# todoke.tech

The todoke.tech landing site. Zero-build static: semantic HTML, vanilla CSS, a little vanilla JS. No framework, no bundler, no CDN — point any static host at this directory and it ships.

**Files that arrive.** Free, open-source, cross-platform file sharing.

## Structure

```
website/
  index.html        the landing page (single page; sections are anchors)
  css/style.css     design system + all styles (tokens at the top)
  js/main.js        Lenis scroll, GSAP intro and rises, steps, copy (page works without it)
  js/field.js       Three.js packet field behind the hero (lazy, motion only)
  js/hero3d.js      unused by the current page (earlier Three.js hero)
  fonts/            self-hosted woff2: Bricolage Grotesque, JetBrains Mono — latin subsets
  img/              favicons + og.png social card (regen PNGs: node tools/gen-icons.mjs)
  vendor/           earlier GSAP, Lenis, anime.js, Three.js — not loaded by the page
  robots.txt        allow all + sitemap pointer
  sitemap.xml       single-page sitemap
  check.mjs         zero-dependency checker (see below)
  tools/snap.mjs    headless-Chrome screenshot probe (viewport + full page, --dsf, scrollbars hidden)
  .shots/           local screenshots + lighthouse output (gitignored)
```

## Check locally

Requires Node 18+.

```sh
node check.mjs          # serve + validate: HTML well-formedness, links, anchors, assets, CDN-free
node check.mjs --serve  # serve only, for browsing (http://127.0.0.1:4173)
PORT=8080 node check.mjs --serve
```

The checker exits non-zero on errors, so it can gate commits or CI later.

## Edit content

- **Copy** — all text lives in `index.html` as plain semantic HTML. No template, no build: edit, save, deploy.
- **Colors, type, spacing, motion** — design tokens at the top of `css/style.css` (`:root`): cool paper `--page`, ink `--ink`, one send-color field `--send` (the close band only), night footer `--night`. Display and text are Bricolage Grotesque; JetBrains Mono is only the install command and the receipt. Easing is `--out` (entrances and presses) and `--swap` (the 600ms step crossfade). New motion should read from those tokens and must respect `prefers-reduced-motion`.
- **Meta/social** — `<head>` of `index.html` (title, description, OpenGraph/Twitter, canonical, JSON-LD). The social card image is `img/og.png` (1200x630; regenerate with `node tools/snap.mjs 1200,630 img/og.png --dsf 1`).

### Download links

The three OS tiles in the download band live in `index.html` (search `dl-grid`).
They point at the version-stable GitHub release assets:

- Windows: `.../releases/latest/download/Todoke_x64-setup.exe`
- macOS: `.../releases/latest/download/Todoke_universal.dmg`
- Linux: `.../releases/latest/download/Todoke_amd64.AppImage`

The release workflow uploads those fixed names next to the versioned bundles,
so the links keep working after the next tag. Different org/repo? Search
`index.html` for `rishabhx29/todoke` and swap the URLs.

The download band also shows live GitHub stars and total installer downloads
(`js/main.js`, `loadRepoStats`). Checksums are left out of the download total.

## Verify before shipping

```sh
node check.mjs          # must PASS (pages, links, anchors, assets, CDN-free)
node tools/snap.mjs 360,800 shot.png --full     # 360 px full page, no h-scroll
node tools/snap.mjs 1440,900 shot.png --full --console
node tools/snap.mjs 768,900 shot.png --reduced-motion --full   # motion off
```

Lighthouse mobile run (2026-10-24, local static serve, lighthouse 12.8.2):
performance 98, accessibility 100, best-practices 100, seo 100.
FCP 1.7 s, LCP 2.0 s, TBT 0 ms, CLS 0, SI 2.7 s. Record:
`.shots/lighthouse-summary.json` (regenerated per run):

```sh
node check.mjs --serve &
CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" \
  npx lighthouse http://127.0.0.1:4173 --output=json --output-path=.shots/lighthouse.json \
  --chrome-flags="--headless=new --no-sandbox" --quiet
```

## Deploy

No build step. Two known-good options:

**Cloudflare Pages**

1. Create a Pages project → "Direct Upload".
2. Upload the contents of this `website/` directory (not the repo root).
3. Set the custom domain `todoke.tech` in the Pages project settings.

**GitHub Pages**

1. Repo → Settings → Pages → Source: branch `website`, folder `/website`.
2. Custom domain: `todoke.tech`; enforce HTTPS once the DNS check passes.

Any other static server (nginx, `python -m http.server`, Netlify drop) works the same way: serve this directory as the site root.

## Page-weight budget

First load is the HTML, CSS, two woff2 files, and the hero screenshot. Nothing
else is fetched. When adding anything heavy, lazy-load it and re-run
`node check.mjs` plus a Lighthouse mobile pass before shipping.
