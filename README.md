# BasketTwin frontend

React, TypeScript, Vite, Tailwind, TanStack Query and React Leaflet. Includes shopping list review, basket/map comparison, receipt reconciliation and an inspectable Digital Twin.

Follow [the full setup and demo guide](https://github.com/ai-hackathon-bp/database) to clone all three repositories side by side and run Docker Compose.

For local development use Node 22: `npm ci`, then `npm run dev`. Vite proxies `/api` to the backend on port 8080. Open http://localhost:5173.

Checks: `npm test`, `npm run build`. With the stack running, install Chromium with `npx playwright install chromium` and run `npm run test:e2e`. `VITE_` variables are public and must never contain secrets.

## Mobile shopping journey
The root now opens list capture directly. Guest shopping is restored on this browser; registration is optional and upgrades the guest without losing data. See docs/handoffs/2026-12-05-mobile-journey.md for routes, tests and limitations.

## Local AI
Runtime mode comes from /auth/config. Image scans and matching allow bounded inference time; extraction stays editable. The scripts/verify-local-ai.mjs script exercises actual inference. Normal E2E tests target the explicitly configured mock stack.
