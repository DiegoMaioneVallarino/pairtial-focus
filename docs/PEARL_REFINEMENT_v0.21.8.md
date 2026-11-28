# Pairtial Focus v0.21.8 — Adaptive Pearl

Base: v0.21.7. Preserves persisted stores and prior documents/tests.

## Implemented
- Global non-selectable interaction surface, with editable fields and code/document regions still selectable.
- Project palette updates color immediately in the existing project store. Name, description, due date and goal still use the normal Save flow.
- Home layout stretches rows to fill the viewport, with compact responsive minima, larger list typography, larger streak markers and overflow fallback for small windows.
- Development journey with 13 stages, no truncation to seven nodes. Right-button pointer capture pans horizontally. Previous/next and center buttons provide alternatives. Progress follows the active goal; the default mathematics goal remains in storage. Default demo users get a separately identified sample roadmap with four completed stages. Removing demo removes its roadmap, not real goals. Real development roadmap starts with no claimed completions.
- Agenda: week strip in header, data indicators for tasks/events, sessions and Git; selected day shared with week/day view and monthly calendar. Monthly calendar navigates across months. Project radial progress uses real task completion counts (not technical capabilities). Gradient cards and checkboxes, plus existing drag/drop and create controls.
- Sidebar quick action opens a project's existing Versions screen for uploading a new implementation, without bypassing baseline/verification requirements.

## Validation
- 17 smoke tests using in-memory Zustand adapter; new coverage for roadmap, removal of demo roadmap and immediate color store update.
- Syntax and local imports checked in 152 TS/TSX files, top-level syntax in 38 CSS files.
- Chromium static HTML layout fixture with actual CSS (not React): bottom chart edge at y=884/900 for 1920x900, 786/800 for 1600x800, 754/768 for 1440x768 and 638/650 for 1366x650. Narrower 1100x768 deliberately scrolls. Content may require additional scrolling in real application if text is long or configuration expanded.
- Full TypeScript type-check, Vite build, browser rendering of React, persistence hydration and real pointer interactions remain unverified because the source archive does not contain package.json, tsconfig or dependencies.
