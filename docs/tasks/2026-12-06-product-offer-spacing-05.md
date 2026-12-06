# Product offer spacing
Owner/integrator: Codex root in isolated baskettwin-map/frontend, codex/map-clusters-03. Clean 3af49a5 matches fetched origin/main. Own ProductOffer.tsx, new component CSS, extraction from profile.css and task/handoff. No overlapping local changes.

Fix adjacent price/store labels when opening the products route directly. Existing shared ProductOffer rules lived in lazy-loaded profile.css. Move them unchanged into CSS imported by ProductOffer, making the 6px vertical gap and typography independent of profile navigation. Validate production build and fresh desktop/mobile deep links. No API/dependency/runtime changes.

Complete: production build passed. Fresh Playwright pages at 1440px and 390px show 875 Ft and GRoby · Online price separated by 6px, with no overflow or page errors. Existing styles moved unchanged; no new tests for this low-impact styling fix.
