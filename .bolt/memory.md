# Project memory

## Product intent & audience

- Web app built with Vite + React; current focus is keeping the dev/preview environment running reliably.

## Brand personality & voice

- (Not yet established.)

## Visual design & UX direction

- No design direction established yet.

## Decisions, constraints & rationale

- Preview failure root cause: a build-related dependency required a newer engine than the project allowed, blocking install and startup.
- Fix: aligned the dependency version across both dependency manifests (package.json and lockfile) so installs succeed.
- Added a missing type-check command to enable clean verification.
- Verification pipeline: dependency install → type check → production build; all currently pass.
- Known non-blocking issues: warnings about older Node support and bundle size; accepted for now.

## Open questions & assumptions

- Bundle size warning unaddressed — may warrant chunking or dependency trimming later.
- Node/engine version policy not yet decided (whether to support older Node or require newer).
- The user's actual feature intent beyond fixing preview is unknown.