# Architecture

A journey is recorded, a ledger is worked out, detectors look at both, and the result is sealed in one file that can be checked again.

```
  page            capture             core                       host
 +------+  look  +---------+  facts  +---------------------+    +--------------------+
 | shop | -----> | snapshot| ------> | ledger -> detectors | -> | extension or runner|
 +------+        | origin  |         | pack   -> verify    |    | report, file, diff |
                 +---------+         +---------------------+    +--------------------+
```

## Packages

| Package | Does | Depends on |
|---|---|---|
| `core` | Money, ledger, detectors, pack, diff, all wording. No page, no Node, no browser. SHA-256 is passed in | Nothing |
| `capture` | Reads a page into an observation, finds who added each element, finds private areas | `core` |
| `ui` | Tokens, thread, report and shared views, and the viewer inside each pack | `core` |
| `extension` | Records in the merchant's own browser | `core`, `capture`, `ui` |
| `runner` | Command line, replay, timer experiments, GitHub Action | `core`, `capture`, `ui` |
| `site` | Public pages and the live demo | `core`, `capture`, `ui` |
| `lab` | The fictional shop, its planted cases and honest twins | Nothing, and no product code imports it |

`scripts/check-deps.mjs` enforces this. Packages are used from source: Node, Vitest, esbuild and Vite all read TypeScript directly, so there is no build order between them.

## The contract

`packages/core/src/contract` holds every shared type, built from validators. It is the only thing two packages have to agree on.

- **Facts:** `Observation`, `TimerReading`, `Journey`. Element ids carry their observation, as in `o3.r2`.
- **Conclusions:** `Ledger`, `Finding`, `Section`, `Assessment`.
- **File:** `PackData`, a chain of `ChainRecord`, the pictures and the seal.
- **Repeat:** `ReplayScript`, `AuditConfig`.

## What each package offers

`core`

```ts
parsePrice(text: string): Paise | null
formatRupees(amount: Paise): string
readLedger(journey: Journey): Ledger
assess(dossier: Dossier): Assessment
buildPack(input: { dossier; shots; version }, sha256): Promise<PackData>
openPack(pack: PackData): { dossier: Dossier; assessment: Assessment | null }
verifyPack(canonicalText: string, sha256): Promise<VerifyResult>
packFile(parts: { data: PackData; script: string; style: string; scriptHash: string; styleHash: string; title: string }): string
readPackFile(html: string): string            // the canonical text inside the file
diffPacks(before: PackData, after: PackData): Change[]
// from '@straight-audit/core/copy'
say(key, values?, deck?), sayFinding(finding, deck?), sayCheck(finding, deck?), sayOrigin(origin, deck?), culprit(origin)
```

`capture`

```ts
installAttribution(win): Attribution           // page's own world, before page scripts
linkAttribution(win, channel): Attribution     // extension's world, talks to the hook over a random channel
takeSnapshot(input: SnapshotInput): Observation
renumber(observation: Observation, seq: number): Observation
sameView(left: Observation, right: Observation): boolean
privateAreas(doc: Document, typed: TypedValues): Rect[]
paintOut(image: Blob, areas: Rect[], scale: number): Promise<{ webp: string; w: number; h: number }>
watch(options: WatchOptions): Watcher          // waits for the page to settle, then reports what changed
// built files
dist/page.js   sets globalThis.straightAudit for the runner and the demo
dist/hook.js   the attribution hook alone, for the extension
```

`ui`

```ts
Report, ThreadView, Mark, tokens.css           // shared views
createThread(canvas, options): Thread          // the cord: pins, knots, pull, pluck, quality steps
// built files
dist/viewer.js, dist/viewer.css                // drawn inside each pack file; reads <script type="application/json" id="pack">
```

`runner`

```
straight-audit replay --config straight-audit.json [--out pack.html] [--before pack.html] [--history folder] [--json]
straight-audit verify <pack.html> [--json]
straight-audit diff <before.html> <after.html> [--json]
straight-audit lab [--port 4600]
```

Exit codes: 0 done and nothing new found, 1 something new was found or a check failed, 2 wrong use, 3 the replay could not finish.

`lab`

```ts
startLab(port?: number, options?: { now?: () => number }): Promise<{ url: string; frameUrl: string; close(): Promise<void> }>
seededShop(seed: number): SeededShop            // a repeatable mix, with what is planted listed as truth
CASES: readonly LabCase[]                      // planted and honest cases, each with what is expected
```

## Decisions

See `docs/adr`. Each is short and says why.
