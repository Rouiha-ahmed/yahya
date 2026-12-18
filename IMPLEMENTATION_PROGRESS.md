# Inventory & Categories implementation progress

- [x] Phase 1 — Diagnose existing inventory, order lifecycle, and category tree.
- [x] Phase 2 — Add auditable/idempotent inventory persistence and actions.
- [x] Phase 3 — Complete order/storefront inventory integration and alerts.
- [x] Phase 4 — Build the inventory dashboard, filters, exports, and modals.
- [x] Phase 5 — Replace invalid category disclosure markup with a controlled tree.
- [x] Phase 6 — Complete category ordering, moving, menus, and safe deletion UX.
- [x] Phase 7 — Run migration checks, tests, browser validation, lint, types, and build.

Current diagnosis: the stock action cannot select variants, silently discards validation failures, and movements lack before/after quantities and idempotency. Existing order flow reserves at checkout, consumes at shipment, releases pre-shipment cancellation, and restores approved returns. Category leaf nodes render `<details>` without `<summary>`, causing browser-generated “Details” labels; expansion is not controlled or remembered.

Implemented: serializable and idempotent stock adjustments, one shipment/return ledger with before/after balances, deduplicated alerts, variant-aware storefront availability, the inventory dashboard and protected exports, plus a controlled category tree with remembered expansion, ancestor-revealing search, action menus, drag/drop, and cycle-safe relocation.

## Product image gallery

- [x] Inspect Git status, previous gallery changes, ordered image data, and Next.js image/client documentation.
- [x] Complete navigation, thumbnail synchronization, swipe, fullscreen dialog, zoom, and fallback handling.
- [x] Add regression tests and run lint, typecheck, tests, and production build. Lint and typecheck passed, 80 tests passed (7 gallery tests), 3 existing database integration tests skipped because TEST_DATABASE_URL was unset, and production build passed.
- [x] Verify desktop and mobile browser interactions using temporary fixtures and a real product page with zero images. Removed the fixture route after testing.

Production-server smoke test passed at 1280px and 390px on an existing product detail page. No database records were created or modified for gallery verification.
