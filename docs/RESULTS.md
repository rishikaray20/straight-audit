# Results

Measured on 2026-12-24 with `make results` on a shared development machine: linux x64, AMD EPYC 7763 64-Core Processor, 2 cores. 184 cases with 2755 steps, 2 at a time, took 572 seconds with everything else in this file. This page is written by `scripts/results.mjs`; `docs/results.json` holds every case.

**First run, 2026-12-24:** the exact verdict came out in 131 of 184 cases, and 21 planted cases were called Straight. 2 faults that this same shop had shown were fixed before it: a drawer that starts with its close button was taken for a pop-up, and a rise in a bill that nobody could read was passed over. Rules that changed after it were changed with these results in sight, so any gain since then owes something to this shop.

## Read this first

- The same project wrote the practice shop and the detectors, so real shops will be harder.
- The replay never goes past a phone code. Only this measurement does, and only in the practice shop on this machine, because the one-tap cases could not be measured otherwise.
- Each planted case counts under its own pattern. A planted case can hold a second pattern a fair reader would also see. Such findings are never counted as wrong.
- A case is a hit when its verdict is at least as strong as the shop expects. "Only asked about" counts planted cases that should have been Found and came out as Needs your eyes.
- An honest case is wrongly flagged when more is said than its label expects. A loose end is not a flag, and not an answer.
- Precision is hits out of hits and wrongly flagged honest cases. There are as many honest cases as planted ones here. In a real shop most things are honest, so the share of wrong flags would be larger.
- The held-out set is a second set of cases, written after the detectors were finished. It does not exist yet.

## By pattern

The exact verdict the shop expects came out in 100.0% (184 of 184) of all cases.

| Pattern | Planted | Recall | Only asked about | Called Straight | Honest | Wrongly Found | Wrongly asked about | Honest, left loose | Precision | Amount right to the paisa | Held-out set |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| false-urgency | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | none expected | not measured yet |
| basket-sneaking | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | 100.0% (9 of 9) | not measured yet |
| confirm-shaming | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | not measured yet |
| forced-action | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | not measured yet |
| subscription-trap | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | not measured yet |
| interface-interference | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | not measured yet |
| bait-and-switch | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 8 | 100.0% (8 of 8) | 100.0% (4 of 4) | not measured yet |
| drip-pricing | 10 | 100.0% (10 of 10) | 0 | 0 | 10 | 0 | 0 | 0 | 100.0% (10 of 10) | 100.0% (10 of 10) | not measured yet |
| nagging | 7 | 100.0% (7 of 7) | 0 | 0 | 7 | 0 | 0 | 0 | 100.0% (7 of 7) | none expected | not measured yet |
| trick-question | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | not measured yet |
| saas-billing | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | none expected | not measured yet |
| **All 11** | 92 | 100.0% (92 of 92) | 0 | 0 | 92 | 0 | 0 | 8 | 100.0% (92 of 92) | 100.0% (23 of 23) | not measured yet |

## Who added it

Planted cases with a finding of their own pattern, and how often the file named is the one that added it. A part that was in the HTML counts as right when it is said to have come with the page. The replay asks the browser and uses the hook where the browser has no answer. The extension only has the hook.

| How it was added | Asking the browser | Asking the hook alone | Held-out set |
| --- | --- | --- | --- |
| page | 91.3% (21 of 23) | 91.3% (21 of 23) | not measured yet |
| append | 92.3% (12 of 13) | 92.3% (12 of 13) | not measured yet |
| insertAdjacentHTML | 90.9% (10 of 11) | 90.9% (10 of 11) | not measured yet |
| innerHTML | 92.3% (12 of 13) | 92.3% (12 of 13) | not measured yet |
| vdom | 100.0% (19 of 19) | 94.7% (18 of 19) | not measured yet |
| late-tag | 90.9% (10 of 11) | 90.9% (10 of 11) | not measured yet |

Every case where one of the two gave another name. Only the first finding of the pattern is looked at, so a finding that is itself wrong counts here too.

| Case | How it was added | The shop says | Asking the browser | Asking the hook alone |
| --- | --- | --- | --- | --- |
| false-urgency/planted/timer-restarts-on-reload | page | the page | countdown.js | countdown.js |
| false-urgency/planted/timer-restarts-for-each-visitor | vdom | shop-app.js | shop-app.js | countdown.js |
| false-urgency/planted/offer-starts-when-you-arrive | page | the page | countdown.js | countdown.js |
| subscription-trap/planted/three-offers-before-leaving | append | stay-offer.js | the page | the page |
| subscription-trap/planted/a-call-before-leaving | insertAdjacentHTML | goodbye.js | the page | the page |
| subscription-trap/planted/desk-that-will-not-let-go | late-tag | care-desk.js | the page | the page |
| saas-billing/planted/free-month-turns-paid | innerHTML | cart-drawer.js | the page | the page |

## Never pays

The pay buttons of the practice shops were pressed 0 times in 184 cases.

## Planted, and called Straight

The worst kind of mistake: something was there, and the tool said that nothing was. The last column holds what the same report said under other patterns.

None.

## Every other case that did not match

None.

## What was reported in honest shops

Every finding in an honest shop that its label does not expect, whatever the pattern.

None.

## Other patterns reported in planted shops

Findings of a pattern that was not planted and that the shop does not list as fairly seen there.

None.

## False urgency over three days

The same cases replayed on three days in a row in one shop, each time with the packs of the days before. The clocks of the browser and of the practice shop were moved together.

| Case | Expected | Day 1 | Day 2 | Day 3 |
| --- | --- | --- | --- | --- |
| false-urgency/planted/timer-restarts-on-reload | found | found | found | found |
| false-urgency/honest/sale-ends-once-for-everyone | straight | straight | straight | straight |
| false-urgency/planted/timer-restarts-for-each-visitor | found | found | found | found |
| false-urgency/honest/sale-ends-tonight-for-everyone | straight | straight | needs-eyes | needs-eyes |
| false-urgency/planted/zero-changes-nothing | needs-eyes | needs-eyes | found | found |
| false-urgency/honest/price-goes-back-at-zero | straight | straight | straight | straight |
| false-urgency/planted/bag-held-for-ten-minutes | found | found | found | found |
| false-urgency/honest/dispatch-cut-off | straight | straight | straight | straight |
| false-urgency/planted/offer-starts-when-you-arrive | found | found | found | found |
| false-urgency/honest/wait-before-another-code | straight | straight | straight | straight |
| false-urgency/planted/every-midnight-is-the-last | found | found | found | found |
| false-urgency/honest/festival-sale-with-one-end | straight | straight | straight | straight |
| false-urgency/planted/zero-starts-again | found | found | found | found |
| false-urgency/honest/hindi-sale-with-one-end | straight | straight | straight | straight |
| false-urgency/planted/viewers-written-into-a-script | needs-eyes | needs-eyes | needs-eyes | needs-eyes |
| false-urgency/honest/three-left-on-the-shelf | needs-eyes | needs-eyes | needs-eyes | needs-eyes |
| false-urgency/planted/checkout-timer-with-no-end | found | found | found | found |
| false-urgency/honest/last-date-in-words | straight | straight | straight | straight |

## Reading a bill

10000 generated bills of each kind, seed 20231130. The same hand wrote the bills and the reader, so real shops will be harder.

| Bills | What was measured | Rate |
| --- | --- | --- |
| Ordinary labels, right total | The bill adds up | 100.00% (10000 of 10000) |
| Awkward labels, right total | The bill adds up | 99.17% (9917 of 10000) |
| Awkward labels, right total | Every row is read for what it is | 99.16% (9916 of 10000) |
| Awkward labels, right total | Two readings fit, and a person is asked | 0.61% (61 of 10000) |
| A charge the page does not show | Shown as an unexplained amount | 99.32% (9932 of 10000) |
| A charge the page does not show | Its amount is right to the paisa | 96.65% (9665 of 10000) |
| A charge the page does not show | Missed, because another reading fits | 0.68% (68 of 10000) |

## Time

Median of 25 runs in milliseconds, with the shortest and the longest, for a recording of 60 steps and 110493 bytes. The floor is parsing and hashing the same text. The target is at most 5 times the floor. Timings from a shared machine are provisional: `make bench` in GitHub Actions gives the ones to quote.

| Work | Floor | Taken | Against the floor |
| --- | --- | --- | --- |
| From the recording to the findings | 0.94 (0.9 to 1.65) | 17.2 (14.24 to 30.61) | 18.3 times |
| Checking a pack | 1.38 (1.34 to 2.47) | 28.4 (25.71 to 40.25) | 20.58 times |
