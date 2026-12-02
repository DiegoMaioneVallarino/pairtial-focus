# Build Health — v0.38.0 (partial stabilization)

From the trusted Glass source directory on Windows, run `npm ci`, `npm --prefix desktop ci`, then `npm run health:verify`. The installation commands may execute dependency install scripts; only use a trusted source and lockfile. `npm run health` is a read-only diagnostic except for a temporary write probe and the JSON report; it does not compile, install or run project scripts. `health:verify` additionally runs local TypeScript, Vite production build, automated suites and the installed Electron binary version probe. It does not launch the GUI. The report is saved as `build-health-report.json` (ignored by Git); review it before sharing because compiler logs may contain paths. The command returns nonzero for failures or blocked checks. Manual GUI acceptance remains independent even after a successful command.

Environment Manager now checks the existing restricted IPC status and exports a structured environment report. It does not install tools or grant project permissions. The source-root temporary probe does not certify permissions in every project. Direct dependency version equality with lockfile is not semver or full transitive compatibility verification; `npm ci` and actual builds are required.

## Acceptance in this delivery
- 71/71 automated suites, using the environment's global TypeScript for tests only.
- Desktop/agent/script syntax and changed TSX transpilation passed; neither establishes full type correctness.
- Offline npm ci failed (ENOTCACHED, zustand 5.0.15); local TypeScript, Vite and Electron unavailable. No dependency versions changed to bypass this restriction.
- TypeScript error remediation, production build, actual Electron IPC GUI verification and Windows acceptance are still open. No release certification.
- Next: run the verification on the actual Windows installation and fix any reported errors before closing Build Health.
