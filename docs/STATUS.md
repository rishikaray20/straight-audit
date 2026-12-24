# Status

Updated at each gate, so that work can go on from here after a stop. Measured values only.

| Gate | State | Date |
|---|---|---|
| Phase 0, contracts | Done | 2026-12-23 |
| Phase 1, ledger, capture, detectors and pack | Done | 2026-12-23 |
| Phase 1, report, lab and site | Done | 2026-12-24 |
| Phase 1, runner and extension | In progress | |
| Phase 2, integration | Not started | |
| Phase 3, hardening | Not started | |
| Phase 4, publish | Not started | |

## Targets missed

| Target | Measured | Note |
|---|---|---|
| Reading a page costs at most 4 times a bare walk of it | 4.05 times in processor time, 4.54 on the clock | `packages/capture/bench/observe.mjs`, 25 runs, on a machine that was doing other work. To be measured again in GitHub Actions |
| The right script is named when a framework draws later | 0 of 4 | `packages/capture/e2e/attribution.spec.ts`. The framework's own file is named and marked as a library. The other 7 ways of adding an element: 4 of 4 each |
| No frame of the home page over 41.7 ms with the processor slowed 6 times | 1366 wide: pull 83.3, pieces coming apart 133.3, page opening 50.1, tabs 83.4, book closing 66.7. 390 wide: pull 50.1, tabs 50.1, book closing 66.7. The rest and every median pass | `packages/site/bench/frames.mjs`, on a machine that was doing other work. To be measured again on a quiet one, and worked on |
| Nothing on the home page moves by itself | Layout shift of 0.00135 at most | `packages/site/bench/lighthouse.mjs`. 0.1 is what browsers call good |
| Every journey of the practice shops walked in about a minute | 97 seconds | `packages/lab/test/walk.test.ts`, 184 cases |

## Changes to the answers of the lab

An answer that is changed after a run could hide a miss, so every change is listed here.

| Case | Was | Is | Why |
|---|---|---|---|
| `false-urgency/planted/zero-changes-nothing` | Found | Needs your eyes | The end of its timer never moves, and only a moved end is Found. Changed after the first full run, in which it counted as a miss |

## Open issues

None yet.
