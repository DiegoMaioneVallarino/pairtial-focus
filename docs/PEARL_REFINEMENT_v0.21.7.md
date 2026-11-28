# Pairtial Focus v0.21.7 — Compact Pearl

Base: v0.21.6. All persisted keys, demo controls, routes, development evidence and timer logic remain intact.

## Implemented
- Main sidebar only exposes operations, agenda, projects and data explorer; legacy modules are accessible via the collapsed “Más herramientas” section. No routes removed.
- Original warm SVG landscapes in sidebar and streak; full SVG viewport mapping and white fade on the weekday row.
- Static chromatic focus dial retained; extra purple elapsed/progress arc and running glow removed. Timer behavior unchanged.
- `journey-path.ts`: cubic Bézier segments, shared node coordinates, prefix path for progress. Completed, available and locked milestones remain interactive as before.
- Original provisional vector project marks, with SVG import/removal in Project > edit. Optional `logoSvg` field uses existing project persistence. Images are rendered via `img`, with a 64 KB limit and rejection of malformed or active SVG content. No official logos supplied.
- Recent activity timeline, improved task checkbox materials and per-category chromatic gradients in distribution ring.
- `pearl-compact.css`: home-scoped responsive density, layered control materials and short-screen rules. Dashboard shows up to two reminders and three recent events (project view still shows four); full records preserved in corresponding modules.
- Existing local Pearl adapter retained; external official CSS was not present in supplied studio source.

## Validation
- All 150 TS/TSX sources parse; all 37 CSS files parse via PostCSS; local imports resolve.
- 14/14 domain smoke checks with simulated Zustand adapter, including 2 new path tests.
- Chromium layout fixture using the actual CSS and representative dashboard markup, not a running React application. Tested desktop viewport sizes and narrow reflow. Short or narrow windows may still require scrolling rather than hiding content.
- Full Vite build, React typecheck, persistence in browser and real application screenshot comparison pending: source archive has no package manifest or installed React/Vite dependencies.
