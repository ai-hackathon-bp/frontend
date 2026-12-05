# BasketTwin frontend

React, TypeScript, Vite, Tailwind, TanStack Query and React Leaflet. Includes shopping list review, basket/map comparison, receipt reconciliation and an inspectable Digital Twin.

Follow [the full setup and demo guide](https://github.com/ai-hackathon-bp/database) to clone all three repositories side by side and run Docker Compose.

For local development use Node 22: `npm ci`, then `npm run dev`. Vite proxies `/api` to the backend on port 8080. Open http://localhost:5173.

Checks: `npm test`, `npm run build`. With the stack running, install Chromium with `npx playwright install chromium` and run `npm run test:e2e`. `VITE_` variables are public and must never contain secrets.
