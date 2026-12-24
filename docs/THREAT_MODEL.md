# Threat model

Written before the code, and corrected after the review in `docs/SECURITY_REVIEW.md`. Each row names the control and the test that would fail without it.

## What is worth protecting

1. What the shopper types: name, phone, address, one-time codes, card and UPI details.
2. The truth of the report: no finding invented, none lost, none changed later without a trace.
3. The shopper's money: nothing here may ever place an order.
4. The merchant's browser and build: no code from a page runs with the extension's or the runner's rights.

## Who might act against it

- A page, or a third-party script on it, that wants to hide from the audit or to run code in the report.
- Someone who edits a pack after it was made.
- Someone who sends a merchant a hostile `journey.json`.
- A merchant who presents a pack as more than it is.

## Threats and controls

| # | Threat | Control | Checked by |
|---|---|---|---|
| T1 | A page puts markup, styles or instructions in a label, a script name or a title, hoping they run in the report or the panel | Every captured string is untrusted. It is length-limited, validated, and rendered as text. There is no `innerHTML` or `dangerouslySetInnerHTML` in product code. The pack and the extension pages carry a strict content security policy | Hostile-string tests in the report and panel; lint rule |
| T2 | A page detects or alters the attribution hook | The hook runs before page scripts and keeps its own references. Wrapped methods still print as native code. The channel to the extension uses a random name for each page load. A page that fights back can still cause a wrong or missing name, so a chain is evidence, not proof, and `docs/LIMITS.md` says so | Hook tests with a page that patches the same methods |
| T3 | A page forges messages to the extension | The worker checks the sender's extension ID, tab, frame and granted origin, then validates the message against the contract. Page messages are never trusted for the site name or the time | Forged-message tests |
| T4 | Personal data reaches storage, a picture, the pack or a log | Field values are never read into a snapshot. Typed values stay in the content script's memory only to find echoes. Private areas are measured before and after the picture and painted out before it is stored; if they moved, the picture is thrown away. Frames that cannot be read are painted out whole | P5 canary test on data, pixels and recognised text |
| T5 | A pack is edited after it was made | Each record holds the hash of the one before. `verify` recomputes the chain, runs the detectors again and compares both. It takes the file apart exactly as it was put together, so a second block of data makes it unreadable, and it compares the page that draws the records with its own. This shows an edit only when the final hash was kept elsewhere, and the report says so | Every-byte test and forged files in the core; command tests |
| T6 | A hostile `journey.json` sends the runner to another host or to a pay button | A journey is data with a fixed shape, not code. Hosts must be listed in the merchant's own config, and every navigation is checked. Pay controls are refused by the same classifier the report uses, whatever the step says, and once more at the press itself. On the page where one pays, a button that cannot be read is refused. Closed parts of a page are searched as well | P8 and host tests |
| T7 | A very large page fills memory or storage | Limits on text length, list length, observations and pictures. Storage keeps ten journeys and shows the space used | Limit tests in the contract and extension |
| T8 | A pack is shown to customers as a certificate | A fixed footer says it is not. The words "certified" and "compliant" are blocked in product text by the text gate | Text gate |
| T9 | The extension leaks what it sees | It makes no network requests. The content security policy forbids them | P6 network test |
| T10 | A dependency or an action is replaced with a hostile one | Lockfile, install scripts off, actions pinned by commit hash, read-only tokens, audit and secret scan in CI. The site is published only from a push to this repository, never from a pull request | CI |
| T11 | An answer typed by the merchant is read as a test result | Answers are stored as a separate kind of record and shown as "Answered by you, not tested" | Report tests |

## What this does not defend against

- A merchant who controls the machine can make a false recording. The pack is a record kept by the shop about itself.
- A page that behaves differently when it suspects an audit. The runner uses an ordinary browser and does nothing to hide.
- Malware on the computer.
