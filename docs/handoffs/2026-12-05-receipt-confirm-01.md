# Receipt confirmation fix

Owner/integrator: Codex. Branch: codex/receipt-confirm-01. Worktree: /home/adytm/github/baskettwin-receipt-fix/frontend. Scope: frontend receipt review and dedicated regression tests. Backend/API/schema/configuration are unchanged; preserve parallel agents' changes and the existing shared deployment.

The reported400 response was the existing receipt-total validation, not account authorization. Receipt review first PATCHed the draft and updated its cached version, remounting the version-keyed editor before POST confirm completed. Its component-owned mutation state disappeared, so the error was invisible and pending state was lost. The save mutation now belongs to a receipt-ID-keyed parent that survives version changes. Confirmation sends the PATCH-returned version; subsequent retries use the saved revision. Receipt-ID changes isolate mutation state.

A client preflight displays receipt total, reviewed line sum and exact difference using cents, disables confirmation beyond the existing inclusive1HUF tolerance, and still allows draft saves. No amounts are changed automatically, and backend validation still rejects inconsistent totals. Users must correct OCR/manual totals against the printed receipt before confirmation.

Validation: initial error-visibility test failed on old code. All18 frontend tests, TypeScript/Vite build and seven full-stack browser tests passed (19.1 seconds). The new browser test uploads a receipt fixture, saves a mismatched draft, verifies actual backend400, corrects the total, exercises a second server validation error through the UI, and successfully retries with the current version. Desktop/mobile screenshots inspected; no overflow. Independent review passed. Existing lazy avatar bundle warning remains.

Only the isolated baskettwin-receipt-test project was used. Public shoppingt.win was not reachable through this environment's HTTP client (403); its receipt8 is not localhost receipt8. No real user receipt or purchase history was changed. Do not claim that Windows production has this fix until its actual updater deploys the new frontend.

The four repository Actions workflows currently run CI on GitHub-hosted Ubuntu. The user reports another updater for a Windows Docker laptop; its workflow link is needed to verify deployment. Pulls alone do not rebuild running containers or copy scraped data from another machine. From the laptop's database checkout, preserve its .env/Compose project/volumes and run:

```powershell
docker compose -f compose.yaml -f compose.live.yaml -f compose.cloud.yaml up -d --build --wait
py scripts/refresh-live-data.py --env-file .env --source all --wait
```

The latter can also be started in /dev. Full collection is resumable and bounded; inspect source coverage and repeat incomplete work as needed. Automatic daily collection requires the backend to be running. Do not restart containers on every updater poll.

Publication and CI links are recorded below after verification.
