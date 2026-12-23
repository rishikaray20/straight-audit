# Status

Updated at each gate, so that work can go on from here after a stop. Measured values only.

| Gate | State | Date |
|---|---|---|
| Phase 0, contracts | Done | 2026-12-23 |
| Phase 1, ledger, capture, detectors and pack | Done | 2026-12-23 |
| Phase 1, lab, site, report, runner, extension | In progress | |
| Phase 2, integration | Not started | |
| Phase 3, hardening | Not started | |
| Phase 4, publish | Not started | |

## Targets missed

| Target | Measured | Note |
|---|---|---|
| Reading a page costs at most 4 times a bare walk of it | 4.05 times in processor time, 4.54 on the clock | `packages/capture/bench/observe.mjs`, 25 runs, on a machine that was doing other work. To be measured again in GitHub Actions |
| The right script is named when a framework draws later | 0 of 4 | `packages/capture/e2e/attribution.spec.ts`. The framework's own file is named and marked as a library. The other 7 ways of adding an element: 4 of 4 each |

## Open issues

None yet.
