# Shopping Twin frontend

React, TypeScript, Vite, Tailwind, TanStack Query and React Leaflet. Includes shopping list review, basket/map comparison, receipt reconciliation and an inspectable Digital Twin.

Follow [the full setup and demo guide](https://github.com/ai-hackathon-bp/database) to clone all four repositories side by side and run Docker Compose.

For local development use Node 22: `npm ci`, then `npm run dev`. Vite proxies `/api` to the backend on port 8080. Open http://localhost:5173.

Checks: `npm test`, `npm run build`. With the stack running, install Chromium with `npx playwright install chromium` and run `npm run test:e2e`. `VITE_` variables are public and must never contain secrets.

## Mobile shopping journey
The root now opens list capture directly. Guest shopping is restored on this browser; registration is optional and upgrades the guest without losing data. See docs/handoffs/2026-12-05-mobile-journey.md for routes, tests and limitations.

## Local AI
Runtime mode comes from /auth/config. Image scans and matching allow bounded inference time; extraction stays editable. The scripts/verify-local-ai.mjs script exercises actual inference. Normal E2E tests target the explicitly configured mock stack.

## Clipboard and live-data tools
Paste an image with Ctrl/Cmd+V on shopping capture or receipt upload, or use the Paste button where clipboard permissions are supported. The same JPEG/PNG/WebP validation applies. Live-stack administrators can open `/dev` to run bounded source tests, inspect evidence/jobs and test catalog/scan flows. Run `node scripts/verify-live-data.mjs` against the live stack after a successful GVH refresh; administrator credentials come from the ignored sibling database/.env. This smoke checks transport and price provenance, not OCR accuracy. See [live-data setup](https://github.com/ai-hackathon-bp/database/blob/main/docs/LIVE_DATA.md).


## Complete catalogs and personalized matching
Full live refresh now follows all public API pages and product sitemaps with durable resume and coverage counts; `/dev` exposes completion and failures. The live startup script in database enables DeepSeek cloud AI for typed lists and images by default. Hungarian quantities and per-user saved defaults/confirmed history guide real catalog suggestions; no-history matches are labeled guesses. See [live data](https://github.com/ai-hackathon-bp/database/blob/main/docs/LIVE_DATA.md) and [AI contracts](https://github.com/ai-hackathon-bp/database/blob/main/docs/AI_INTEGRATION.md). Run `frontend/scripts/verify-personalized-ai.mjs` against the live AI stack for actual inference checks.

## Cloud AI
OpenRouter mode identifies cloud processing on capture, receipt upload, sources and footer. The browser never receives an API key. Real-inference smoke scripts accept `AI_PROVIDER=openrouter`; see database/docs/CLOUD_AI.md.

## Shopping Twin upgrade

The current personal profile, priced matching, durable semantic learning and bounded ingestion contract is in [database/docs/SHOPPING_TWIN.md](https://github.com/ai-hackathon-bp/database/blob/main/docs/SHOPPING_TWIN.md). Read [the task](docs/tasks/2026-12-05-shopping-twin-02.md) and [handoff](docs/handoffs/2026-12-05-shopping-twin-02.md) before further agent work. The default live deployment uses server-side `deepseek/deepseek-v4.1-flash` through OpenRouter; the local Ollama runtime remains optional.

## Store-specific baskets

Discovery uses compact blue/white cards and a map with progressive prices: the lowest complete basket totals appear first, with other shops as dots until zooming makes room. Nearby shops group into numbered clusters that split as you zoom; clicking a cluster zooms to its shops. Co-located shops spread out at maximum zoom. Map selection highlights and expands only that shop’s card, showing its actual items, quantities and line prices; full details open from the card arrow. The faint circle represents the configured search radius; a translucent blue mask darkens the area outside it. `~` marks estimates; product/price evidence remains in basket details. Desktop and mobile both support map/list and keyboard selection. The default basemap is [OpenFreeMap Positron](https://openfreemap.org/quick_start/), rendered with lazily loaded MapLibre. It needs no API key; OpenFreeMap/OpenMapTiles/OpenStreetMap attribution stays visible. Unsupported WebGL, map-loading failures and context loss fall back to the existing OSM raster map. A custom `VITE_MAP_TILE_URL` continues to use that raster provider; the standard OSM URL is treated as the fallback for the simplified default.

Product suggestions use a pencil icon for alternatives and a three-dot menu for price evidence and matching preferences. Basket review preserves the Digital Twin’s preferred products and offers an “Allow similar products” control. Comparisons show each store’s actual products, store-scoped alternative choices, verified/estimated totals and evidence details; estimates carry `~` and ranges. Upload-first navigation, responsive map/list fallback and receipt learning remain available. Run `node scripts/verify-unified-baskets.mjs` for a disposable-owner cloud/live smoke; see [the operating guide](https://github.com/ai-hackathon-bp/database/blob/main/docs/CANONICAL_BASKETS.md).

Everyday lists now receive default product suggestions with optional “Choose another product” and “Matching preferences”. Missing store prices can use clearly labeled planning estimates; cards/details distinguish unconfirmed availability and unknown return deposits. Run `node scripts/verify-recommendations.mjs` for the six-item Hungarian live regression and desktop/mobile screenshots (ignored `test-results/recommendations`). It creates and deletes its own guest and imports no prices.


## Digital Twin intelligence

The profile and preferences pages include an interactive preference graph, category signal/spending charts, signal provenance and intent resolution. Account metrics use confirmed receipts and retained preferences; the separate sample dataset is explicitly labeled and never changes saved data. Layouts support mobile, keyboard navigation and reduced motion. The Shopping Twin profile uses concise labels and a collapsible model summary, with actual account metrics shown once.

The developer catalog preview runs as a background job and recovers after a page reload. `node scripts/verify-catalog-maintenance.mjs` verifies it without applying merges. The shopping-Twin smoke accepts `BACKEND_CONTAINER` and `BACKEND_HEALTH_URL` when `RESTART_BACKEND=1` to target an isolated deployment; defaults retain the Windows setup.

`BASE_URL=http://localhost:5173 node scripts/verify-showcase-capture.mjs` exercises pasted-image upload, real cloud vision, Hungarian quantities and priced matching with a disposable guest. The synthetic input image is generated by the script.

Progressive map searches use owner-scoped background jobs. API, deployment order, limits and validation: [progressive comparison handoff](docs/handoffs/2026-12-06-progressive-comparison-08.md).

Receipt uploads now save automatically via `/receipts/ingest`; V20 records machine acceptance separately from manual review. Deployment and API details: [automatic receipt handoff](docs/handoffs/2026-12-06-automatic-receipts-08.md).
