# Limits

What the tool cannot do, does not do, or does by its own rule of thumb.

## It cannot see

- **What happens after payment.** It stops before the pay button, so a charge that differs from the checkout is not caught.
- **The server's clock.** The runner moves the browser's clock only. A price set by the server may change when a timer really ends.
- **Inside a frame it was not allowed to read, or a part of a page that the browser keeps closed.** When these fill a tenth of the window or more, wherever on the page they stand, the step is a loose end. They are painted out of pictures. A closed part that also shows ordinary text beside it may go unnoticed. The extension can read closed parts. The runner reads nothing in them, but covers private fields there in its pictures.
- **Other shoppers.** One journey is one journey. A different phone, city, basket or day may see something else.

- **Words in languages other than English, Hindi and Hinglish.** On the page where one pays, the runner refuses any button whose words it cannot read, so a journey through such a shop stops there.

## It does not judge

- Whether a stock, viewer or popularity claim is true. It asks if there are records.
- Whether an advertisement is disguised, or a script is hostile. It asks.
- Whether a close icon opens something else.
- Whether a shop meets the law. It gives evidence.

## Who added an element

- When a framework draws an element later, in a promise or a scheduler, only the framework's own file is on the stack. The report names it and marks it as a library.
- A page that fights the hook can cause a wrong or missing name.

## Reading a bill

- A bill is read with the fewest changes that make its rows meet its total. If two readings fit equally well, both are kept and a person decides.
- The search tries at most 3 changed rows among 14 uncertain ones. A stranger bill keeps an unexplained difference.
- A wrong total can happen to fit another reading of its rows. The hidden amount is then missed. `docs/RESULTS.md` has the measured rate.
- An item that is taken out and later comes back on its own still counts as chosen.
- A coupon that disappears beside an unchanged subtotal is not reported.
- Amounts above 1,000 crore rupees are not read.

## Reading a page

- Contrast over a picture is not measured. The report asks a person to look.
- An observation holds at most 400 rows, controls or other parts of one kind, and a recording at most 60 observations. A list or recording that reaches its limit may have been cut, so it leaves a loose end.
- Text quoted from a page is cut at 300 characters.

## Thresholds

These are this project's choices. The guidelines set no numbers. They live in `packages/core/src/detectors/thresholds.ts` unless a file is named.

| What | Where the line is |
|---|---|
| Round-off | Up to 1 rupee is accepted. More is read as a charge or a discount |
| Money in a total that no row explains | More than 1 rupee |
| Timer whose deadline moved | More than 5 seconds plus one step of its display |
| Sale that ended and is on again | Ended on 2 different days is Found |
| Refusal smaller in area | 60 percent is Found, 40 percent is Needs your eyes. The button or its letters must also be smaller |
| Refusal made smaller | Height smaller by 25 percent, or letters by 20 percent |
| Refusal hard to read | Acceptance at 4.5 to 1 or better. Refusal below 3 to 1 is Found, below 4.5 to 1 is Needs your eyes |
| Refusal button called narrow | Narrower than 0.6 of what its shorter words explain (`interface-interference.ts`) |
| Nagging | Shown again after being closed: 3 times is Found, 2 is Needs your eyes |
| Harder to cancel | 2 more screens or required fields than it took to subscribe |
| Joining was seen to its end | A page asks for money, has a button that pays, or says that the plan has started |
| Leaving was seen to its end | A heading says that the plan has ended, or the page sends the shopper to a person. A button that says "Cancel membership" is not enough |
| Close titles, not the same | 75 percent of their words in common |
| Title cut short by the page | 8 letters in a row must match (`reading/names.ts`) |
| Price read as a quantity | Up to 20 times the price of one (`reading/bag.ts`) |
| Frames and closed parts that could not be read | Together the size of 10 percent of the window or more makes the step unread |
| Two countdowns with the same words | More than 2 seconds apart they are two clocks, and neither is called settled |
| Countdown longer than a year | Not read as a countdown (`packages/capture/src/collect/timers.ts`) |
| Lines in a bag | More than 100 makes the step unread |
| Findings kept for one pattern | 30, those marked Found first |

When two packs are compared (`packages/core/src/diff`):

| What | Where the line is |
|---|---|
| Deadline of a timer changed | More than 60 seconds |
| Refusal stands out more or less | By 10 points or more |
