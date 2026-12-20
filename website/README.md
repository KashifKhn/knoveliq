# Knoveliq website

Static marketing and legal site for `https://knoveliq.kashifkhan.dev`, matching the
`docs/knoveliq_ui_ux_design_system/website_design/` Private Atelier UI/UX.

## Pages

| Route | File | Purpose |
|---|---|---|
| `/` | `index.html` | Campaign landing page (hero, use cases, modes, app tour, comparison, release/FAQ) |
| `/about/` | `about/index.html` | Project scope, verification practice and transparency |
| `/releases/` | `releases/index.html` | Release status, checksum verification, installation and changelog |
| `/models/` | `models/index.html` | Hardware and local model catalog guidance |
| `/privacy/` | `privacy/index.html` | Privacy policy and security architecture |
| `/help/` | `help/index.html` | Help and FAQ (Play Store support URL) |
| `/terms/` | `terms/index.html` | Terms and conditions |
| `/support/` | `support/index.html` | Redirect to `/help/` |
| `404.html` | `404.html` | Not-found page |

Supporting files: `robots.txt`, `sitemap.xml`, `llms.txt` (AEO), `feed.xml`, `ai/summary.json`, `ai/faq.json`,
`.well-known/ai.txt`, `_headers`, `vercel.json`, `assets/`.
There is no build step and no external runtime dependency: fonts, icons, styles and screenshots are local.

`api/releases.js` is a Vercel serverless function that reads the public GitHub releases for
`KashifKhn/knoveliq`, normalizes the latest signed APK (version, size, SHA-256 digest, download
count, publish date, release notes), and returns it at same-origin `/api/releases` with edge
caching. The page hydrates those values in `assets/app.js`; the HTML carries the last published
release as a no-JavaScript fallback. Set an optional `GITHUB_TOKEN` environment variable in the
Vercel project to raise the GitHub API rate limit. On hosts without serverless functions the page
keeps the fallback and links to GitHub releases.

## Deploy to Vercel

1. Import the repository in Vercel.
2. **Root Directory:** `website`
3. **Framework Preset:** Other
4. **Build Command:** leave empty
5. **Output Directory:** `.` (default)
6. **Install Command:** leave empty
7. Deploy, then add the custom domain `knoveliq.kashifkhan.dev` (DNS record provided by Vercel).
8. Confirm HTTPS is issued; `vercel.json` applies HSTS, CSP and security headers.

`vercel.json` sets `trailingSlash: true`, redirects `/support` to `/help/`, sets 24-hour cache
for `/assets/*`, and applies a strict same-origin CSP:

```text
default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self';
font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self';
form-action 'none'; frame-ancestors 'none'
```

Alternative static hosts can use `_headers` (Cloudflare Pages / Netlify). The site also works with
`python3 -m http.server` from this directory for local testing.

## AEO and SEO

- Per-page titles, 126–155 character descriptions, canonical URLs, Open Graph and Twitter cards,
  `og:image:width/height/alt`, locale, author and application metadata.
- JSON-LD: `Organization` with a support `ContactPoint`, `WebSite`, `WebPage`, `SoftwareApplication`
  (feature list/screenshots), `FAQPage`, `HowTo`, `BreadcrumbList` and `ItemList` with model anchors.
  `speakable` is set for the home lead/FAQ and help answers.
- `manifest.webmanifest`, local favicons/Apple touch icon, and theme colors for both themes.
- `llms.txt` for AI crawlers and answer engines; `robots.txt` explicitly allows the public site.
- `sitemap.xml` lists all public pages with last-modified dates.
- Semantic headings, descriptive alt text, one `h1` per page, visible focus styles, skip links and
  accessible names on icon-only controls.
- Local fonts and images; the only third-party connection on the public site is cookieless Vercel
  Web Analytics (see below).
- Owner tasks outside the repository: verify the domain in Google Search Console and Bing Webmaster
  Tools, submit `sitemap.xml`, keep `llms.txt` current, and add real store/backlink citations when the
  Play listing is live. Do not add fake reviews, ratings or unmeasured performance claims.

Keep page copy factual: do not add model names, speeds, formats or release artifacts that are not
in the current app catalog; publish a SHA-256 checksum only with a real signed APK.

## Vercel Analytics

Vercel Web Analytics is enabled for the public site through the official HTML integration. This is a static
HTML site, not a Next.js app, so the Next-only `import { Analytics } from "@vercel/analytics/next"` does not
apply. The equivalent implementation lives in `assets/app.js`:

- It defines the `window.va` queue and injects `/_vercel/insights/script.js` only on
  `knoveliq.kashifkhan.dev` and `*.vercel.app` hosts, so local development does not send analytics.
- No `@vercel/analytics` package is required for the HTML implementation; Vercel's docs state the package is
  for framework integrations. If the site is migrated to Next.js later, use the `/next` `Analytics`
  component in the root layout instead.
- Enable **Web Analytics** for the Vercel project in the dashboard and deploy. If the dashboard shows a
  project-specific script path, update `script.src` in `assets/app.js` to that path.
- The CSP allows same-origin scripts and connections (`script-src 'self'`, `connect-src 'self'`), which is
  sufficient for the default `/_vercel/insights/script.js` and `/_vercel/insights/view` endpoints.
- `/privacy/` and `llms.txt` disclose the aggregate, cookieless analytics use. Update them before changing
  the provider, adding custom events or enabling a different analytics product.

## Playwright CLI check

Run a local server and test with Playwright CLI (desktop and mobile, light and dark):

```bash
python3 -m http.server 4173 --directory website
playwright-cli open http://127.0.0.1:4173/
playwright-cli snapshot
playwright-cli screenshot --filename=/tmp/knoveliq-home-light.png
playwright-cli resize 390 844
playwright-cli screenshot --filename=/tmp/knoveliq-home-mobile.png
```

Verify: every route loads, internal links resolve, theme toggle persists, mobile menu opens, no console
errors, no external network requests, and both themes render the correct local fonts and screenshots.

## Local assets

- Fonts: Fraunces, Manrope, JetBrains Mono (local `.ttf`, OFL license files in `assets/fonts/`).
- Icons: local SVG sprite `assets/icons.svg`; app icons in `assets/icons/`.
- Screens: light/dark Private Atelier screenshots in `assets/screens/` from the design reference (shown with sample content);
  `assets/og-image.png` is the Play feature graphic.
- Contact email: `hi@kashifkhan.dev` (keep in sync with `src/support.ts`).

## Android App Links (optional, after release signing)

If you want `https://knoveliq.kashifkhan.dev/...` links to open the app:

1. Get the **release** signing certificate SHA-256 from `apksigner verify --print-certs` (not the debug keystore).
2. Add `website/.well-known/assetlinks.json`:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "dev.kashifkhan.knoveliq",
      "sha256_cert_fingerprints": ["AA:BB:..."]
    }
  }
]
```

3. Add an auto-verified HTTPS intent filter for `knoveliq.kashifkhan.dev` in the Expo config, then rebuild.

Do not deploy a placeholder `assetlinks.json`; verification would fail. The `knoveliq://` scheme continues to work without App Links.
