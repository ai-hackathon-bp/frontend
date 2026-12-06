# Product offer spacing — 2026-12-06

Frontend codex/map-clusters-03, based on 3af49a5. Root cause: shared price styles were only loaded by lazy Profile navigation. Moved the existing .product-offer CSS unchanged from profile.css to components/ProductOffer.css and imported it directly from ProductOffer.tsx. Direct product-page visits now have the same 6px price/store gap as profile cards.

Production TypeScript/Vite build passed (existing large-chunk advisory). Fresh Playwright deep links at 1440px and 390px verified the exact 875 Ft / GRoby · Online price example with 6px separation, no overflow and no page errors. No new tests for this styling fix; no API/schema/dependency change. Publish and rebuild the frontend using the existing live/cloud Compose stack. Preserve the local demo accounts and private environment.
