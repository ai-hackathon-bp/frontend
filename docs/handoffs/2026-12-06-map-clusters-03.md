# Map clusters and selected-shop items — 2026-12-06

Frontend: codex/map-clusters-03 in /home/adytm/github/baskettwin-map/frontend, based on main a9fc261. No dependency/API/backend/schema changes.

Nearby shops group into numbered markers, with eligible clusters showing the lowest complete basket price (from, with ~ for estimates). Clicking or keyboard-activating a cluster zooms to its shops; zooming splits groups. A spatial grid accelerates proximity searches without creating boundary gaps. At maximum zoom, overlapping shops spread out with connecting lines and separately clickable 44 px targets; larger groups use a compact grid.

Only the selected store card renders its inline item section: actual product names, package quantities, line prices, estimate/unknown indicators. Selecting another shop replaces the open section; repeated map selection reveals the current card again. Long item lists remain scrollable, and mobile results have more room. Full basket details/actions remain available from the card arrow. Blue Positron styling, radius mask and no map popups are preserved.

Validation: production Docker/Vite/TypeScript build passed; 38 unit tests and 12 Playwright browser journeys passed. New coverage checks exact cluster membership, zoom splitting, cross-grid-boundary proximity, partial-price exclusion, 12 overlapping shops, single-open basket items, repeated selection, mobile scroll/widths, keyboard selection and map/raster fallback. Existing full shopping/receipt learning loop passes. Independent deepseek_review approved after verifying overlap fixes with groups of 2–100 shops. Actual OpenFreeMap tile screenshots inspected at 1440/390 with no browser errors; artifacts outside Git in /home/adytm/github/baskettwin-map/docs/screenshots/clusters-discover-*.png.

The local live stack keeps the same backend/database/private environment. Rebuild only the frontend using the existing Compose setup and map worktree override. Windows auto-updater needs no additional commands or migration. The separate baskettwin-map-test stack is stopped after verification; its volumes never contain live data.
