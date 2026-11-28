# Pairtial Focus v0.21.6 — Pearl material refinement

## Base and scope
- v0.21.5 retained; no dependency or persistence key migration.
- Reference: comparison screenshot (current implementation on left, desired on right) and uploaded Pairtial Style Brand studio source.
- Dashboard layout unchanged except the requested Git activity mosaic below reminders.

## Implemented
- `src/styles/pearl-brand-bridge.css`: scoped, local compatibility layer for Pearl catalog's nested ring, bevel and face; warm orange material, translucent outer halos, controls, project cards, search/tabs class mapping, milestone node glass/clear/light/rim/face stack.
- `PearlArt.tsx`: separate warm streak landscape with white fade, and flowing peach/pink/violet sidebar ribbons; vector art, no raster background.
- `CommitMosaic.tsx`: 12 weeks, Monday-to-Sunday columns, deduplicated imported Git commits, five orange gradients, borderless rounded cells, tooltips and subdued future dates.
- `pearl-demo.ts` / `DemoControl.tsx`: automatically seed identifiable demo fixtures once per local browser, 3 demo projects, 5 tasks, completed sessions dated relative to current week, sample Git history and deliveries. If neither real timer nor Sense active, start a 25-minute demo timer with 7 minutes of simulated elapsed time. Header control removes or reloads fixtures. Existing real records are not replaced; demo IDs are excluded from XP and achievement calculations. Finishing demo timer retains demo ID prefix. Removal detaches remaining real tasks/sessions referencing demo projects, removes planner blocks for demo tasks. Demo project workspace edits are discarded with its removal.

## Source integration boundary
The supplied `src(20261128-002836).zip` contains `PearlExamples.tsx`, `pearl-examples.css`, `catalog.json` and the studio; its `src/main.tsx` imports `@pairtial/style-brand` externally. The package distribution CSS and package manifest are not in the archive. The local bridge follows the visible class/markup contract; it is not the official package CSS. Replace bridge material definitions with official exports when provided, and check for class collisions. No new npm dependency is required for this patch.

## Verification
- 12 domain smoke tests pass with an in-memory Zustand adapter (including three new demo tests).
- Syntax transpilation: 148 TS/TSX files, zero syntax errors. PostCSS parsing: 36 CSS files, zero syntax errors.
- Full TypeScript typecheck, Vite build, browser rendering, pixel-level fidelity and actual Zustand browser hydration not verified: base ZIP does not include package.json, dependencies or Vite/TS configuration.
- Demo statistics are simulated and not evidence of real work. Remove demo using header control before real tracking.
