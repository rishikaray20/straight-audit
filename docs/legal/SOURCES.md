# Legal sources

Both primary texts were fetched from the Department of Consumer Affairs on 23 December 2026 and read in full in English.

| Text | Gazette ID | Fetched from | SHA-256 of the file |
|---|---|---|---|
| Guidelines for Prevention and Regulation of Dark Patterns, 2023, notified 30 November 2023 | CG-DL-E-30112023-250339 | [consumeraffairs.gov.in](https://consumeraffairs.gov.in/public/upload/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns,%202023_1732707717.pdf) | `5961a07f1bc0778ee362165b262cd29cd99291ac76bd8b79bb2fa2bd50aa0472` |
| Consumer Protection (E-Commerce) (Amendment) Rules, 2026, G.S.R. 789(E), notified 9 September 2026 | CG-DL-E-10092026-276125 | [consumeraffairs.gov.in](https://consumeraffairs.gov.in/public/upload/admin/cmsfiles/whatsnews/E_Commerce_Amendment_Rules_2026_2026-09-11_18-12-39.pdf) | `78b0b8de1b6c0e9c8b9c639e4b2bc17ec65abcb807b34690529129e2a3014ab3` |

Two other official hosts, consumeraffairs.nic.in and doca.gov.in, did not answer from the build machine. egazette.gov.in answered with a certificate the machine could not verify, so nothing was taken from it.

The digits in the English pages of the 2026 file are lost when its text is extracted, so the rule number, the sub-rule numbers and the start date below were read from the page images.

## What Rule 4(15) says

> Every e-commerce entity shall comply with the Guidelines for Prevention and Regulation of Dark Patterns, 2023 and also conduct yearly self-audit to ensure that its platform is free from dark patterns and a certificate to this effect shall be displayed prominently.

The rules come into force on 1 January 2027. They do not say how the audit is to be done, what record to keep, who signs, or what the certificate looks like. This project records evidence. It does not produce a certificate, and nothing it writes is legal advice.

## What the thirteen definitions changed in this tool

The first plan was written from a summary. Reading Annexure 1 changed it in these places.

| Pattern | What the text says | What the tool does about it |
|---|---|---|
| False urgency | Covers false popularity and false scarcity, not only timers | Stock, viewer and popularity claims are each listed with a question |
| Basket sneaking | Covers donations added without consent. Leaves out free samples, free services and "necessary fees" disclosed at the time of purchase, which include delivery, gift wrapping and government taxes | A fee is judged under drip pricing, not here. Free and chosen items are left out |
| Forced action | Also covers having to buy something else, and being asked for more personal information than the order needs | Unrelated purchases are reported beside sign-ups, apps and fields |
| Subscription trap | Also covers a free subscription that asks for payment details | Reported when a subscription journey shows it |
| Interface interference | Also covers a close icon that opens something else | Not tested. Listed in `docs/LIMITS.md` |
| Bait and switch | Covers an item that turns out to be unavailable with a dearer one offered | An "out of stock" notice after the click is reported as a question |
| Drip pricing | Also covers charging more than the checkout showed, "free" things that are not, and paying again to use what was paid for. The exclusion for third-party sellers is for marketplaces only | The tool stops before payment, so a charge that differs from the checkout cannot be seen. Listed in `docs/LIMITS.md` |
| Disguised advertisement | Includes misleading advertisements as defined in the Act | Asked as a question |
| Nagging | Names no number of times. Includes a request with no way to say no | Three times is this project's threshold, not the law's |
| SaaS billing | Includes a trial that turns into a paid plan without notice | Trial wording without the amount or a reminder is reported when a subscription journey shows it |

Annexure 1 says of itself that its practices and illustrations "provide only guidance and shall not be construed as an interpretation of law". The thresholds this tool uses are its own and are published in `docs/LIMITS.md`.

## Close by, and not covered

- **Rule 4(12)** asks for sponsored listings to be clearly identified. The tool asks about this under disguised ads.
- **Rule 4(13)** asks for the lowest price of the last thirty days beside a reduced price. That needs a price log, which is in `docs/ROADMAP.md`.
- **Rule 5(7)** bars marketplaces from collecting bundled fees for unrelated services. The ledger shows each fee and does not judge this.
