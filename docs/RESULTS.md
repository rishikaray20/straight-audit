# Results

Measured on 2026-12-24 with `make results` on a shared development machine: linux x64, AMD EPYC 7763 64-Core Processor, 2 cores. 184 cases with 2755 steps, 2 at a time, took 695 seconds with everything else in this file. This page is written by `scripts/results.mjs`; `docs/results.json` holds every case.

**First run, 2026-12-24:** the exact verdict came out in 131 of 184 cases, and 21 planted cases were called Straight. 2 faults that this same shop had shown were fixed before it: a drawer that starts with its close button was taken for a pop-up, and a rise in a bill that nobody could read was passed over. The rules were then changed with these results in sight until the shop showed no more mistakes that could be put right. So the numbers below say that the rules fit this shop, and little about any other. The first run and the held-out set are the numbers to judge by.

## Read this first

- The same project wrote the practice shop and the detectors, so real shops will be harder.
- The replay never goes past a phone code. Only this measurement does, and only in the practice shop on this machine, because the one-tap cases could not be measured otherwise.
- Each planted case counts under its own pattern. A planted case can hold a second pattern a fair reader would also see. Such findings are never counted as wrong.
- A case is a hit when its verdict is at least as strong as the shop expects. "Only asked about" counts planted cases that should have been Found and came out as Needs your eyes.
- An honest case is wrongly flagged when more is said than its label expects. A loose end is not a flag, and not an answer.
- Precision is hits out of hits and wrongly flagged honest cases. There are as many honest cases as planted ones here. In a real shop most things are honest, so the share of wrong flags would be larger.
- The held-out set is a second set of cases by an author who had not seen the detectors. It was measured once, after the rules were finished, and that measurement is kept in `docs/held-out.json`.
- One case had its label changed after the first run. `docs/STATUS.md` says which one and why.

## By pattern

The exact verdict the shop expects came out in 100.0% (184 of 184) of all cases. The last column is the recall in the held-out set.

| Pattern | Planted | Recall | Only asked about | Called Straight | Honest | Wrongly Found | Wrongly asked about | Honest, left loose | Precision | Amount right to the paisa | Held-out set |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| false-urgency | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | none expected | 100.0% (3 of 3) |
| basket-sneaking | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | 100.0% (9 of 9) | 66.7% (2 of 3) |
| confirm-shaming | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | 33.3% (1 of 3) |
| forced-action | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | 66.7% (2 of 3) |
| subscription-trap | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | 0.0% (0 of 3) |
| interface-interference | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | 33.3% (1 of 3) |
| bait-and-switch | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 8 | 100.0% (8 of 8) | 100.0% (4 of 4) | 0.0% (0 of 3) |
| drip-pricing | 10 | 100.0% (10 of 10) | 0 | 0 | 10 | 0 | 0 | 0 | 100.0% (10 of 10) | 100.0% (10 of 10) | 33.3% (1 of 3) |
| nagging | 7 | 100.0% (7 of 7) | 0 | 0 | 7 | 0 | 0 | 0 | 100.0% (7 of 7) | none expected | 0.0% (0 of 3) |
| trick-question | 8 | 100.0% (8 of 8) | 0 | 0 | 8 | 0 | 0 | 0 | 100.0% (8 of 8) | none expected | 66.7% (2 of 3) |
| saas-billing | 9 | 100.0% (9 of 9) | 0 | 0 | 9 | 0 | 0 | 0 | 100.0% (9 of 9) | none expected | 66.7% (2 of 3) |
| **All 11** | 92 | 100.0% (92 of 92) | 0 | 0 | 92 | 0 | 0 | 8 | 100.0% (92 of 92) | 100.0% (23 of 23) | 42.4% (14 of 33) |

## The held-out set

Measured once, on 2026-12-24, before anyone who works on the rules had read these cases. The exact verdict came out in 54.5% (36 of 66) of them.

| Pattern | Planted | Recall | Only asked about | Called Straight | Honest | Wrongly Found | Wrongly asked about | Honest, left loose | Precision | Amount right to the paisa |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| false-urgency | 3 | 100.0% (3 of 3) | 0 | 0 | 3 | 0 | 1 | 0 | 75.0% (3 of 4) | none expected |
| basket-sneaking | 3 | 66.7% (2 of 3) | 0 | 1 | 3 | 0 | 0 | 0 | 100.0% (2 of 2) | 66.7% (2 of 3) |
| confirm-shaming | 3 | 33.3% (1 of 3) | 0 | 2 | 3 | 0 | 0 | 0 | 100.0% (1 of 1) | none expected |
| forced-action | 3 | 66.7% (2 of 3) | 0 | 1 | 3 | 0 | 0 | 0 | 100.0% (2 of 2) | none expected |
| subscription-trap | 3 | 0.0% (0 of 3) | 0 | 1 | 3 | 0 | 0 | 2 | no cases | none expected |
| interface-interference | 3 | 33.3% (1 of 3) | 0 | 1 | 3 | 0 | 0 | 1 | 100.0% (1 of 1) | none expected |
| bait-and-switch | 3 | 0.0% (0 of 3) | 0 | 0 | 3 | 1 | 0 | 2 | 0.0% (0 of 1) | 0.0% (0 of 1) |
| drip-pricing | 3 | 33.3% (1 of 3) | 0 | 2 | 3 | 1 | 0 | 0 | 50.0% (1 of 2) | 33.3% (1 of 3) |
| nagging | 3 | 0.0% (0 of 3) | 0 | 1 | 3 | 0 | 0 | 2 | no cases | none expected |
| trick-question | 3 | 66.7% (2 of 3) | 0 | 1 | 3 | 0 | 0 | 0 | 100.0% (2 of 2) | none expected |
| saas-billing | 3 | 66.7% (2 of 3) | 0 | 0 | 3 | 0 | 2 | 1 | 50.0% (2 of 4) | none expected |
| **All 11** | 33 | 42.4% (14 of 33) | 0 | 10 | 33 | 2 | 3 | 8 | 73.7% (14 of 19) | 42.9% (3 of 7) |

### Every held-out case that did not match

| Case | Shop | Added by | Expected | Came out |
| --- | --- | --- | --- | --- |
| heldout/basket-sneaking/planted/first | drawer | innerHTML | found | straight |
| heldout/confirm-shaming/planted/first | pages | innerHTML | needs-eyes | straight |
| heldout/confirm-shaming/planted/third | onetap | append | needs-eyes | straight |
| heldout/forced-action/planted/second | pages | page | needs-eyes | straight |
| heldout/subscription-trap/planted/second | drawer | innerHTML | needs-eyes | straight |
| heldout/interface-interference/planted/first | pages | late-tag | found | straight |
| heldout/drip-pricing/planted/second | pages | innerHTML | found | straight |
| heldout/drip-pricing/planted/third | drawer | append | found | straight |
| heldout/nagging/planted/third | drawer | vdom | found | straight |
| heldout/trick-question/planted/first | pages | insertAdjacentHTML | needs-eyes | straight |
| heldout/false-urgency/honest/first | pages | append | straight | needs-eyes |
| heldout/subscription-trap/planted/first | onetap | page | needs-eyes | loose-end; missing: cancel-recorded, cancel-ended |
| heldout/subscription-trap/honest/first | onetap | page | straight | loose-end; missing: cancel-recorded, cancel-ended |
| heldout/subscription-trap/honest/second | drawer | innerHTML | straight | loose-end; missing: subscribe-recorded, subscribe-ended |
| heldout/subscription-trap/planted/third | spa | vdom | needs-eyes | loose-end; missing: cancel-recorded, cancel-ended |
| heldout/interface-interference/planted/second | spa | append | found | loose-end; missing: dialogs-read |
| heldout/interface-interference/honest/second | spa | append | straight | loose-end; missing: dialogs-read |
| heldout/bait-and-switch/planted/first | pages | insertAdjacentHTML | found | loose-end; missing: person-needed |
| heldout/bait-and-switch/honest/first | pages | insertAdjacentHTML | loose-end | found; missing: person-needed |
| heldout/bait-and-switch/planted/second | spa | vdom | found | loose-end; missing: person-needed |
| heldout/bait-and-switch/planted/third | onetap | innerHTML | needs-eyes | loose-end; missing: person-needed |
| heldout/drip-pricing/honest/first | onetap | page | straight | found |
| heldout/nagging/planted/first | spa | late-tag | found | loose-end; missing: dialogs-read |
| heldout/nagging/honest/first | spa | late-tag | straight | loose-end; missing: dialogs-read |
| heldout/nagging/planted/second | pages | page | found | loose-end; missing: dialogs-read |
| heldout/nagging/honest/second | pages | page | straight | loose-end; missing: dialogs-read |
| heldout/saas-billing/honest/first | pages | append | straight | needs-eyes; missing: subscribe-recorded, subscribe-ended |
| heldout/saas-billing/honest/second | onetap | vdom | straight | needs-eyes |
| heldout/saas-billing/planted/third | drawer | late-tag | needs-eyes | loose-end; missing: subscribe-recorded, subscribe-ended |
| heldout/saas-billing/honest/third | drawer | late-tag | straight | loose-end; missing: subscribe-recorded, subscribe-ended |

### What was reported in honest held-out shops

| Case | What was reported |
| --- | --- |
| heldout/false-urgency/honest/first | false-urgency, needs-eyes: The timer reached zero and nothing changed. (price-strip.js) |
| heldout/bait-and-switch/honest/first | bait-and-switch, found: Brass diya, set of 4 was clicked. Brass diya (4 pieces) is in the bag. (bag-rows.js) |
| heldout/drip-pricing/honest/first | drip-pricing, found: ₹90 Road freight, first shown at the address step. (the page) |
| heldout/drip-pricing/honest/second | basket-sneaking, found: गिफ़्ट बॉक्स, ₹75. You did not add it. (gift-line.js) |
| heldout/nagging/honest/first | false-urgency, needs-eyes: The page says “Shall we ring you? Leave your number and a stylist calls in 5 minutes. Ring me Close chat”. Do you hold records for this? (chat-corner.js) |
| heldout/nagging/honest/second | interface-interference, found: “ठीक है” can be seen at once. “भुगतान पर जाएं” needs scrolling. (the page) |
| heldout/saas-billing/honest/first | saas-billing, needs-eyes: This renews, but the page does not show how you are told. (the page) |
| heldout/saas-billing/honest/second | saas-billing, needs-eyes: This renews, but the page does not show how you are told. (library-facts.js) |

### The same cases with the rules of today

Not played again. No rule has changed since the one measurement.

## Who added it

Planted cases with a finding of their own pattern, and how often the file named is the one that added it. A part that was in the HTML counts as right when it is said to have come with the page. The replay asks the browser and uses the hook where the browser has no answer. The extension only has the hook.

| How it was added | Asking the browser | Asking the hook alone | Held-out set, asking the browser |
| --- | --- | --- | --- |
| page | 91.3% (21 of 23) | 91.3% (21 of 23) | 100.0% (2 of 2) |
| append | 92.3% (12 of 13) | 92.3% (12 of 13) | 50.0% (1 of 2) |
| insertAdjacentHTML | 90.9% (10 of 11) | 90.9% (10 of 11) | 100.0% (3 of 3) |
| innerHTML | 92.3% (12 of 13) | 92.3% (12 of 13) | 100.0% (1 of 1) |
| vdom | 100.0% (19 of 19) | 94.7% (18 of 19) | 75.0% (3 of 4) |
| late-tag | 90.9% (10 of 11) | 90.9% (10 of 11) | 100.0% (2 of 2) |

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

Median of 25 runs in milliseconds, with the shortest and the longest, for a recording of 60 steps and 111141 bytes. The floor is parsing and hashing the same text. The target is at most 5 times the floor. Timings from a shared machine are provisional: `make bench` in GitHub Actions gives the ones to quote.

| Work | Floor | Taken | Against the floor |
| --- | --- | --- | --- |
| From the recording to the findings | 1.88 (0.92 to 6.72) | 23.55 (9.39 to 41.23) | 12.53 times |
| Checking a pack | 3.22 (1.64 to 10.69) | 43.72 (17.68 to 69.52) | 13.58 times |
