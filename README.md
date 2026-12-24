# Straight Audit

Straight Audit follows the checkout of an Indian online shop the way a customer would, and shows every rupee that was added on the way and which script added it. It looks for the 13 dark patterns described in the 2023 guidelines and writes a dated report that anyone can check again.

![A report: the price as a line that climbs at each step where something was added, with a knot at each climb](docs/pictures/report.webp)

**New to this? Start with [docs/START_HERE.md](docs/START_HERE.md).** It begins with a story about a kurta and ends with you changing the code.

Try it without installing anything: <https://rishikaray20.github.io/straight-audit/>

## Who it is for

People who run an online shop, or build one, and want to know what their own checkout does. From 1 January 2027 a large part of them have to look at this every year ([sources](docs/legal/SOURCES.md)). Themes, apps and pasted scripts add fees, timers and ticked boxes that the owner may never have seen.

It gives evidence. It does not say whether a shop meets the law, and it is not a certificate.

## What it does

- **Follows the price.** Each step's bill is read and added up in whole paise. Money that no row explains is shown, never rounded away.
- **Names the script.** Each added row, timer, box and pop-up is traced to the file that put it there, or to the page itself.
- **Says what it did not test.** There are four answers: Found, Needs your eyes, Straight and Loose end. A step that was not recorded is a loose end, never a pass.
- **Seals the evidence.** The report is one HTML file. Its records are chained by hash, and `verify` works out every finding again from the facts inside.
- **Repeats the walk.** A recorded journey can be replayed on your computer or in GitHub Actions, and two reports can be compared.

It never presses a pay button, never solves a captcha and sends nothing anywhere.

## Use it

You need Node 22.18 or newer, and Linux, macOS or Windows with WSL. [docs/START_HERE.md](docs/START_HERE.md) has every step from nothing.

```
git clone https://github.com/rishikaray20/straight-audit.git
cd straight-audit
make setup
make build
```

**In your browser.** Open `chrome://extensions`, switch on Developer mode, choose Load unpacked and pick `packages/extension/dist/chromium`. Open your shop, press the toolbar button and then Record. Shop as a customer would and stop before you pay.

**From the command line.**

```
npx straight-audit replay --config straight-audit.json --out report.html
npx straight-audit verify report.html
```

**In GitHub Actions.** See [docs/FIELD_PROTOCOL.md](docs/FIELD_PROTOCOL.md) for how to audit a shop, and `action.yml` for the inputs. The Action fails only when something new is Found.

## How well it works

<!-- results -->
On shops it had never met, it gave the right answer in **36 of 66** cases, and called 10 of 33 planted patterns Straight. Read a Straight from it as "nothing seen", not as "nothing there".

| | Practice shop, which the rules were tuned on | Held-out set, measured once |
|---|---|---|
| Exact verdict | 184 of 184 (131 of 184 on the first run) | 36 of 66 |
| Planted patterns caught | 92 of 92 | 14 of 33 |
| Planted patterns called Straight | 0 of 92 (21 on the first run) | 10 of 33 |
| Honest shops wrongly flagged | 0 of 92 | 5 of 33 |
| Amounts right to the paisa | 23 of 23 | 3 of 7 |

The held-out cases were written by an author who had not seen the detectors. No rule has changed since they were measured.
<!-- /results -->

The same project wrote the practice shop and the detectors, so real shops will be harder. [docs/RESULTS.md](docs/RESULTS.md) has every case, including each planted one that was missed.

## Limits

The ones that matter most. [docs/LIMITS.md](docs/LIMITS.md) has them all.

- It stops before payment, so a charge that differs from the checkout is not caught.
- One journey is one journey. Another phone, city or day may see something else.
- When a framework draws an element later, only the framework's own file can be named.
- It cannot tell whether "only 2 left" is true. It asks whether there are records.
- A payment frame from another company is not read unless you allow it. Until then it is a loose end.

Targets that were missed are in [docs/STATUS.md](docs/STATUS.md), with what was measured.

## Related tools

| | What it does | Differs from this |
|---|---|---|
| [Dark Radar](https://github.com/dakidarts/dark-radar) | An open source Firefox add-on for shoppers. It marks countdowns, pressing words, ticked boxes and hidden costs on any site | Works on any page without setting up. Its description does not mention following one checkout or adding up a bill |
| Jagriti app and dashboard, Department of Consumer Affairs | Shoppers report a page to the authority | For complaints about a shop, not for a shop's own check |
| [DarkScan](https://github.com/vinnnnay/darkscan) | A crawler and a Chrome extension that walk Indian checkouts up to payment. Rules find seven patterns, and a language model on the same computer reads the wording for others | Uses a model for wording, which this does not. Its page does not mention naming the script that added a charge |
| [autoauditAI](https://github.com/deepanshu-iitm/autoauditAI) | A web app. A hosted browser agent shops as a guest up to payment, and fixed rules report the rupees added, with screenshots, and which of the 13 patterns were not checked | Starts from one product address, with no recording. The agent runs on an outside service with a key, which this does not need. Its page does not mention naming the script |
| [Dark Patterns at Scale](https://webtransparency.cs.princeton.edu/dark-patterns/), Princeton, 2019 | A study of about 11,000 shopping sites, with its crawler and data | Measures many shops once. This follows one shop closely and repeats it |

Audits by people see things that no tool does. This gives them something to start from.

## Work on it

```
make check-fast   types, lint, unit tests, dependency direction, text and identity
make check        adds coverage, duplication, bundle and end-to-end tests
make full         adds layout on 200 shops, results, benchmark and site audit
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) shows how the parts fit, and [docs/adr](docs/adr) why. [SECURITY.md](SECURITY.md) says how to report a security problem.

MIT licensed. See [LICENSE](LICENSE).
