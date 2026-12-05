# Receipt confirmation fix

Owner/integrator: Codex. Branch: codex/receipt-confirm-01. Worktree: /home/adytm/github/baskettwin-receipt-fix/frontend. Scope: frontend receipt review and dedicated regression tests. Backend/API/schema/configuration are unchanged; preserve parallel agents' changes and the existing shared deployment.

The reported400 response was the existing receipt-total validation, not account authorization. Receipt review first PATCHed the draft and updated its cached version, remounting the version-keyed editor before POST confirm completed. Its component-owned mutation state disappeared, so the error was invisible and pending state was lost. The save mutation now belongs to a receipt-ID-keyed parent that survives version changes. Confirmation sends the PATCH-returned version; subsequent retries use the saved revision. Receipt-ID changes isolate mutation state.

A client preflight displays receipt total, reviewed line sum and exact difference using cents, disables confirmation beyond the existing inclusive 1 HUF tolerance, and still allows draft saves. No amounts are changed automatically, and backend validation still rejects inconsistent totals. Users must correct OCR/manual totals against the printed receipt before confirmation.

Validation: initial error-visibility test failed on old code. All 18 frontend tests, TypeScript/Vite build and seven full-stack browser tests passed (19.1 seconds). The new browser test uploads a receipt fixture, saves a mismatched draft, verifies actual backend HTTP 400, corrects the total, exercises a second server validation error through the UI, and successfully retries with the current version. Desktop/mobile screenshots inspected; no overflow. Independent review passed. Existing lazy avatar bundle warning remains.

Only the isolated baskettwin-receipt-test project was used, and it and its disposable volumes were removed afterward. Public shoppingt.win was not reachable through this environment's HTTP client (403); its receipt 8 is not localhost receipt 8. No real user receipt or purchase history was changed. Do not claim that Windows production has this fix until its actual updater deploys the new frontend.

The four repository Actions workflows currently run CI on GitHub-hosted Ubuntu. The user clarified that a local Windows BasketTwin-Deploy task polls all four main branches every minute and rebuilds/restarts/health-checks on commit or private .env changes. This is separate from GitHub CI and should deploy this frontend automatically after a successful update; the task script itself was not inspected. Pulls alone do not rebuild running containers or copy scraped data from another machine. From the laptop's database checkout, preserve its .env/Compose project/volumes and run:

```powershell
docker compose -f compose.yaml -f compose.live.yaml -f compose.cloud.yaml up -d --build --wait
py scripts/refresh-live-data.py --env-file .env --source all --wait
```

The latter can also be started in /dev. Full collection is resumable and bounded; inspect source coverage and repeat incomplete work as needed. Automatic daily collection requires the backend to be running. Do not restart containers on every updater poll.

Parallel-agent update: database commit c28959d published [the Windows V18/six-item diagnosis](https://github.com/ai-hackathon-bp/database/blob/c28959d3d733071fd182fdeccf28c5d11742f039/docs/handoffs/2026-12-05-list-coverage-04.md). It verifies backend d598bb7/V18 and an 8,500-product local canonical catalog. It distinguishes compound hard-cheese categorization/cold-cut retrieval defects from missing physical candy price evidence; a full refresh cannot by itself repair those code defects. Its files and backend implementation were not modified by receipt-confirm-01. The cross-repository CI dispatched for this fix uses that newer database documentation commit and current frontend main.

## Published verification

- Frontend implementation: [2e34043](https://github.com/ai-hackathon-bp/frontend/commit/2e34043c11dde80143df32db7d2d8a82f633d990), published to main.
- [Frontend CI passed](https://github.com/ai-hackathon-bp/frontend/actions/runs/47550001192): all 18 tests and production build.
- [Full-stack integration passed](https://github.com/ai-hackathon-bp/database/actions/runs/47550012892): seven browser tests, using database c28959d and the receipt fix on frontend main.
- Final follow-up is documentation only; redundant CI is skipped. Isolated test containers/volumes are removed; the shared Linux deployment was not restarted.

Next owner: Windows BasketTwin-Deploy operator can confirm its successful update includes frontend 2e34043 or later, then reload the receipt page and correct the mismatch against the printed receipt. Backend matching/data coverage work remains with its separate owner. No permission request or data deletion is required for this frontend fix.
