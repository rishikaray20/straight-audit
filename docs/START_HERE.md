# Start here

This guide begins with a story and ends with you changing the code. Read as far as you need.

## 1. The kurta that cost more

Asha sees a kurta for ₹1,299. She puts it in her bag, types her address, and gets to the page where she pays. It says ₹1,427.

Nobody told her the price went up. Nobody lied on any one page, either. A ₹99 cover for the fabric turned up in her bag, though she never picked it. A ₹29 "platform fee" was written on the last page, in small letters, above the button.

Now think about the shop's owner. She may not know. She added an app to her shop last year, and the app added the cover. Her developer pasted in a script, and the script added the fee. She sees ₹1,299 on her own page, the same as Asha did.

How would you catch them? You would walk through the shop yourself, holding a notebook. At each page you would write down the price. When it changed, you would ask two things: **what was added**, and **who added it**.

Straight Audit is that notebook. The owner walks through her own shop. The tool writes down every price, adds up every bill, and names the file that added each thing. She stops before she pays.

## 2. Four ideas

### A journey

One walk through the shop, from the first page to the page where you pay. Like a bus ride with four stops, and you look out of the window at every one.

![A thread that climbs at the bag and again at payment](pictures/journey.svg)

The thread is the price. When it stays level, nothing changed. When it climbs, something was added there.

### A ledger

The bill, checked by someone patient. Think of a shopkeeper who adds up every line with a pencil and will not go home until the sum is right.

![A bill whose rows add up to the total with nothing left over](pictures/ledger.svg)

If the lines do not reach the total, the difference is shown. It is never hidden and never rounded away. A bill that is ₹3 out says "₹3 does not add up".

### Evidence

A set of notes that shows if someone has changed them. Picture a notebook in which each page repeats a secret number worked out from everything on the page before. Change one word on page two and the number on page three is wrong, and so is every number after it.

![Four records tied in a row, each holding the mark of the one before, ending in a seal](pictures/evidence.svg)

The last number is the **seal**. If you keep a copy of the seal somewhere else, you can show later that the notes were not changed. If you do not keep a copy, someone could rewrite every page and work out a new seal. The tool says so rather than pretending.

### A verdict

What the tool will say about each of the thirteen tricks the Indian government has described. There are only four things it can say.

![A knot, an open loop, a straight run and a frayed end](pictures/verdict.svg)

| Mark | It means |
|---|---|
| **Found** | It was seen and measured. You can check it yourself |
| **Needs your eyes** | Something was seen. A person has to decide |
| **Straight** | Everything needed was looked at, and nothing was found on this walk |
| **Loose end** | It was not tested. Here is what would test it |

The fourth one matters most. A tool that says "all fine" about something it never looked at is worse than no tool. This one is not able to: there is a test that takes away part of a journey, over and over, and fails if any answer turns into "Straight".

## 3. Follow one rupee

Asha paid a ₹29 platform fee that nobody mentioned until the last page. Here is how that fee travels from the shop to a knot on your screen. You can watch it happen once you have done the setup in part 4:

```
node scripts/follow-fee.mjs
```

It prints:

```
1. Capture   row o4.r3: "Platform fee", 2900 paise, added by checkout-fees.js
2. Ledger    item 129900, item 9900, fee 2900, total 142700
             left over: 0
3. Memory    shown before this step: no. Chosen by the shopper: false
4. Detector  drip-pricing, found
5. Words     ₹29 Platform fee, first shown at the last step. Put there by checkout-fees.js.
```

### Stop 0: the shop adds the fee

A small program on the shop's payment page makes a new line and slips it in above the total. In the practice shop on the home page, that program is `packages/lab/demo/checkout-fees.js`. The line that does it is `insertBefore`.

### Stop 1: somebody is watching

Before the shop's own programs start, ours puts a listener on the browser's ways of adding things to a page, `insertBefore` among them. When one is used, the listener writes down which file asked. That is in `packages/capture/src/attribution/hook.ts`.

When the page goes quiet, `packages/capture/src/collect/rows.ts` reads every line that has a price. It finds "Platform fee" and "₹29", and gives the line a number: `o4.r3` means the fourth look at the shop, third row.

The amount becomes **2900 paise**, not 29 rupees. Computers are bad at decimals: ask one for 0.1 + 0.2 and it says 0.30000000000000004. Whole paise add up exactly. Reading prices is the job of `packages/core/src/money/price.ts`.

### Stop 2: the sum

`packages/core/src/ledger/reconcile.ts` is the patient shopkeeper. It works out what each line is (goods, a fee, a discount, the total) and adds them up:

1299.00 + 99.00 + 29.00 = 1427.00

That is the total on the page, so nothing is left over. If the shop had hidden ₹3 more in the total, "left over" would be 300 and the report would say so.

### Stop 3: was it there before?

A fee is only a surprise if nobody mentioned it. `packages/core/src/ledger/components.ts` looks back through every earlier look at the shop. The fee was not on the product page, not in the bag and not at the address. It also checks what the shopper pressed. Nobody chose this fee.

### Stop 4: the rule

`packages/core/src/detectors/drip-pricing.ts` holds the rule for this trick. A fee that was not shown before, not chosen, and first seen after the product page is **Found**. If a step in between is missing from the recording, the same fee is only **Needs your eyes**, because the shop may have mentioned it there.

### Stop 5: the words and the knot

`packages/core/src/copy/en.ts` holds every sentence the product can say. This one is `finding.drip.fee`:

```
{amount} {label}, first shown at {step}.
```

The amount is not copied from anywhere. It is worked out again from row `o4.r3`, so a sentence cannot say something the record does not.

Last, `packages/ui/src/thread/knot.ts` ties a knot where the price climbed. That is the knot you see.

## 4. Set it up on your computer

You need about 20 minutes and 2 GB of free space. Every command goes into a terminal: a window where you type a line, press Enter, and read the answer.

### First, the tools

You need three: **Git** (fetches the project), **Node** 22.18 or newer (runs JavaScript outside a browser) and **make** (runs a list of commands by one name).

**Windows.** The project runs inside WSL, a small Linux that lives in Windows. Open PowerShell as administrator, run this, and restart the computer:

```
wsl --install -d Ubuntu
```

After the restart a window opens and asks you to make up a name and a password. The password does not show while you type. That is normal. From here on, use the **Ubuntu** window and follow the Linux steps.

**Linux, and Ubuntu inside Windows.**

```
sudo apt update && sudo apt install -y git make curl
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
```

Close the window, open a new one, and run:

```
nvm install 22
```

**macOS.** The first command opens a window that installs Git and make. For the rest you need [Homebrew](https://brew.sh).

```
xcode-select --install
brew install node@22 && brew link --overwrite node@22
```

**Check all three.** Each line should answer with a version. For Node it must be 22.18 or higher.

```
git --version
node --version
make --version
```

### Then, the project

```
git clone https://github.com/rishikaray20/straight-audit.git
cd straight-audit
make setup
```

`make setup` downloads the parts the project is built from, and a browser of its own for the tests. It takes one to three minutes.

On Linux and in WSL the browser needs a few system parts. This asks for your password:

```
npx playwright install-deps chromium
```

Now see if it works:

```
node scripts/follow-fee.mjs
```

You should see the five stops from part 3. If you do, the thinking part of the tool runs on your computer.

### See the practice shop

```
make build
npx straight-audit lab --port 4600
```

It says `The practice shop is open at http://localhost:4600`. Open that address in your browser and buy the kurta. Watch the price. Nothing can be paid there. Leave it running for the next part.

### Put the extension in your browser

1. Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
2. Switch on **Developer mode**.
3. Press **Load unpacked** and choose the folder `packages/extension/dist/chromium`. In WSL, type `explorer.exe .` in the project's folder to open it in Windows, and copy the path from there.
4. Open the practice shop and press the Straight Audit button in the toolbar. If you do not see it, press the puzzle piece in the toolbar and then the pin beside Straight Audit. In the panel, press **Record this shop**.

To close the shop, go back to the terminal, hold **Ctrl** and press **C**.

### Run the checks

```
make check-fast
```

This takes one to three minutes and ends without a message about an error. It is what you run after every change.

### When something goes wrong

| You see | Do this |
|---|---|
| `command not found: nvm` | Close the terminal and open a new one |
| `Unsupported engine` or `Unknown file extension ".ts"` | Node is too old. Run `nvm install 22`, then `node --version` |
| `make: command not found` | Windows: you are in PowerShell. Open the Ubuntu window |
| `Executable doesn't exist` | The test browser is missing. Run `make setup` again |
| `Host system is missing dependencies` | Run `npx playwright install-deps chromium` |
| `port may be in use` | Another program has 4600. Try `--port 4601` |
| Everything is very slow in WSL | The project is on the Windows disk (`/mnt/c`). Clone it into your Linux home folder instead: `cd ~` |

These steps were run on Linux. The ones for macOS and for installing WSL were written from their makers' instructions and have not been tried yet. If one fails, please open an issue.


## 5. Where everything is

```
packages/
  core/        The thinking. Money, ledger, rules, sealed pack. No browser needed
  capture/     The eyes. Reads a page and notes which file added what
  ui/          The look. Thread, knots, report, side panel
  extension/   The browser extension. Puts capture, core and ui together
  runner/      The robot. Repeats a recorded walk, on your computer or in GitHub Actions
  lab/         Kapas Lane, a made-up shop with tricks planted in it
  site/        The home page
docs/          What you are reading, and the reasons behind the choices
docs/adr/      One page for each choice that was hard to make
scripts/       The checks that run before anything is accepted
action/        The robot again, packed into one file for GitHub Actions
```

One rule keeps this tidy. `core` may not use any other package. The product may never use `lab`, because a tool that knows the test shop would pass its own test by cheating. `scripts/check-deps.mjs` stops anyone who tries.

### Words you will meet

| Word | What it means here |
|---|---|
| **Attribution** | Finding out which file added something to a page |
| **Canonical** | Written in the one agreed way, so that the same facts always give the same letters |
| **Collector** | A small piece of capture that looks for one kind of thing: prices, buttons, timers |
| **Contract** | The agreed shape of the data that parts pass to each other. In `packages/core/src/contract/` |
| **Dark pattern** | A trick in the design of a page that gets people to do what they did not mean to |
| **Detector** | The rule for one of the thirteen tricks |
| **DOM** | The browser's own list of everything on a page |
| **Extension** | A small program added to a browser |
| **Finding** | One thing a detector noticed, with its amount and its proof |
| **Hash** | A short code worked out from some data. Change one letter of the data and the code is different |
| **Honest twin** | A shop that looks like a tricky one and is not. It catches a tool that shouts too easily |
| **Journey** | One walk through a shop, from a product to the payment page |
| **Loose end** | Something that was not tested. The report says what would test it |
| **Observation** | Everything noted in one look at one page |
| **Pack** | The sealed file with the whole journey, the pictures and the findings |
| **Paise** | A hundredth of a rupee. All sums are done in whole paise |
| **Property test** | A test that makes up hundreds of cases by itself and checks that a promise holds in each |
| **Remainder** | What is left when the lines of a bill do not reach its total |
| **Replay** | Walking a recorded journey again without a person |
| **Seal** | The last hash in a pack. It covers everything before it |

## 6. Three small first changes

You need a program that changes text files. VS Code is free: install it, choose File, then Open Folder, and pick the `straight-audit` folder. On Windows with WSL, type `code .` in the terminal inside that folder instead. Save each file before you run a command.

Each one was done for real before it was written down. After each, put everything back with:

```
git checkout packages
```

### Change 1. Say it in your own words

Every sentence the tool can say is in one file. Open `packages/core/src/copy/en.ts` and find this line:

```ts
  'finding.drip.fee': '{amount} {label}, first shown at {step}.',
```

Change it to:

```ts
  'finding.drip.fee': '{amount} {label} turned up at {step}.',
```

The words in curly brackets are filled in later, so leave them as they are. Now run:

```
node scripts/follow-fee.mjs
```

| | The last line |
|---|---|
| Before | `5. Words     ₹29 Platform fee, first shown at the last step. Put there by checkout-fees.js.` |
| After | `5. Words     ₹29 Platform fee turned up at the last step. Put there by checkout-fees.js.` |

You have changed the report, the extension and the website, all at once.

### Change 2. Teach it a word

This reads a bill that you type:

```
node scripts/read-bill.mjs "Kurta 1299" "Bridge toll 20" "Total 1319"
```

```
Kurta: item, 129900 paise
Bridge toll: item, 2000 paise
Total: total, 131900 paise
left over: 0 paise
```

It thinks that a bridge toll is something you bought. Nobody has told it the word. Open `packages/core/src/ledger/words.ts` and find the line that starts like this:

```ts
const FEE = 'fees?|charges?|surcharge|levy|
```

Put your word in front, so that it starts like this. The `?` means that the `s` may be there or not.

```ts
const FEE = 'tolls?|fees?|charges?|surcharge|levy|
```

Run the same bill again. The second line is now:

```
Bridge toll: fee, 2000 paise
```

Then make sure that nothing else has changed its mind:

```
npx vitest run --project core packages/core/test/ledger
```

It should end with a line that says `Tests` and only `passed`. This is how the tool learns: one word, and a check that the rest still holds. Try some fees you have met in real shops.

### Change 3. Break it on purpose

A pop-up that comes back after you close it is only **Found** the third time. That number is this project's own choice. Open `packages/core/src/detectors/thresholds.ts` and change

```ts
  naggingFound: 3,
```

to

```ts
  naggingFound: 2,
```

and run:

```
npx vitest run --project core packages/core/test/detectors/nagging.test.ts
```

Before the change, all tests pass. After it, one fails, and says why:

```
- Expected
+ Received

  [
-   "needs-eyes: The same request was shown 2 times, though it had been closed.",
+   "found: The same request was shown 2 times, though it had been closed.",
  ]
```

Read it as a conversation. The test says: "I was promised that two times is only a question." The code says: "Not any more." When you change a rule and mean it, you change the promise too, and the text in `docs/LIMITS.md` with it. When you did not mean it, the test has just saved you.

### What next?

- Shop the practice shop with the extension and read the report. Is there a sentence you would have to read twice? That is a change worth making.
- Read `CONTRIBUTING.md` before you send a change.
- `docs/ARCHITECTURE.md` shows how the parts fit together.
