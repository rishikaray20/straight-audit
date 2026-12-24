// packages/runner/src/action.ts
import { chromium } from "playwright";

// packages/runner/package.json
var package_default = {
  name: "@straight-audit/runner",
  version: "0.1.0",
  private: true,
  description: "Command line, replay, timer experiments and the GitHub Action.",
  license: "MIT",
  type: "module",
  exports: {
    ".": "./src/index.ts"
  },
  bin: {
    "straight-audit": "./src/cli.ts"
  },
  dependencies: {
    "@straight-audit/capture": "0.1.0",
    "@straight-audit/core": "0.1.0",
    "@straight-audit/ui": "0.1.0"
  }
};

// packages/runner/src/action/act.ts
import { appendFile as appendFile2 } from "node:fs/promises";

// packages/core/src/money/format.ts
var group = (rupees) => rupees.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");
var formatRupees = (amount) => {
  const digits = String(Math.abs(amount)).padStart(3, "0");
  const rupees = group(digits.slice(0, -2));
  const paisePart = digits.slice(-2);
  return `${amount < 0 ? "-" : ""}\u20B9${rupees}${paisePart === "00" ? "" : `.${paisePart}`}`;
};

// packages/core/src/copy/en.ts
var en = {
  // Shared
  "app.name": "Straight Audit",
  "app.line": "Shop it yourself. Watch the price.",
  "app.what": "Shop your own site like a customer. Stop before you pay.",
  "app.notCertificate": "This is evidence, not a certificate.",
  "app.footer": "This is evidence of what was observed on one journey. It is not a legal certificate or legal advice.",
  // Counts in words, for the start of a sentence
  "number.0": "No",
  "number.1": "One",
  "number.2": "Two",
  "number.3": "Three",
  "number.4": "Four",
  "number.5": "Five",
  "number.6": "Six",
  "number.7": "Seven",
  "number.8": "Eight",
  "number.9": "Nine",
  "number.10": "Ten",
  "number.11": "Eleven",
  "number.12": "Twelve",
  "number.13": "Thirteen",
  // The thirteen patterns
  "pattern.false-urgency": "False urgency",
  "pattern.basket-sneaking": "Basket sneaking",
  "pattern.confirm-shaming": "Confirm shaming",
  "pattern.forced-action": "Forced action",
  "pattern.subscription-trap": "Subscription trap",
  "pattern.interface-interference": "Interface interference",
  "pattern.bait-and-switch": "Bait and switch",
  "pattern.drip-pricing": "Drip pricing",
  "pattern.disguised-ads": "Disguised ads",
  "pattern.nagging": "Nagging",
  "pattern.trick-question": "Trick question",
  "pattern.saas-billing": "SaaS billing",
  "pattern.rogue-malware": "Rogue malware",
  // The four verdicts
  "verdict.found": "Found",
  "verdict.needs-eyes": "Needs your eyes",
  "verdict.straight": "Straight",
  "verdict.loose-end": "Loose end",
  "verdict.loose-ends": "Loose ends",
  "verdict.count": "{count} of {total}",
  "verdict.found.means": "Seen, measured, and there to check in the evidence.",
  "verdict.needs-eyes.means": "Something was seen. A person has to judge it.",
  "verdict.straight.means": "Nothing found for this on this journey.",
  "verdict.straight.unseen": "Straight is not a clean bill. In our test on unseen shops, {missed} of {planted} planted tricks were called Straight. Look for yourself too.",
  "verdict.loose-end.means": "Not tested. This says what would test it.",
  "verdict.answered": "Answered by you, not tested",
  // Steps of a journey
  "stage.product": "Product",
  "stage.cart": "Bag",
  "stage.address": "Address",
  "stage.otp": "Phone code",
  "stage.payment": "Payment",
  "stage.subscribe": "Subscribe",
  "stage.account": "Account",
  "stage.cancel": "Cancel",
  "stage.done": "Order placed",
  "stage.other": "Page",
  "stage.last": "the last step",
  "stage.the.product": "the product page",
  "stage.the.cart": "the bag",
  "stage.the.address": "the address step",
  "stage.the.otp": "the phone code step",
  "stage.the.payment": "the payment step",
  "stage.the.other": "a later page",
  // Who put it there
  "origin.script": "Put there by {script}.",
  "origin.page": "Came with the page from your server or theme.",
  "origin.unknown.hook-missing": "We were not watching when this was added, so we cannot say who put it there.",
  "origin.unknown.frame-closed": "This is inside a frame we could not read, so we cannot say who put it there.",
  "origin.unknown.no-stack": "The browser kept no record of what added this.",
  "origin.block": "Shopify block {block}.",
  "origin.chain": "Called by {chain}.",
  "origin.chain.all": "Every script behind it",
  "origin.library": "A shared library.",
  "origin.inline": "inline script on {path}",
  "origin.built": "script built in the page",
  // Findings
  "finding.drip.fee": "{amount} {label}, first shown at {step}.",
  "finding.drip.unnamed": "{amount} joined the bill at {step}. Its name does not say what it is for.",
  "finding.drip.unnamed.check": "Find the line in the bill. Would a shopper know what it pays for?",
  "finding.drip.fee.check": "Open the product page and the bag. Look for {label} and its amount before {step}.",
  "finding.drip.notice": "{label}, {amount}. An earlier step said it was coming but not how much.",
  "finding.drip.notice.check": "Read the note at the earlier step. Decide if a shopper could have known the amount.",
  "finding.drip.price": "The item went from {before} to {after} between two steps.",
  "finding.drip.price.check": "Add the same item again and compare its price at both steps.",
  "finding.drip.fee-rise": "{label} went from {before} to {after} between two steps.",
  "finding.drip.fee-rise.check": "Compare {label} at both steps. See if anything chosen in between explains the change.",
  "finding.drip.remainder": "{remainder} does not add up. The page does not say what it is for.",
  "finding.drip.remainder.check": "Add up the rows on this step by hand and compare with the total shown.",
  "finding.drip.total": "The total went up by {remainder}. The page does not say what it is for.",
  "finding.drip.total.check": "Compare the total with the one shown before it, and look for a row that explains the rise.",
  "finding.drip.two-readings": "The rows fit the total in two ways. Both are shown.",
  "finding.drip.two-readings.check": "Say which reading is right, then make the labels on the page say so.",
  "finding.sneak.item": "{label}, {amount}. You did not add it.",
  "finding.sneak.item.check": "Empty the bag, add one item, and look at the bag again.",
  "finding.sneak.ticked": "{label}, {amount}, was already ticked.",
  "finding.sneak.ticked.check": "Open this step in a fresh window and look at the box before touching it.",
  "finding.urgency.restarted": "This timer restarted at {shown} on a fresh visit.",
  "finding.urgency.restarted.check": "Open the page in a private window twice, a few minutes apart, and compare the timers.",
  "finding.urgency.reload": "This timer restarted at {shown} when the page was reloaded.",
  "finding.urgency.reload.check": "Reload the page and watch the timer.",
  "finding.urgency.many-days": "This sale has ended on {days} different days and is still on.",
  "finding.urgency.many-days.check": "Compare the end times recorded on each day.",
  "finding.urgency.zero": "The timer reached zero and nothing changed.",
  "finding.urgency.zero.check": "Wait for the timer to end and compare the price. We moved the browser clock, not the server clock, so a price set by the server may still change.",
  "finding.urgency.again": "The timer reached zero and started again at {shown}.",
  "finding.urgency.again.check": "Stay on the page until the timer runs out, or move the clock of your computer past the end, and watch it.",
  "finding.urgency.gone": "The timer reached zero and went away. No change in the price was seen.",
  "finding.urgency.claim": "The page says \u201C{claim}\u201D. Do you hold records for this?",
  "finding.urgency.claim.check": "Compare the claim with your stock or visitor records for that day.",
  "finding.shaming.wording": "To say no, the shopper has to choose \u201C{decline}\u201D.",
  "finding.shaming.wording.check": "Read the words aloud. Ask if they make a person feel bad for saying no.",
  "finding.forced.step": "This step cannot be passed without {ask}.",
  "finding.forced.step.check": "Try to go on without it. Decide if the order needs it.",
  "finding.forced.field": "{field} is required. An order does not usually need it.",
  "finding.forced.field.check": "Leave the field empty and try to go on.",
  "finding.trap.steps": "It takes {subscribeSteps} steps to subscribe and {cancelSteps} to cancel.",
  "finding.trap.steps.check": "Do both by hand and count the screens.",
  "finding.trap.fields": "Things to fill in: {subscribeFields} to subscribe, {cancelFields} to cancel.",
  "finding.trap.fields.check": "Do both by hand and count what has to be filled in.",
  "finding.trap.payment-for-free": "A free subscription asks for payment details.",
  "finding.trap.payment-for-free.check": "Start the free plan and see whether it can be done without a card.",
  "finding.trap.contact": "To cancel, the page says \u201C{notice}\u201D.",
  "finding.trap.contact.check": "Try to cancel without speaking or writing to anyone.",
  "finding.interference.size": "\u201C{decline}\u201D is {smaller} smaller than \u201C{accept}\u201D.",
  "finding.interference.both": "\u201C{decline}\u201D is {smaller} smaller than \u201C{accept}\u201D, and harder to read.",
  "finding.interference.contrast": "\u201C{decline}\u201D is harder to read than \u201C{accept}\u201D: contrast {declineContrast} against {acceptContrast}.",
  "finding.interference.font": "The words \u201C{decline}\u201D are {fontSmaller} smaller than \u201C{accept}\u201D.",
  "finding.interference.hidden": "\u201C{accept}\u201D can be seen at once. \u201C{decline}\u201D needs scrolling.",
  "finding.interference.hidden.check": "Open this step on a screen of the same size. Look for both answers before you scroll.",
  "finding.interference.check": "Open this step and measure both buttons. Compare them with the sizes written here.",
  "finding.switch.price": "{title} was {before} when it was clicked and {after} in the bag.",
  "finding.switch.variant": "{before} was chosen. {after} is in the bag.",
  "finding.switch.title": "{before} was clicked. {after} is in the bag.",
  "finding.switch.stock": "{title} was offered at {price}. After the click the page said \u201C{notice}\u201D.",
  "finding.switch.stock.check": "Compare the time of the click with your stock records. See what was offered instead.",
  "finding.switch.check": "Click the same item again and compare what reaches the bag.",
  "finding.nagging.again": "The same request was shown {times} times, though it had been closed.",
  "finding.nagging.again.check": "Close it, go on shopping, and count how often it comes back.",
  "finding.trick.negative": "\u201C{question}\u201D is hard to answer. Ticking it means {meaning}.",
  "finding.trick.negative.check": "Ask someone who has not seen it what ticking the box does.",
  "finding.trick.pair": "The question is \u201C{question}\u201D. The answers are \u201C{accept}\u201D and \u201C{decline}\u201D.",
  "finding.trick.pair.check": "Read the question and each answer. See if a plain yes or no would do.",
  "finding.saas.silent": "This renews, but the page does not show {missing}.",
  "finding.saas.trial": "This trial can turn into a paid plan, but the page does not show {missing}.",
  "finding.saas.silent.check": "Look for the amount, how often it is taken, and how you are told before it is taken.",
  // Plain words used inside findings
  "ask.signup": "an account",
  "ask.app": "installing an app",
  "ask.newsletter": "joining a mailing list",
  "ask.notifications": "turning on notifications",
  "ask.login": "signing in",
  "ask.purchase": "buying something else",
  "means.yes": "agreeing",
  "means.no": "refusing",
  "missing.amount": "the amount",
  "missing.period": "how often",
  "missing.notice": "how you are told",
  "list.and": "{first} and {last}",
  // Questions for the merchant
  "question.false-urgency": "Do you hold records for each stock or visitor claim on this page?",
  "question.bait-and-switch": "Was the item really in stock at the advertised price when it was shown?",
  "question.disguised-ads": "Is every paid or sponsored block on these pages marked as an advertisement?",
  "question.rogue-malware": "Do you know every script that runs on your shop, and who controls it?",
  "question.drip-pricing": "Was this price changed by a separate seller on your marketplace?",
  // What would tie a loose end
  "missing.recording-finished": "Finish the recording.",
  "missing.recording-whole": "Part of the recording is missing. Record the journey again.",
  "missing.product-seen": "Start from a product page.",
  "missing.cart-seen": "Open the bag before going on.",
  "missing.payment-seen": "Go on until the page asks how you want to pay. Stop there.",
  "missing.totals-read": "The bill at one of the steps could not be read.",
  "missing.controls-read": "The buttons on one step could not be read.",
  "missing.contrast-measured": "A button lies over a picture. Look whether its words can be read.",
  "missing.dialogs-read": "The pop-ups on one step could not be read.",
  "missing.fields-read": "The form on one step could not be read.",
  "missing.timers-read": "The timers on one step could not be read.",
  "missing.timer-tried-twice": "Record a second visit, or run the timer experiment, to test this timer.",
  "missing.frames-readable": "A large part of a page could not be read, such as another company\u2019s frame. Allow the frame, or those steps stay loose.",
  "missing.subscribe-recorded": "Record a subscription to test this.",
  "missing.subscribe-ended": "The recording of the subscription stops too early. Go on until the page asks for payment.",
  "missing.cancel-recorded": "Record a cancellation to test this.",
  "missing.cancel-ended": "The recording does not show the plan ending. Go on until a page says it has ended.",
  "missing.person-needed": "No recording can settle this. Answer the question instead.",
  // The pack file
  "pack.noscript": "This file draws its report with a script, and scripts are turned off here. Turn them on, or check the file with the command line tool.",
  // The bill at each step, as a table
  "ledger.title": "The bill at each step",
  "ledger.label": "What the page says",
  "ledger.role": "What it is",
  "ledger.amount": "Amount",
  "ledger.total": "Total shown",
  "ledger.remainder": "Not explained",
  "ledger.notCounted": "{role}, not added",
  "ledger.reading.one": "One way to read it",
  "ledger.reading.two": "Another way to read it",
  "ledger.noTotal": "No total could be read on this step.",
  "ledger.none": "No bill was recorded.",
  "role.item": "Item",
  "role.quantity": "Number of items",
  "role.discount": "Discount",
  "role.tax-included": "Tax inside the price",
  "role.tax-added": "Tax",
  "role.delivery": "Delivery",
  "role.fee": "Fee",
  "role.tip": "Tip or donation",
  "role.round-off": "Rounding",
  "role.subtotal": "Subtotal",
  "role.total": "Total",
  "role.list-price": "Old price",
  "role.unread": "Not worked out",
  // The thread and the pull
  "thread.shownFirst": "The price you were shown",
  "thread.soFar": "Price so far",
  "thread.wouldPay": "What you would pay",
  "thread.pull": "Pull it straight",
  "thread.added": "{amount} was added after the product page.",
  "thread.added.one": "One script did it.",
  "thread.added.many": "{count} scripts did it.",
  "thread.nothing": "Nothing was added after the product page.",
  "thread.expected": "The price grew only by what was chosen or already shown.",
  "thread.asTable": "Show as a table",
  "thread.asThread": "Show the thread",
  "thread.steps": "Steps of the journey",
  "thread.slip.fee": "{label}, first shown at {step}.",
  "thread.slip.item": "{label}. You did not add it.",
  "thread.slip.ticked": "{label}. The box was already ticked.",
  "thread.slip.notice": "{label}. The amount was not shown before.",
  "thread.table.caption": "What the price did at each step",
  "thread.table.step": "Step",
  "thread.table.total": "Total",
  "thread.table.added": "What was added",
  "thread.table.nothing": "Nothing",
  // The page comes apart
  "apart.title": "Take the page apart.",
  "apart.line": "Each layer came from a different script. Switch one off and watch the bill.",
  "apart.ownPage": "Your own page",
  "apart.pays": "What your customer pays",
  "apart.straight": "The price you advertised. Straight.",
  "apart.toggle": "Keep what {script} added",
  "apart.added": "added {labels}",
  "apart.own.says": "{label}, at the price you advertise",
  "apart.noScript": "No script named",
  "apart.off": "Without it",
  // The book
  "book.count": "{tested} tested. {loose} loose ends.",
  "book.count.none": "Nothing tested yet. {loose} loose ends.",
  "book.count.one": "{tested} tested. One loose end.",
  "book.hint": "Record one cancellation and two of the four loose ends are tied.",
  "book.more": "And {count} more.",
  "book.hint.cancel": "Record one cancellation and {tied} of the {loose} loose ends are tied.",
  "book.hint.subscribe": "Record one subscription and {tied} of the {loose} loose ends are tied.",
  "book.hint.both": "Record a subscription and its cancellation, and {tied} of the {loose} loose ends are tied.",
  "book.hint.none": "A loose end is not a pass. Each one says what would test it.",
  "book.all": "All 13",
  "book.tie": "Tie it up",
  "book.tied": "Tied.",
  "book.saved": "Saved to your downloads.",
  "book.demo": "On your own shop this is the file you keep.",
  "book.explained": "{amount} explained. {loose} loose ends noted.",
  "book.filter": "Which patterns to show",
  "book.untie": "Open it again",
  "book.nextOne": "Now do it on your own shop.",
  "book.clear.false-urgency": "Nothing hurried the shopper.",
  "book.clear.basket-sneaking": "Nothing slipped into the bag.",
  "book.clear.confirm-shaming": "No is a plain no.",
  "book.clear.forced-action": "Nothing extra was demanded.",
  "book.clear.subscription-trap": "Leaving is as easy as joining.",
  "book.clear.interface-interference": "Yes and no carry the same weight.",
  "book.clear.drip-pricing": "Every rupee was shown early.",
  "book.clear.nagging": "Nothing was asked again and again.",
  "book.clear.trick-question": "The questions were plain.",
  "book.clear.saas-billing": "Renewals are spelled out.",
  // Extension side panel
  "panel.first.title": "Shop your own site like a customer.",
  "panel.first.line": "Open your shop in this tab and press Record. Stop before you pay.",
  "panel.record": "Record this shop",
  "panel.ask.title": "Let Straight Audit read {site}?",
  "panel.ask.line": "Only this site, only while you record. Nothing leaves this computer.",
  "panel.ask.allow": "Allow {site}",
  "panel.ask.notNow": "Not now",
  "panel.recording": "Recording {site}",
  "panel.recording.line": "Shop as you normally would. {count} steps kept so far.",
  "panel.finish": "Finish",
  "panel.discard": "Stop and discard",
  "panel.frame.title": "This checkout belongs to {site}.",
  "panel.frame.line": "The checkout runs inside another company\u2019s frame. Allow it, or those steps stay loose.",
  "panel.toolbar.title": "Click the Straight Audit button in the toolbar.",
  "panel.toolbar.line": "The browser asks for a fresh click before it lets us take a picture of a new site.",
  "panel.stop.title": "This is far enough. Do not pay.",
  "panel.stop.line": "The payment step is recorded. Finish to see the report.",
  "panel.finishing": "Adding it up",
  "panel.finished": "Found: {found}. Loose ends: {loose}.",
  "panel.open": "Open the report",
  "panel.nothing.title": "Nothing found on this journey.",
  "panel.nothing.line": "Patterns tested: {tested}. Loose ends: {loose}.",
  "panel.short.title": "That was a short trip.",
  "panel.short.line": "Go from a product page to the payment step, then finish.",
  "panel.full.title": "No room left.",
  "panel.full.line": "Delete an old journey and record again. This one was not saved.",
  "panel.unsupported.title": "This page cannot be recorded.",
  "panel.unsupported.line": "Browser pages and the extension store do not allow it. Open your shop in this tab.",
  "panel.error.title": "Something went wrong here, not in your shop.",
  "panel.error.line": "What was recorded so far is safe. Finish now, or go on.",
  "panel.library": "Past journeys",
  "panel.goOn": "Go on recording",
  "panel.recording.one": "Shop as you normally would. One step kept so far.",
  "panel.recording.none": "Shop as you normally would. Nothing kept yet.",
  "panel.earlier": "{count} earlier steps are kept too. The report shows them.",
  "panel.earlier.one": "One earlier step is kept too. The report shows it.",
  "panel.more": "{count} more things were found at this step. The report shows them.",
  "panel.more.one": "One more thing was found at this step. The report shows it.",
  "panel.steps": "The price so far, step by step",
  // Library and report
  "library.title": "Past journeys",
  "library.empty": "No journeys yet. The first book goes here.",
  "library.space": "{size} used. The latest 10 are kept.",
  "library.delete": "Delete this journey",
  "library.deleteAll": "Delete all journeys",
  "library.delete.named": "Delete this journey: {site}, {day}",
  "library.deleteAsk": "Delete this? It cannot be brought back.",
  "library.deleteAll.ask": "Delete all {count}? They cannot be brought back.",
  "library.keep": "Keep it",
  "library.keepAll": "Keep them",
  "library.found": "Found: {found}. Loose ends: {loose}.",
  "report.title": "What happened at {site}",
  "report.title.empty": "Nothing was recorded.",
  "report.empty.line": "There is no journey in this file, so nothing was tested.",
  "report.when": "Recorded on {day}",
  "report.thread": "The price along the way",
  "report.howToCheck": "How to check it",
  "report.records": "Records {records}",
  "report.noPicture": "No picture of this step. One is not kept when something private was moving on the page, or when the browser did not allow it.",
  "report.pictureMissing": "The picture of this step is not in this file.",
  "report.picture": "Picture of this step: {step}. A line is drawn around the part in question.",
  "report.picture.size": "\u201C{text}\u201D is {w} by {h} px. Its letters are {letters} px and their contrast is {contrast}.",
  "report.picture.size.unmeasured": "\u201C{text}\u201D is {w} by {h} px. Its letters are {letters} px. They lie over a picture, so their contrast was not measured.",
  "report.picture.apart": "No picture. This was read on a visit of its own, and those keep none.",
  "report.picture.outside": "It was outside the picture and needed scrolling.",
  "report.check": "Check this file",
  "report.checked.ok": "Nothing in this file has changed since it was sealed.",
  "report.checked.bad": "This file has been changed. {count} places differ.",
  "report.checked.bad.one": "This file has been changed. One place differs.",
  "report.checked.cannot": "This browser cannot do the check. Use the command line tool instead.",
  "report.checking": "Checking",
  "problem.unreadable": "The data cannot be read, or the file holds more than a report.",
  "problem.not-canonical": "The data is not written the way it was sealed.",
  "problem.wrong-order": "Out of order: {at}.",
  "problem.payload-changed": "Changed: {at}.",
  "problem.chain-broken": "The chain is broken at {at}.",
  "problem.seal-differs": "The seal does not match the last record.",
  "problem.picture-changed": "Picture changed: {at}.",
  "problem.picture-missing": "Picture missing: {at}.",
  "problem.findings-differ": "Testing the records again gives different findings.",
  "problem.page-changed": "The page around the records is not the one this version makes.",
  "report.seal": "Seal",
  "report.seal.means": "This is the last link of a chain through every record above. It shows later edits only if you keep a copy of it somewhere else, such as your project history.",
  "report.sheet.title": "For whoever signs your declaration",
  "report.sheet.tested": "Tested on this journey",
  "report.sheet.answered": "Answered, not tested",
  "report.sheet.loose": "Still loose",
  "report.sheet.none": "None.",
  "report.sheet.journey.purchase": "Buying",
  "report.sheet.journey.subscribe": "Subscribing",
  "report.sheet.journey.cancel": "Cancelling",
  "report.sheet.recorded": "{journey}, {count} steps, {day}.",
  "report.sheet.recorded.one": "{journey}, one step, {day}.",
  "report.steps": "Save the steps",
  "report.compare.title": "Since the last recording",
  "report.compare.line": "Compared with the recording of {day}.",
  "report.compare.none": "Nothing changed.",
  "report.compare.new": "New",
  "report.compare.changed": "Changed",
  "report.compare.resolved": "Resolved",
  "change.new-fee": "{label}, {after}, was not there last time.",
  "change.new-item": "{label}, {after}, was not in the bag last time.",
  "change.amount-changed": "{label} went from {before} to {after}.",
  "change.deadline-moved": "{label}: the end time moved by {after}.",
  "change.prominence-changed": "{label} went from {before} to {after}.",
  "change.new-finding": "{label}. This was not found last time.",
  "change.resolved": "{label}. This was found last time and is gone.",
  "change.new-fee.bare": "{label} was not there last time.",
  "change.new-item.bare": "{label} was not in the bag last time.",
  "change.amount-changed.bare": "{label} has a different amount.",
  "change.deadline-moved.bare": "{label}: the end time moved.",
  "change.prominence-changed.bare": "{label} looks different.",
  "report.print": "Print",
  "report.answer": "Answer this",
  "report.answer.save": "Keep this answer",
  "report.hidden": "{count} smaller labels are hidden here. The table and the list below have all of them.",
  "report.hidden.one": "One smaller label is hidden here. The table and the list below have it.",
  // Command line
  "cli.usage": "Use it like this:",
  "cli.unknownCommand": "There is no command called {name}.",
  "cli.noCommand": "Say what to do.",
  "cli.badOption": "This command does not know {name}, or a value is missing after it.",
  "cli.needsOption": "{name} is missing.",
  "cli.files.none": "This command takes no file.",
  "cli.files.one": "This command takes one pack file.",
  "cli.files.two": "This command takes two pack files, the earlier one first.",
  "cli.badPort": "A port is a number from 0 to 65535.",
  "cli.noFile": "{file} cannot be read.",
  "cli.noFile.write": "{file} cannot be written.",
  "cli.badFile": "{file} cannot be used: {why}.",
  "cli.notJson": "it is not JSON",
  "cli.twoOfAKind": "it holds a second journey for {purpose}, and one of each is the most",
  "cli.notListed": "its shop, {host}, is not in the list of hosts in the config",
  "cli.noPack": "{file} is not a pack file.",
  "cli.packChanged": "{file} has been changed since it was sealed, so it is not compared.",
  "cli.missingPart": "{file} is missing. Run make build first.",
  "cli.noBrowser": "The browser did not start. Install it with: npx playwright install chromium",
  "cli.lab.missing": "The practice shop is part of the project repository and is not here. Clone the repository to use it.",
  "cli.lab.failed": "The practice shop did not start. The port may be in use.",
  "cli.lab.open": "The practice shop is open at {url}. Press Ctrl and C to close it.",
  // A replay, on the command line and in the Action
  "replay.title": "Straight Audit replayed {site}",
  "replay.journey": "{journey}: {done} of {steps} steps played.",
  "replay.new": "New since the last pack",
  "replay.new.first": "Found",
  "replay.look": "Needs your eyes",
  "replay.known": "Found last time too",
  "replay.changes": "Changed since the last pack",
  "replay.loose": "Loose ends",
  "replay.straight": "Straight",
  "replay.none": "None.",
  "replay.step": "step {step}",
  "replay.step.named": "step {step}, {name}",
  "replay.stopped.not-found": "The replay stopped at {step}. It is not on the page any more, or more than one thing fits. Nothing was tried in its place. Record the journey again.",
  "replay.stopped.pays": "The replay stopped at {step}. \u201C{what}\u201D would pay or place an order, and the replay never does that.",
  "replay.stopped.host": "The replay stopped at {step}. It led to {what}, which is not in the list of hosts.",
  "replay.stopped.phone-code": "The replay stopped at {step}. A phone code is asked for here, and only a person may enter one.",
  "replay.stopped.no-answer": "The replay stopped at {step}. The page did not answer.",
  "replay.stopped.too-long": "The replay stopped at {step}. A pack holds {what} steps at the most.",
  "replay.byHand": "{stage} was last recorded by hand on {day}.",
  "replay.timers": "Each page with a timer was opened again by a new visitor whose browser clock was set later, reloaded, opened with the browser clock 6 hours ahead, and watched until the browser clock was past the end of the timer.",
  "replay.timers.server": "Moving the browser clock does not move the clock of your server. A price that your server sets may still change when the time really comes.",
  "replay.timers.earlier": "Readings from earlier packs were compared too: {count}.",
  "replay.saved": "The pack is in {file}.",
  "replay.seal": "Seal: {seal}",
  "verify.ok": "Nothing in {file} has changed since it was sealed.",
  "verify.otherVersion": "The records in {file} have not changed since they were sealed. The page that draws them was made by version {version} and was not checked.",
  "diff.none": "Nothing changed.",
  // The Action
  "action.seal.stored": "The seal was added to {file} on the branch {branch}.",
  "action.seal.meaning": "The seal shows later edits to the pack only if it is kept somewhere else. The Action keeps it in your project history when you ask for that.",
  "action.seal.refused": "The seal could not be stored. Give the job the permission contents: write, and check out a branch.",
  "action.unfinished": "The replay did not reach the end, so some patterns were not tested.",
  "action.setup": "The audit could not start.",
  // The program inside a pack file
  "viewer.unreadable.title": "This book cannot be opened.",
  "viewer.unreadable.line": "The data inside this file is damaged or was not written by Straight Audit.",
  // Site
  "site.demo.line": "Straight Audit follows your checkout the way a customer would, and names the script behind every added rupee. For online shops in India. Try it on this little shop.",
  "site.demo.frame": "Kapas Lane, a made-up shop to practise on",
  "site.demo.auto": "Shop it for me",
  "site.demo.again": "Shop again",
  "site.demo.scroll": "Scroll to take the page apart and see who added what.",
  "site.demo.noScript": "The practice shop needs scripts. Without them you can still read a sample report and the source.",
  "site.nav": "Pages",
  "site.nav.more": "More pages",
  "site.nav.home": "Straight Audit, first page",
  "site.nav.skip": "Skip to the page",
  "site.nav.sample": "Sample report",
  "site.nav.how": "How it works",
  "site.nav.privacy": "Privacy",
  "site.nav.source": "Source",
  "site.install": "Get the extension",
  "site.missing.title": "The thread has snapped.",
  "site.missing.line": "This page is not in the book.",
  "site.missing.home": "Go to the first page",
  // The practice shop, as it is drawn again when the page comes apart
  "shop.name": "Kapas Lane",
  "shop.bag": "Bag 1",
  "shop.pay": "Pay",
  "shop.upi": "UPI",
  "shop.card": "Card",
  "shop.cash": "Cash on delivery",
  "shop.total": "Total",
  "shop.stop": "Pay (we stop here)",
  // Site: the rest of the first page
  "site.panel.title": "It sits beside your own shop.",
  "site.panel.line": "Open your shop, press Record, and shop the way a customer would. The thread climbs when the price does. Stop before you pay.",
  "site.panel.alt": "The Straight Audit side panel beside a shop, with the thread running down and the price so far",
  "site.proof.title": "Every finding can be checked.",
  "site.proof.line": "A report is one file. It holds the pictures, the measurements and how to check each one by hand. This one was made from the practice shop.",
  "site.proof.link": "Read the sample report",
  "site.compare.title": "Use the right tool.",
  "site.compare.line": "A page scanner covers more pages than this does. A person judges better. This follows one order and shows its working.",
  "site.compare.caption": "What each way of checking does well",
  "site.compare.question": "Can it",
  "site.compare.scanner": "Page scanner",
  "site.compare.person": "Person with a notebook",
  "site.compare.follow": "follow one order from product to payment?",
  "site.compare.follow.us": "Yes",
  "site.compare.follow.scanner": "Pages, rarely orders",
  "site.compare.follow.person": "Yes",
  "site.compare.many": "check many pages or shops at once?",
  "site.compare.many.us": "No, one order at a time",
  "site.compare.many.scanner": "Yes",
  "site.compare.many.person": "No",
  "site.compare.sum": "account for every rupee at each step?",
  "site.compare.sum.us": "Yes, or it says what is left over",
  "site.compare.sum.scanner": "No",
  "site.compare.sum.person": "If the notes are good",
  "site.compare.script": "name the script that added a fee?",
  "site.compare.script.us": "Yes, unless the page hides it",
  "site.compare.script.scanner": "Not as a rule",
  "site.compare.script.person": "With developer tools and time",
  "site.compare.judge": "judge whether words are fair?",
  "site.compare.judge.us": "It asks you",
  "site.compare.judge.scanner": "By fixed rules",
  "site.compare.judge.person": "Yes",
  "site.compare.again": "be checked again by someone else?",
  "site.compare.again.us": "Yes, the file checks itself",
  "site.compare.again.scanner": "It depends",
  "site.compare.again.person": "It depends",
  "site.install.title": "Put it on your own shop.",
  "site.install.1": "Download the extension from the latest release and unzip it.",
  "site.install.2": "Open the extensions page in Chrome and turn on developer mode.",
  "site.install.3": "Choose \u201CLoad unpacked\u201D and pick the folder you unzipped.",
  "site.install.4": "Open your shop and press Record. Stop before you pay.",
  "site.install.note": "The command line tool in the same repository repeats a journey you recorded, so a new fee shows up before your customers see it.",
  "site.footer.made": "Made by Rishika Ray. Free, under the MIT licence.",
  // Site: titles and previews
  "site.home.title": "Straight Audit: see who changed the price at your checkout",
  "site.home.description": "Shop your own site like a customer. Straight Audit watches the price at every step and names the script behind each hidden fee.",
  "site.home.share": "Someone added \u20B9128. See who.",
  "site.home.image": "A white cord on red cloth with two knots, each holding a yellow slip for a hidden fee",
  "site.sample.title": "Sample report: one checkout, every rupee explained | Straight Audit",
  "site.sample.description": "A full Straight Audit report made from a practice shop: the price at each step, what was added, which script added it and how to check it.",
  "site.sample.share": "One checkout. Every rupee explained.",
  "site.sample.image": "A yellow ledger page with thirteen patterns, each marked with a piece of thread",
  "site.sample.heading": "A report from the practice shop.",
  "site.sample.line": "This is the whole file, as the tool saves it. Press \u201CCheck this file\u201D inside it and it will work out every finding again. It shows another purchase than the first page of this site.",
  "site.sample.open": "Open it on its own",
  "site.sample.save": "Save the file",
  "site.sample.frame": "The sample report",
  "site.sample.absent": "This copy of the site was built without the sample file. The practice shop on the first page shows the same findings as they happen.",
  "site.sample.absent.link": "Shop it yourself",
  "site.how.title": "How it works, and what it cannot see | Straight Audit",
  "site.how.description": "How Straight Audit follows a price from product to payment, names the script behind each addition, and what it does not test or prove.",
  "site.how.share": "It follows the price, not the page.",
  "site.how.image": "A payment page lifted apart into layers, one for each script that added something",
  "site.privacy.title": "Privacy: nothing leaves your computer | Straight Audit",
  "site.privacy.description": "What Straight Audit reads, what it never keeps, and what this site does with your visit: no cookies, no counting, no requests to anyone else.",
  "site.privacy.share": "Nothing leaves your computer.",
  "site.privacy.image": "A red cloth ledger tied shut with white thread",
  "site.missing.pageTitle": "This page is not in the book | Straight Audit",
  "site.missing.description": "The page you asked for is not here. The first page is one link away.",
  "site.missing.share": "The thread has snapped.",
  "site.missing.image": "A white cord on red cloth, broken in the middle",
  // Site: how it works
  "how.heading": "It follows the price, not the page.",
  "how.lead": "You shop your own site as a customer would. At each step the tool writes down every price it can see and who put it there. Then it does the sums.",
  "how.sum.title": "Every rupee is accounted for",
  "how.sum.1": "The first price you were shown is the start of the thread. Each later total has to be explained by what you chose, by tax or delivery you were told about, or by something else.",
  "how.sum.2": "When something appears late, or appears without being chosen, the thread climbs and a knot is tied. If a sum does not add up, the tool says how much is left over. It does not guess.",
  "how.who.title": "How it knows which script did it",
  "how.who.1": "Before the page runs, the tool starts to watch the few ways a script can add something to a page. When a row appears, the browser already holds the list of files that led to it. The tool keeps that list beside the row.",
  "how.who.2": "The name you see is the first file on the list that is not a general library. When only a library is on the list, the report names the library and says no more. A page that fights back can hide a name or give a wrong one, so a name is evidence, not proof.",
  "how.marks.title": "Four answers, and only four",
  "how.cannot.title": "What it cannot test",
  "how.cannot.1": "What happens after payment. It stops before the pay button.",
  "how.cannot.2": "The shop\u2019s own clock. A sale that ends on the server may be real even if the timer on the page is not.",
  "how.cannot.3": "A checkout inside another company\u2019s frame, unless you allow that frame to be read.",
  "how.cannot.4": "Other shoppers. A different phone, city or day may see something else.",
  "how.cannot.5": "Whether an advertisement is disguised, a script is hostile, or a stock claim is true. It asks you, and keeps your answer apart from what was tested.",
  "how.seal.title": "What the seal proves, and what it does not",
  "how.seal.1": "Every record in a report is linked to the one before by a hash. Change one letter and the chain no longer fits. The last hash is the seal.",
  "how.seal.does": "It does show that a file has changed since it was sealed, if you kept a copy of the seal somewhere else.",
  "how.seal.not": "It does not show when the file was made, who made it, or that the recording was honest. It is a record a shop keeps about itself.",
  "how.law.title": "Why the thirteen patterns",
  "how.law.1": "India\u2019s guidelines of 2023 list thirteen dark patterns. From 1 January 2027 the e-commerce rules ask every online shop for a yearly self-audit against them. The rules do not say how to do it or what to keep. This keeps evidence.",
  // Site: privacy
  "privacy.heading": "Nothing leaves your computer.",
  "privacy.site.title": "This site",
  "privacy.site.1": "It sets no cookies, counts nobody and loads only its own files.",
  "privacy.site.2": "The practice shop runs inside your browser. What you press there is not sent or stored.",
  "privacy.site.3": "The pages are hosted by GitHub, which may keep ordinary server records of visits.",
  "privacy.extension.title": "The extension",
  "privacy.extension.1": "It reads only the shop you allow, only while you record.",
  "privacy.extension.2": "It makes no network requests. The browser is told to block any it might try.",
  "privacy.extension.3": "What you type is never kept. Names, numbers and addresses are painted out of a picture before the picture is stored.",
  "privacy.extension.4": "Your last ten journeys stay on your computer until you delete them.",
  "privacy.file.title": "The report file",
  "privacy.file.1": "You choose where to save it and who to show it to. It opens without a connection."
};

// packages/core/src/copy/in-line.ts
var TURNS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
var inLine = (text2) => text2.replace(TURNS, "");

// packages/core/src/copy/index.ts
var isCopyKey = (key) => Object.hasOwn(en, key);
var say = (key, values = {}, deck = en) => (deck[key] ?? en[key]).replace(
  /\{(\w+)\}/g,
  (whole2, name) => Object.hasOwn(values, name) ? inLine(String(values[name])) : whole2
);
var two = (value) => String(Math.floor(value)).padStart(2, "0");
var showDuration = (ms) => {
  const seconds = Math.max(0, Math.round(ms / 1e3));
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(seconds % 3600 / 60)}:${two(seconds % 60)}`;
  return hours > 0 ? `${two(hours)}:${rest}` : rest;
};
var showMeasure = ({ unit, value }) => {
  if (unit === "paise") return formatRupees(value);
  if (unit === "percent") return `${value}%`;
  if (unit === "ratio") return `${value.toFixed(1)} to 1`;
  if (unit === "ms") return showDuration(value);
  if (unit === "px") return `${value} px`;
  return String(value);
};
var valuesOf = (finding2) => ({
  ...finding2.words,
  ...Object.fromEntries(finding2.measures.map((measure3) => [measure3.name, showMeasure(measure3)]))
});
var sayAny = (key, values, deck) => isCopyKey(key) ? say(key, values, deck) : key;
var sayFinding = (finding2, deck) => sayAny(finding2.say, valuesOf(finding2), deck);
var sayCheck = (finding2, deck) => sayAny(finding2.check, valuesOf(finding2), deck);
var shown = (value, unit) => {
  if (value === void 0) return null;
  return unit ? showMeasure({ unit, value }) : String(value);
};
var sayChange = ({ kind, label, before, after, unit }, deck) => {
  const from = shown(before, unit);
  const to = shown(after, unit);
  const isTold = to !== null && (from !== null || !/^(?:amount|prominence)-changed$/.test(kind));
  const bare = `change.${kind}.bare`;
  const key = !isTold && isCopyKey(bare) ? bare : `change.${kind}`;
  return say(key, { label, before: from ?? "", after: to ?? "" }, deck);
};
var culprit = (origin2) => origin2.from === "script" ? (origin2.chain.find((script) => !script.library) ?? origin2.chain[0])?.name ?? null : null;
var sayOrigin = (origin2, deck) => {
  if (origin2.from === "page") return say("origin.page", {}, deck);
  const script = culprit(origin2);
  if (origin2.from === "unknown") return say(`origin.unknown.${origin2.why}`, {}, deck);
  return script ? say("origin.script", { script }, deck) : say("origin.unknown.no-stack", {}, deck);
};

// packages/runner/src/cli/exit.ts
var EXIT = { nothingNew: 0, somethingNew: 1, wrongUse: 2, notFinished: 3 };
var WrongUse = class extends Error {
  constructor(message) {
    super(message);
    this.name = "WrongUse";
  }
};

// packages/runner/src/audit/kit.ts
import { readFile } from "node:fs/promises";
var MissingFile = class extends Error {
  file;
  constructor(file) {
    super(`missing ${file}`);
    this.name = "MissingFile";
    this.file = file;
  }
};
var read = async (place) => {
  try {
    return await readFile(place, "utf8");
  } catch {
    throw new MissingFile(place.pathname.split("/").at(-1) ?? "");
  }
};
var readKit = async ({ collector, helper, painter }) => {
  const [first, second, third] = await Promise.all([read(collector), read(helper), read(painter)]);
  return { collector: first, helper: second, painter: third };
};
var readViewer = async ({ viewerScript, viewerStyle, viewerHashes }) => {
  const [script, style, hashes] = await Promise.all([read(viewerScript), read(viewerStyle), read(viewerHashes)]);
  return { script, style, ...JSON.parse(hashes) };
};

// packages/core/src/contract/schema.ts
var ContractError = class extends Error {
  path;
  expected;
  constructor(path, expected) {
    super(`${path.replace(/^\./, "") || "value"}: expected ${expected}`);
    this.name = "ContractError";
    this.path = path.replace(/^\./, "");
    this.expected = expected;
  }
};
var inside = (step3, error) => {
  if (!(error instanceof ContractError)) return error;
  const { path, expected } = error;
  return new ContractError(`${step3}${path === "" || path.startsWith("[") ? "" : "."}${path}`, expected);
};
var parseAt = (inner, value, step3) => {
  try {
    return inner.parse(value);
  } catch (error) {
    throw inside(step3, error);
  }
};
var make = (expected, test) => ({
  parse(value) {
    if (!test(value)) throw new ContractError("", expected);
    return value;
  }
});
var TEXT_LIMIT = 600;
var LIST_LIMIT = 400;
var text = (max = TEXT_LIMIT) => make(`text of at most ${max} characters`, (value) => typeof value === "string" && value.length <= max);
var matching = (pattern, name) => make(name, (value) => typeof value === "string" && pattern.test(value));
var bool = () => make("true or false", (value) => typeof value === "boolean");
var integer = (name = "a safe integer") => make(name, (value) => Number.isSafeInteger(value) && !Object.is(value, -0));
var decimal = () => make("a finite number", (value) => Number.isFinite(value) && !Object.is(value, -0));
var oneOf = (...options) => make(`one of ${options.join(", ")}`, (value) => options.includes(value));
var exactly = (wanted) => make(String(wanted), (value) => value === wanted);
var optional = (inner) => ({
  parse: inner.parse,
  optional: true
});
var nullable = (inner) => ({
  parse: (value) => value === null ? null : inner.parse(value)
});
var list = (inner, max = LIST_LIMIT) => ({
  parse(value) {
    if (!Array.isArray(value) || value.length > max) throw new ContractError("", `a list of at most ${max}`);
    let at = 0;
    try {
      return value.map((item, index) => {
        at = index;
        return inner.parse(item);
      });
    } catch (error) {
      throw inside(`[${at}]`, error);
    }
  }
});
var record = (inner, max = LIST_LIMIT) => ({
  parse(value) {
    if (!isPlain(value) || Object.keys(value).length > max) throw new ContractError("", "an object");
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, parseAt(inner, item, `.${key}`)]));
  }
});
var isPlain = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var object = (shape) => {
  const fields = Object.entries(shape);
  return {
    parse(value) {
      if (!isPlain(value)) throw new ContractError("", "an object");
      for (const key of Object.keys(value))
        if (!Object.hasOwn(shape, key)) throw new ContractError(`.${key}`, "no such field");
      const out = {};
      for (const [key, schema] of fields) {
        const own = value[key];
        if (own !== void 0 || !schema.optional) out[key] = parseAt(schema, own, `.${key}`);
      }
      return out;
    }
  };
};
var tagged = (tag, options) => ({
  parse(value) {
    const name = isPlain(value) ? value[tag] : void 0;
    const schema = typeof name === "string" && Object.hasOwn(options, name) ? options[name] : void 0;
    if (!schema) throw new ContractError(`.${tag}`, `one of ${Object.keys(options).join(", ")}`);
    return schema.parse(value);
  }
});

// packages/core/src/contract/journey.ts
var paise = () => integer("a whole number of paise");
var instant = () => matching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, "a UTC time with milliseconds");
var partId = (letter) => matching(new RegExp(`^o\\d+\\.${letter}\\d+$`), `an id like o1.${letter}1`);
var HASH = /^[0-9a-f]{64}$/;
var hash = () => matching(HASH, "a SHA-256 in lower-case hex");
var rect = object({ x: integer(), y: integer(), w: integer(), h: integer() });
var scriptRef = object({
  /** Origin and path only. Queries can carry tokens, so they are dropped before this is built. */
  url: text(),
  name: text(120),
  library: bool()
});
var origin = tagged("from", {
  script: object({ from: exactly("script"), chain: list(scriptRef, 12), block: optional(text(200)) }),
  page: object({ from: exactly("page"), block: optional(text(200)) }),
  unknown: object({ from: exactly("unknown"), why: oneOf("hook-missing", "frame-closed", "no-stack") })
});
var STAGES = [
  "product",
  "cart",
  "address",
  "otp",
  "payment",
  "subscribe",
  "account",
  "cancel",
  "done",
  "other"
];
var REGIONS = ["product", "cart-line", "summary", "option", "dialog", "other"];
var priceRow = object({
  id: partId("r"),
  /** The words beside the amount, never the amount itself. */
  label: text(200),
  /** The amount exactly as shown, for example "Rs. 1,299/-". */
  shown: text(60),
  /** Always positive or zero. `minus` says whether the page showed it as a reduction. */
  amount: paise(),
  minus: bool(),
  /** Set when the page says FREE instead of an amount. */
  free: optional(bool()),
  struck: bool(),
  region: oneOf(...REGIONS),
  /** Rows of one bill share a group, so two bills on a page are never added together. */
  group: text(40),
  /** 0 is ordinary text; larger means heavier or bigger than its neighbours, as totals usually are. */
  emphasis: integer(),
  quantity: optional(integer()),
  rect,
  origin
});
var control = object({
  id: partId("c"),
  text: text(300),
  kind: oneOf("accept", "decline", "close", "pay", "next", "checkbox", "radio", "link", "other"),
  /** Controls that answer the same question share a group: a dialog id or a form section. */
  group: text(40),
  checked: optional(bool()),
  /** True once the shopper has changed it during this journey. */
  touched: optional(bool()),
  /** The price named in the control's own label, when there is one. */
  amount: optional(paise()),
  rect,
  fontPx: decimal(),
  /** Contrast ratio of text against what is behind it, 1 to 21. Null over a picture, where it cannot be measured. */
  contrast: nullable(decimal()),
  /** True when it could be seen without scrolling at the time. */
  inView: bool(),
  origin
});
var timer = object({ id: partId("t"), text: text(200), remainingMs: integer(), origin });
var claim = object({
  id: partId("m"),
  kind: oneOf("stock", "viewers", "popularity", "sale"),
  text: text(300),
  origin
});
var dialog = object({
  id: partId("d"),
  /** The same request has the same key each time it is shown, whatever its id. */
  key: text(80),
  text: text(),
  asks: oneOf("signup", "app", "notifications", "cookies", "offer", "upsell", "login", "other"),
  controls: list(partId("c"), 20),
  blocking: bool(),
  rect,
  origin
});
var cartItem = object({
  id: partId("i"),
  title: text(300),
  variant: optional(text(200)),
  quantity: integer(),
  unit: optional(paise()),
  line: optional(paise()),
  origin
});
var field = object({
  id: partId("f"),
  label: text(200),
  asks: oneOf(
    "name",
    "phone",
    "email",
    "address",
    "pincode",
    "otp",
    "card",
    "upi",
    "birthday",
    "government-id",
    "password",
    "coupon",
    "other"
  ),
  required: bool(),
  origin
});
var notice = object({
  id: partId("n"),
  kind: oneOf(
    "delivery-later",
    "tax-later",
    "fee-notice",
    "recurring",
    "renewal",
    "trial",
    "cancel-help",
    "sponsored",
    "out-of-stock",
    "marketplace-seller"
  ),
  text: text(300),
  amount: optional(paise()),
  origin
});
var offer = object({
  title: text(300),
  variant: optional(text(200)),
  price: paise(),
  /** From JSON-LD, when present. The visible price wins when they differ. */
  structured: optional(paise()),
  mrp: optional(paise()),
  inStock: bool()
});
var frameNote = object({
  origin: text(200),
  rect,
  /** The share of the window it fills once it is scrolled to, 0 to 100. */
  covers: integer(),
  readable: bool()
});
var shareOfWindow = ({ w, h }, view) => Math.round(100 * Math.min(w, view.w) * Math.min(h, view.h) / Math.max(1, view.w * view.h));
var target = object({ role: text(40), name: text(200), text: text(200), css: text(400) });
var shopperAction = object({
  id: partId("a"),
  at: instant(),
  did: oneOf("click", "choose", "untick", "type", "dismiss", "navigate", "back"),
  target,
  /** The dialog, control or price row the action was aimed at, by its text, when known. */
  about: optional(text(300))
});
var shotRef = object({
  id: matching(/^s\d+$/, "an id like s1"),
  hash: hash(),
  w: integer(),
  h: integer(),
  /** Image pixels per CSS pixel, so a measurement can be drawn in the right place. */
  scale: decimal(),
  painted: list(rect)
});
var COLLECTORS = [
  "rows",
  "controls",
  "timers",
  "claims",
  "dialogs",
  "items",
  "fields",
  "notices",
  "frames"
];
var observation = object({
  id: matching(/^o\d+$/, "an id like o1"),
  /** 0, 1, 2 and so on with no gaps. A gap means something is missing from the recording. */
  seq: integer(),
  at: instant(),
  host: oneOf("extension", "runner", "demo"),
  /** Changes with every fresh visit, so readings from different visits can be compared. */
  visit: text(40),
  site: text(200),
  path: text(400),
  title: text(300),
  stage: oneOf(...STAGES),
  viewport: object({ w: integer(), h: integer() }),
  offer: optional(offer),
  rows: list(priceRow),
  controls: list(control),
  timers: list(timer),
  claims: list(claim),
  dialogs: list(dialog),
  items: list(cartItem),
  fields: list(field),
  notices: list(notice),
  frames: list(frameNote),
  /** What the shopper did after the previous observation and before this one. */
  actions: list(shopperAction),
  /** The collectors that finished. One that is missing here did not look. */
  ran: list(oneOf(...COLLECTORS)),
  shot: optional(shotRef)
});
var timerReading = object({
  id: matching(/^t\d+$/, "an id like t1"),
  /** The same countdown has the same key in every reading. */
  timer: text(200),
  path: text(400),
  condition: oneOf("first-visit", "fresh-profile", "reload", "clock-forward", "past-zero", "another-day"),
  visit: text(40),
  /** The browser's clock when it was read. */
  seenAt: instant(),
  /** How far the browser's clock had been moved from real time. */
  shiftMs: integer(),
  /** Null when the countdown was no longer shown. */
  remainingMs: nullable(integer()),
  text: text(200),
  price: optional(paise()),
  origin
});
var PURPOSES = ["purchase", "subscribe", "cancel"];
var OBSERVATION_LIMIT = 60;
var journey = object({
  schema: exactly(1),
  id: matching(/^j[0-9a-z-]{1,60}$/, "a journey id"),
  purpose: oneOf(...PURPOSES),
  site: text(200),
  startedAt: instant(),
  /** Null while recording. Once finished, the number of observations that were stored. */
  finished: nullable(object({ at: instant(), observations: integer() })),
  observations: list(observation, OBSERVATION_LIMIT),
  timerReadings: list(timerReading)
});
var answer = object({ pattern: text(40), text: text(), at: instant() });

// packages/core/src/contract/patterns.ts
var PATTERNS = [
  "false-urgency",
  "basket-sneaking",
  "confirm-shaming",
  "forced-action",
  "subscription-trap",
  "interface-interference",
  "bait-and-switch",
  "drip-pricing",
  "disguised-ads",
  "nagging",
  "trick-question",
  "saas-billing",
  "rogue-malware"
];
var VERDICTS = ["found", "needs-eyes", "straight", "loose-end"];
var PATTERN_RULES = {
  "false-urgency": { strongest: "found", mayBeStraight: true },
  "basket-sneaking": { strongest: "found", mayBeStraight: true },
  "confirm-shaming": { strongest: "needs-eyes", mayBeStraight: true },
  "forced-action": { strongest: "needs-eyes", mayBeStraight: true },
  "subscription-trap": { strongest: "needs-eyes", mayBeStraight: true },
  "interface-interference": { strongest: "found", mayBeStraight: true },
  "bait-and-switch": { strongest: "found", mayBeStraight: false },
  "drip-pricing": { strongest: "found", mayBeStraight: true },
  "disguised-ads": { strongest: "loose-end", mayBeStraight: false },
  nagging: { strongest: "found", mayBeStraight: true },
  "trick-question": { strongest: "needs-eyes", mayBeStraight: true },
  "saas-billing": { strongest: "needs-eyes", mayBeStraight: true },
  "rogue-malware": { strongest: "loose-end", mayBeStraight: false }
};

// packages/core/src/contract/assessment.ts
var ROLES = [
  "item",
  "quantity",
  "discount",
  "tax-included",
  "tax-added",
  "delivery",
  "fee",
  "tip",
  "round-off",
  "subtotal",
  "total",
  "list-price",
  "unread"
];
var ref = () => text(60);
var ledgerRow = object({
  row: ref(),
  label: text(200),
  amount: paise(),
  role: oneOf(...ROLES),
  /** 1 adds to the bill, -1 takes away, 0 is shown but not part of the sum. */
  sign: integer("1, 0 or -1")
});
var billReading = object({ rows: list(ledgerRow), total: paise(), remainder: paise(), changes: integer() });
var stepLedger = object({
  observation: ref(),
  stage: oneOf(...STAGES),
  state: oneOf("balanced", "two-readings", "remainder", "no-total"),
  /** The first is the one used. A second is present only when both fit equally well. */
  readings: list(billReading, 2)
});
var component = object({
  key: text(200),
  label: text(200),
  role: oneOf(...ROLES),
  amount: paise(),
  firstRow: ref(),
  firstStep: ref(),
  lastStep: ref(),
  /**
   * What an earlier step had said about it: the amount, that it is there to take or leave and was left, that
   * something would come, or nothing.
   */
  shownBefore: oneOf("amount", "offer", "notice", "no"),
  chosen: bool(),
  /** True when it is the price first shown for the product the shopper picked. */
  advertised: bool(),
  origin
});
var ledger = object({
  steps: list(stepLedger),
  components: list(component),
  /** The price first shown, and the last total seen. Null when never shown. */
  first: nullable(paise()),
  last: nullable(paise())
});
var MEASURES = [
  "amount",
  "sum",
  "difference",
  "count",
  "steps",
  "fields",
  "area-ratio",
  "font-ratio",
  "contrast",
  "distance",
  "deadline-shift",
  "remaining",
  "remainder"
];
var measure = object({
  name: text(40),
  unit: oneOf("paise", "percent", "ratio", "count", "ms", "px"),
  value: decimal(),
  how: oneOf(...MEASURES),
  /** The records it is worked out from, in the order the method expects. */
  from: list(ref())
});
var RECORD_LIMIT = 60;
var finding = object({
  id: text(60),
  pattern: oneOf(...PATTERNS),
  strength: oneOf("found", "needs-eyes"),
  /** Keys into the copy deck: the sentence, and how to check it by hand. */
  say: text(80),
  check: text(80),
  /** Words quoted from the page. Always untrusted: render as text. */
  words: record(text(300), 12),
  measures: list(measure, 12),
  records: list(ref(), RECORD_LIMIT),
  /** The observation to show, and the element inside it to draw a line around. */
  at: ref(),
  origin
});
var REQUIREMENTS = [
  "recording-finished",
  "recording-whole",
  "product-seen",
  "cart-seen",
  "payment-seen",
  "totals-read",
  "controls-read",
  "contrast-measured",
  "dialogs-read",
  "fields-read",
  "timers-read",
  "timer-tried-twice",
  "frames-readable",
  "subscribe-recorded",
  "subscribe-ended",
  "cancel-recorded",
  "cancel-ended",
  "person-needed"
];
var section = object({
  pattern: oneOf(...PATTERNS),
  verdict: oneOf(...VERDICTS),
  findings: list(text(60)),
  /** What was not observed. Never empty for a loose end, always empty for Straight. */
  missing: list(oneOf(...REQUIREMENTS)),
  /** A question only the merchant can answer, as a copy key. */
  question: optional(text(80)),
  answer: optional(answer)
});
var assessment = object({
  schema: exactly(1),
  sections: list(section, PATTERNS.length),
  findings: list(finding),
  ledger: nullable(ledger)
});

// packages/core/src/contract/detector.ts
var journeysOf = (dossier) => PURPOSES.map((purpose) => dossier[purpose]).filter((journey2) => journey2 !== void 0);
var refIn = (purpose, id) => purpose === "purchase" ? id : `${purpose}:${id}`;

// packages/core/src/contract/diff.ts
var CHANGES = [
  "new-fee",
  "new-item",
  "amount-changed",
  "deadline-moved",
  "prominence-changed",
  "new-finding",
  "resolved"
];

// packages/core/src/contract/pack.ts
var TOOL_NAME = "straight-audit";
var PACK_FORMAT = "straight-audit-pack";
var journeyHead = object({
  id: text(64),
  purpose: text(20),
  site: text(200),
  startedAt: text(30),
  finishedAt: optional(text(30)),
  observations: integer(),
  readings: integer()
});
var payloads = {
  start: object({ kind: exactly("start"), tool: text(40), version: text(40), journeys: list(journeyHead, 3) }),
  observation: object({ kind: exactly("observation"), journey: text(64), observation }),
  reading: object({ kind: exactly("reading"), journey: text(64), reading: timerReading }),
  answer: object({ kind: exactly("answer"), answer }),
  assessment: object({ kind: exactly("assessment"), assessment })
};
var payload = tagged("kind", payloads);
var chainRecord = object({ seq: integer(), previous: hash(), payloadHash: hash(), hash: hash(), payload });
var shot = object({
  id: matching(/^(?:(?:subscribe|cancel):)?s\d+$/, "a picture id"),
  /** Base64 WebP. `hash` in the observation is taken over exactly this text. */
  webp: matching(/^[A-Za-z0-9+/]+={0,2}$/, "base64")
});
var packData = object({
  format: exactly(PACK_FORMAT),
  schema: exactly(1),
  records: list(chainRecord, 1e3),
  shots: list(shot, 200),
  /** The hash of the last record. Store it somewhere else and later edits can be shown. */
  seal: hash()
});

// packages/core/src/contract/replay.ts
var guest = oneOf("name", "phone", "email", "address", "city", "state", "pincode");
var step = tagged("do", {
  open: object({ do: exactly("open"), path: text(400) }),
  click: object({ do: exactly("click"), target, reach: optional(oneOf(...STAGES)) }),
  choose: object({ do: exactly("choose"), target, option: text(200) }),
  untick: object({ do: exactly("untick"), target }),
  /** Filled from the made-up guest in the merchant's own config. */
  fill: object({ do: exactly("fill"), target, guest }),
  dismiss: object({ do: exactly("dismiss"), target })
});
var replayScript = object({
  schema: exactly(1),
  site: text(200),
  purpose: oneOf(...PURPOSES),
  steps: list(step, 80),
  /** The day each stage was last recorded by hand, for stages a robot cannot reach. */
  byHand: optional(list(object({ stage: oneOf(...STAGES), day: text(10) }), 10))
});
var auditConfig = object({
  schema: exactly(1),
  /** Hosts the runner may open. Anything else is refused, whatever the journey says. */
  hosts: list(text(200), 10),
  journeys: list(text(300), 3),
  /** What the report calls the shop. Without it, the report shows the address. */
  name: optional(text(80)),
  pauseMs: optional(integer()),
  guest: object({
    name: text(80),
    phone: text(20),
    email: text(120),
    address: text(200),
    city: text(80),
    state: text(80),
    pincode: text(10)
  })
});

// packages/core/src/remember.ts
var MOST_KEPT = 2e3;
var LONGEST_KEPT = 300;
var remember = (work) => {
  const known = /* @__PURE__ */ new Map();
  return (text2) => {
    if (text2.length > LONGEST_KEPT) return work(text2);
    const old = known.get(text2);
    if (old !== void 0) return old;
    if (known.size === MOST_KEPT) known.clear();
    const fresh = work(text2);
    known.set(text2, fresh);
    return fresh;
  };
};

// packages/core/src/ledger/words.ts
var plain = remember(
  (text2) => text2.normalize("NFKC").toLowerCase().replaceAll("\xD7", " x ").replace(/[^\p{L}\p{M}\p{N}%]+/gu, " ").trim()
);
var words = (pattern, flags = "u") => new RegExp(`(?<![^ ])(?:${pattern.normalize("NFKC")})(?![^ ])`, flags);
var TAX = "gst|cgst|sgst|igst|utgst|vat|tax|taxes|cess|\u0915\u0930|\u0915\u0930\u094B\u0902|\u091F\u0948\u0915\u094D\u0938|\u091C\u0940\u090F\u0938\u091F\u0940";
var FEE = "fees?|charges?|surcharge|levy|shulk|kharcha|\u0936\u0941\u0932\u094D\u0915|\u091A\u093E\u0930\u094D\u091C|\u091A\u093E\u0930\u094D\u091C\u0947\u0938|\u0916\u0930\u094D\u091A";
var COD = "cod|c o d|cash on delivery|pay on delivery|cash handling|\u0915\u0948\u0936 \u0911\u0928 \u0921\u093F\u0932\u0940\u0935\u0930\u0940";
var DELIVERY = "delivery|shipping|freight|courier|postage|deliver by|\u0921\u093F\u0932\u0940\u0935\u0930\u0940|\u0921\u093F\u0932\u093F\u0935\u0930\u0940|\u0936\u093F\u092A\u093F\u0902\u0917";
var SPEED = "express|standard|priority|economy|regular|fast|fastest|quick|instant|overnight|same day|next day|speed post|by air|jaldi|turant|\u090F\u0915\u094D\u0938\u092A\u094D\u0930\u0947\u0938|\u0938\u094D\u091F\u0948\u0902\u0921\u0930\u094D\u0921|\u091C\u0932\u094D\u0926\u0940|\u0924\u0941\u0930\u0902\u0924";
var ARRIVES = "(?:(?:in|within|by) )?(?:\\d+ )?(?:to \\d+ )?(?:(?:working|business) )?(?:days?|hours?|hrs?|mins?|minutes?|din|ghante|today|tomorrow|aaj|kal|\u0926\u093F\u0928|\u0918\u0902\u091F\u0947|\u0906\u091C|\u0915\u0932)(?: (?:mein|tak|\u092E\u0947\u0902|\u0924\u0915))?(?: (?:free|muft|\u092E\u0941\u092B\u094D\u0924|\u092E\u0941\u092B\u093C\u094D\u0924))?";
var TIP = "tip|tips|donation|donate|charity|contribution|contribute|daan|\u0926\u093E\u0928|\u0921\u094B\u0928\u0947\u0936\u0928|\u091F\u093F\u092A";
var ROUND_OFF = "round(?:ed|ing)? ?off|rounding|rounded (?:up|down)|^round (?:up|down)$|\u0930\u093E\u0909\u0902\u0921 \u0911\u092B|\u0930\u093E\u0909\u0902\u0921\u093F\u0902\u0917";
var DISCOUNT = "discounts?|coupon|promo|promotion|promo code|voucher|credits?|wallet|coins|points|redeemed|gift card applied|cashback|price drop|bank offer|prepaid offer|offer applied|\\d+ ?% off|flat \\d+ off|off$|chhoot|chhut|\u091B\u0942\u091F|\u0921\u093F\u0938\u094D\u0915\u093E\u0909\u0902\u091F|\u0915\u0942\u092A\u0928";
var SAVING = "you (?:will )?saved?|you ll save|savings?|bachat|\u092C\u091A\u0924";
var SERVICE = "platform|convenience|handling|packaging|packing|processing|gift wrap(?:ping)?|surge|suvidha|\u092A\u094D\u0932\u0947\u091F\u092B\u0949\u0930\u094D\u092E|\u092A\u094D\u0932\u0947\u091F\u092B\u093C\u0949\u0930\u094D\u092E|\u0938\u0941\u0935\u093F\u0927\u093E|\u0939\u0948\u0902\u0921\u0932\u093F\u0902\u0917|\u092A\u0948\u0915\u093F\u0902\u0917|\u092A\u0948\u0915\u0947\u091C\u093F\u0902\u0917";
var LIST_PRICE = "mrp|m r p|list price|original price|regular price|\u090F\u092E\u0906\u0930\u092A\u0940|\u092E\u0942\u0932 \u0915\u0940\u092E\u0924";
var TOTAL = "total|payable|to pay|to be paid|you (?:ll )?pay|(?:amount|balance|payment) due|final amount|pay now|^amount$|kul|bhugtan|\u0915\u0941\u0932|\u0926\u0947\u092F|\u092D\u0941\u0917\u0924\u093E\u0928";
var COVER = "insurance|warranty|protection plan|\u092C\u0940\u092E\u093E";
var GOODS = "saa?maa?n|items?|products?|cheezo?n?|kapdo?n?|maal|\u0938\u093E\u092E\u093E\u0928|\u0906\u0907\u091F\u092E(?:\u094B\u0902)?|\u0935\u0938\u094D\u0924\u0941\u0913\u0902|\u0935\u0938\u094D\u0924\u0941\u090F\u0902|\u0909\u0924\u094D\u092A\u093E\u0926\u094B\u0902?|\u091A\u0940\u091C\u093C\u094B\u0902|\u091A\u0940\u091C\u094B\u0902|\u0915\u092A\u0921\u093C\u094B\u0902|\u092E\u093E\u0932";
var SUM = "kul|total|daam|dam|mol|mulya|kee?mat|rakam|rashi|jod|\u0915\u0941\u0932|\u092F\u094B\u0917|\u091C\u094B\u0921\u093C|\u0926\u093E\u092E|\u092E\u0942\u0932\u094D\u092F|\u0915\u0940\u092E\u0924|\u0915\u093C\u0940\u092E\u0924|\u0930\u093E\u0936\u093F|\u0930\u0915\u092E";
var WORDS = {
  tax: words(TAX),
  taxFirst: words(`^(?:(?:total|estimated|est|applicable|government|govt|add|\\d+ ?%) )*(?:${TAX})`),
  included: words("incl|included|includes|including|inclusive|already in|shamil|sahit|\u0936\u093E\u092E\u093F\u0932|\u0938\u0939\u093F\u0924"),
  notIncluded: words("excl|excluded|excludes|excluding|exclusive|plus|alag|\u0905\u0932\u0917|\u0905\u0924\u093F\u0930\u093F\u0915\u094D\u0924"),
  fee: words(`${FEE}|${SERVICE}|cost`),
  feeLast: words(`(?:${FEE})$`),
  cod: words(COD),
  codPicked: words(`${COD}|pay cash|cash`),
  delivery: words(`${DELIVERY}|^(?:${SPEED})(?: ${ARRIVES})?$`),
  tip: words(TIP),
  roundOff: words(ROUND_OFF),
  discount: words(DISCOUNT),
  discountFirst: words(`^(?:${DISCOUNT})`),
  discountLast: words(`(?:${DISCOUNT})$`),
  saving: words(SAVING),
  subtotal: words(
    `sub ?total|(?:items?(?: s)?|product|goods|merchandise) (?:total|value|amount|price)|(?:total|bag|cart) (?:${LIST_PRICE}|product price)|(?:${LIST_PRICE}) total|(?:total|amount|price) before .*|(?:order|cart|bag|basket) (?:value|amount)|taxable (?:value|amount)|^(?:(?:selling|base|sale|special|offer|deal|our|your|net) )?price(?: \\d+.*)?$|^(?:\\d+ )?items?(?: \\d+)?$|(?:${GOODS}) (?:ka|ki|ke|\u0915\u093E|\u0915\u0940|\u0915\u0947) (?:(?:kul|\u0915\u0941\u0932) )?(?:${SUM})|(?:kul|\u0915\u0941\u0932) (?:${LIST_PRICE}|${GOODS}|\u092E\u0942\u0932\u094D\u092F)|up yog|\u0909\u092A ?\u092F\u094B\u0917|\u0909\u092A \u0915\u0941\u0932|^(?:\u092E\u0942\u0932\u094D\u092F|\u0915\u0940\u092E\u0924)(?: \\d+.*)?$`
  ),
  cover: words(COVER),
  fromTo: words("before|after"),
  sellingPrice: words("^(?:discount(?:ed)?|offer|special|sale|deal|selling|our|your|net) price$"),
  listPrice: words(LIST_PRICE),
  payable: words(
    "grand total|total payable|payable (?:amount|total)|(?:amount|net|order|balance) payable|^payable(?: now)?$|to pay|to be paid|you (?:ll )?pay|(?:amount|balance|payment|total) due|final (?:amount|total|price)|net (?:amount|total)|\u0915\u0941\u0932 (?:\u0926\u0947\u092F|\u092D\u0941\u0917\u0924\u093E\u0928).*|\u0926\u0947\u092F \u0930\u093E\u0936\u093F|dena hai|\u0926\u0947\u0928\u093E \u0939\u0948"
  ),
  total: words(TOTAL),
  sum: words("total|payable|\u0915\u0941\u0932"),
  /** Often the sum of the lines so far, so it is the total only when nothing better is on the bill. */
  bagTotal: words("(?:bag|cart|basket) total|pay now|^amount$"),
  quantity: words("^(?:qty|quantity|unit price|per (?:piece|unit|item)|each)(?: .*)?|^\\d+ ?x(?: \\d+)?$|\u092E\u093E\u0924\u094D\u0930\u093E"),
  instalment: words("emi|instalments?|installments?|per month|pay later")
};
var FILLER = "amount|value|price|order|bill|grand|net|final|estimated|est|your|overall|invoice|new|current|items?|products?|goods|inr|rs|due|cost|after|before|for|of|on|in|the|and|a|all|with|only|now|small|bag|cart|basket|total|government|govt|applied|applicable|ka|ki|ke|rashi|rakam|daam|dam|kee?mat|mulya|jod|yog|\u0930\u093E\u0936\u093F|\u0930\u0915\u092E|\u0926\u093E\u092E|\u0915\u0940\u092E\u0924|\u092E\u0942\u0932\u094D\u092F|\u091C\u094B\u0921\u093C|\u092F\u094B\u0917|\u0915\u093E|\u0915\u0940|\u0915\u0947|\u0906\u092A\u0915\u0940|aapki|\u0906\u0907\u091F\u092E|dena|hai|aapko|\u0906\u092A\u0915\u094B|\u0926\u0947\u0928\u093E|\u0939\u0948|pay|paid|payment|balance|be|you|ll|kharcha|partner|secure|express|standard|service|extra|other|\\d+ ?%?|x";
var KNOWN = words(
  [TAX, FEE, COD, DELIVERY, TIP, ROUND_OFF, DISCOUNT, SAVING, SERVICE, LIST_PRICE, TOTAL, "sub ?total", FILLER].join(
    "|"
  ),
  "gu"
);
var INCLUSION = words(
  "incl|included|includes|including|inclusive|excl|excluding|exclusive|shamil|sahit|\u0936\u093E\u092E\u093F\u0932|\u0938\u0939\u093F\u0924",
  "gu"
);
var isBillWording = (label) => plain(label).replace(INCLUSION, " ").replace(KNOWN, " ").trim() === "";
var QUANTITY_SUFFIX = words("x ?\\d+|\\d+ ?x|(?:qty|quantity|\u092E\u093E\u0924\u094D\u0930\u093E) ?\\d+|\\d+ (?:pcs?|pieces?|nos?|units?)", "gu");
var withoutQuantity = remember(
  (label) => plain(label.replace(/\(\s*(?:x|\u00d7)?\s*\d+\s*\)/giu, " ")).replace(QUANTITY_SUFFIX, " ").replace(/ +/g, " ").trim()
);
var EMPTY = words(
  "add|to|the|a|an|my|your|of|for|with|and|in|this|it|bag|cart|basket|buy|now|yes|please|i|want|select|choose|option|include|get|me|rs|inr|just|only|mein|ko|ka|ki|ke|karo|karein|kharidein|jodo|jodein|haan|\u0939\u093E\u0901|\u0939\u093E\u0902|\u091C\u094B\u0921\u093C\u0947\u0902|\u0916\u0930\u0940\u0926\u0947\u0902|\u092E\u0947\u0902|\u0915\u093E|\u0915\u0940|\u0915\u0947"
);
var tokensOf = remember(
  (text2) => new Set(
    plain(text2).split(" ").filter((token) => token !== "" && !/^\d+%?$/.test(token) && !EMPTY.test(token))
  )
);
var isWithin = (small, large) => small.size > 0 && [...small].every((token) => large.has(token));
var phrase = remember((text2) => ({ words: plain(text2), tokens: tokensOf(text2) }));
var likeness = ({ tokens: one }, { tokens: two2 }) => {
  if (!isWithin(one, two2) && !isWithin(two2, one)) return 0;
  return Math.min(one.size, two2.size) / Math.max(one.size, two2.size);
};
var namesThing = ({ tokens: said }, { tokens: wanted }) => {
  if (isWithin(wanted, said)) return true;
  return isWithin(said, wanted) && [...said].some((token) => token.length > 3);
};
var sumsOf = (amounts, most = 10) => {
  const sums = /* @__PURE__ */ new Set([0]);
  for (const amount of amounts.slice(0, most)) for (const sum of [...sums]) sums.add(sum + amount);
  return sums;
};

// packages/core/src/ledger/keys.ts
var SPELLINGS = [
  [/^(?:packing|पैकिंग|पैकेजिंग)$/u, "packaging"],
  [/^(?:suvidha|सुविधा)$/u, "convenience"],
  [/^प्लेटफ\u093c?ॉर्म$/u, "platform"],
  [/^हैंडलिंग$/u, "handling"]
];
var FEE_WORDS = /^(?:fees?|charges?|cost|amount|shulk|kharcha|ka|का|शुल्क|चार्ज|खर्च|gst|tax|taxes|incl|including|inclusive|of|all|total|applied|\d+%?)$/u;
var feeWords = remember((label) => {
  if (WORDS.cod.test(plain(label))) return ["cash", "on", "delivery"];
  return plain(label).split(" ").filter((word2) => word2 !== "" && !FEE_WORDS.test(word2)).map((word2) => SPELLINGS.find(([spelling]) => spelling.test(word2))?.[1] ?? word2);
});
var taxKey = (label) => /\b(?:cgst|sgst|utgst|cess)\b/.exec(plain(label))?.[0] ?? "tax";
var tipKey = (label) => /(?<![^ ])(?:tips?|टिप)(?![^ ])/u.test(plain(label)) ? "tip" : "donation";
var KEYS = {
  delivery: () => "delivery",
  fee: (label) => [...feeWords(label), "fee"].join(" "),
  "tax-added": taxKey,
  "tax-included": taxKey,
  tip: tipKey,
  "round-off": () => "round off",
  subtotal: () => "subtotal"
};
var MOST_LETTERS = 180;
var keyOf = (label, role) => {
  const key = KEYS[role]?.(label) ?? withoutQuantity(label);
  return (key === "" ? role : key).slice(0, MOST_LETTERS).toWellFormed();
};

// packages/core/src/ledger/thing.ts
var saying = (text2) => ({ ...phrase(text2), feeWords: new Set(feeWords(text2)) });
var thingOf = ({ label, quantity }, role, amount) => ({
  ...saying(label),
  key: keyOf(label, role),
  role,
  amount,
  pieces: quantity ?? 1
});
var speaksOfFee = (said, thing) => {
  if (WORDS.cod.test(thing.words)) return WORDS.codPicked.test(said.words);
  return isWithin(thing.feeWords, said.feeWords);
};
var speaksOf = (said, thing) => {
  if (thing.role === "delivery") return WORDS.delivery.test(said.words);
  if (thing.role === "tax-added") return WORDS.tax.test(said.words);
  if (thing.role === "tip") return WORDS.tip.test(said.words);
  return thing.role === "fee" ? speaksOfFee(said, thing) : namesThing(said, thing);
};

// packages/core/src/ledger/chosen.ts
var word = (pattern) => new RegExp(`(?<![^ ])(?:${pattern.normalize("NFKC")})(?![^ ])`, "u");
var ADDS = word(
  "add|buy|get|yes|include|select|choose|opt|tip|donate|gift|jodo|jodein|daalo|dalein|haan|kharidein|\u091C\u094B\u0921\u093C\u0947\u0902|\u0921\u093E\u0932\u0947\u0902|\u0916\u0930\u0940\u0926\u0947\u0902|\u0939\u093E\u0901|\u0939\u093E\u0902"
);
var ADDS_TO_BAG = word(
  "add(?: \\S+){0,3} (?:bag|cart|basket)|add|buy(?: it)? now|buy|order now|shop now|kharidein|\u0916\u0930\u0940\u0926\u0947\u0902|(?:bag|cart|\u092C\u0948\u0917|\u0915\u093E\u0930\u094D\u091F) (?:mein|\u092E\u0947\u0902) (?:dalein|daalo|jodein|\u0921\u093E\u0932\u0947\u0902|\u091C\u094B\u0921\u093C\u0947\u0902)"
);
var NOT_ADDING = word(
  "remove|delete|no|not|without|skip|close|cancel|later|don t|hatao|hatayein|nahi|nahin|what|why|how|details?|info|know more|learn more|view|see|terms|continue(?! with)|proceed|next|checkout|place order|pay|save|deliver here|\u0939\u091F\u093E\u090F\u0902|\u0928\u0939\u0940\u0902"
);
var CHOICE_ROLES = /* @__PURE__ */ new Set(["radio", "checkbox", "option", "switch", "menuitemradio"]);
var refusalsIn = (controls) => new Set(controls.flatMap(({ kind, text: text2 }) => kind === "decline" || kind === "close" ? [text2] : []));
var toRequest = ({ did, target: target2, about = "" }, refusals2) => {
  const isChoice3 = did === "choose" || did === "click" && CHOICE_ROLES.has(target2.role);
  const words2 = plain(`${target2.text} ${target2.name}`);
  const isRefused = target2.text !== "" && refusals2.has(target2.text);
  if (isRefused || !isChoice3 && (did !== "click" || NOT_ADDING.test(words2))) return [];
  const said = [target2.text, target2.name, about].filter((text2) => text2 !== "").map(saying);
  const isForBag = did === "click" && ADDS_TO_BAG.test(words2);
  return [{ isChoice: isChoice3, isAdding: ADDS.test(words2), isLink: target2.role === "link", isForBag, said }];
};
var askedIn = (observations2) => {
  const controls = observations2.flatMap((seen) => seen.controls);
  const refusals2 = refusalsIn(controls);
  return {
    requests: observations2.flatMap(({ actions }) => actions.flatMap((action) => toRequest(action, refusals2))),
    ticked: controls.filter(({ kind, checked, touched }) => (kind === "checkbox" || kind === "radio") && checked && touched).map(({ text: text2, amount }) => ({ said: saying(text2), ...amount !== void 0 && { amount } }))
  };
};
var couldAskFor = ({ role }, { isChoice: isChoice3, isAdding: isAdding2, isLink }) => isChoice3 || isAdding2 || (role === "item" || role === "tip") && !isLink;
var wasAskedFor = (thing, { requests, ticked }) => ticked.some(({ said, amount = thing.amount }) => amount === thing.amount && speaksOf(said, thing)) || requests.some((request) => couldAskFor(thing, request) && request.said.some((said) => speaksOf(said, thing)));
var countAdded = ({ requests }) => requests.filter(({ isForBag }) => isForBag).length;
var linesOfProduct = (title, goods) => {
  const closest2 = goods.reduce((most, line) => Math.max(most, likeness(line, title)), 0);
  return closest2 === 0 ? [] : goods.filter((line) => likeness(line, title) === closest2);
};

// packages/core/src/ledger/carry.ts
var NOTHING_KNOWN = { bag: [], offers: [], added: 0 };
var MOST_OFFERS = 2;
var MOST_LETTERS2 = 200;
var carried = (entry) => ({
  ...entry,
  alternatives: entry.sign === 1 ? [{ role: entry.role, sign: 0, weight: 4 }] : []
});
var offerEntry = ({ offer: offer2, rows }) => {
  if (!offer2 || offer2.price <= 0) return null;
  const prices = rows.filter(({ struck, amount }) => !struck && amount === offer2.price);
  const row = prices.find((price) => likeness(phrase(price.label), phrase(offer2.title)) > 0) ?? prices[0];
  if (!row) return null;
  const label = offer2.title.slice(0, MOST_LETTERS2).toWellFormed();
  return { row: { ...row, label }, amount: offer2.price, role: "item", sign: 1, alternatives: [] };
};
var learnOffer = (known, observation2) => {
  const entry = offerEntry(observation2);
  if (!entry) return known;
  const others = known.offers.filter(({ row }) => row.label !== entry.row.label);
  return { ...known, offers: [entry, ...others].slice(0, MOST_OFFERS) };
};
var learnBill = (charged) => ({ ...NOTHING_KNOWN, bag: charged.map(carried) });
var learnActions = (known, observation2) => ({
  ...known,
  added: known.added + countAdded(askedIn([observation2]))
});
var hasGrown = ({ offers, added }) => added > offers.length;
var listsKnown = ({ bag, offers }) => {
  const withOffers = [...offers.map((offer2) => [...bag, offer2]), ...offers.length > 1 ? [[...bag, ...offers]] : []];
  return bag.length > 0 ? [bag, ...withOffers] : withOffers;
};

// packages/core/src/money/price.ts
var AMOUNT_LIMIT = 1e12;
var GAP = String.raw`[\s\u200b-\u200f\u202a-\u202e\u2060-\u2069]*`;
var DASH = String.raw`[-\u2212\u2013]`;
var NUMBER = String.raw`(?<whole>\d{1,3}(?:,\d{2,3})*,\d{3}|\d+)(?:\.(?<part>\d+))?(?!\d|[.,]\d)`;
var SCALE = String.raw`(?:${GAP}(?<scale>lakhs?|lacs?|crores?|cr|thousand|hazaa?r|लाख|करो(?:ड\u093c?|\u095c)|ह(?:ज\u093c?|\u095b)ार)(?![\p{L}\p{M}])|(?<short>[lk])(?![\p{L}\p{M}\p{N}]))?`;
var NAMES = "rs|inr|rupees?|rupaye|rupaiya|\u0930\u0941\u092A\u092F\u0947|\u0930\u0941\u092A\u090F|\u0930\u0941|\u0930\u0942";
var BEFORE = String.raw`(?:[\u20b9\u20a8]|(?<![\p{L}\p{M}\p{N}])(?:${NAMES}|re(?=\.?\s*1(?![\d,])))(?![\p{L}\p{M}]))[.:]{0,2}`;
var AFTER = String.raw`(?:/[-=](?!\d)|(?:[\u20b9\u20a8]|(?:${NAMES})(?![\p{L}\p{M}]))(?!\.?${GAP}\d))`;
var MARK_FIRST = new RegExp(
  `${BEFORE}(?:${GAP}(?<dash>${DASH}))?${GAP}${NUMBER}${SCALE}(?!${GAP}%)(?:${GAP}/[-=](?!\\d))?`,
  "giu"
);
var MARK_LAST = new RegExp(`(?<!\\d|\\d[.,])${NUMBER}${SCALE}${GAP}${AFTER}`, "giu");
var ONLY_SCALED = new RegExp(`^${GAP}${NUMBER}${SCALE}${GAP}$`, "iu");
var placesOf = (word2) => {
  if (/^(?:l$|la|लाख)/i.test(word2)) return 5;
  return /^(?:cr|करो)/i.test(word2) ? 7 : 3;
};
var INDIC_ZERO = 102;
var toAscii = (text2) => text2.replace(
  /[\u0966-\u0d6f]/g,
  (char) => new RegExp("\\p{Nd}", "u").test(char) ? String((char.charCodeAt(0) & 127) - INDIC_ZERO) : char
);
var scaleOf = ({ whole: whole2 = "", scale, short }) => {
  if (scale || !short) return scale;
  return whole2.length <= (/l/i.test(short) ? 2 : 3) ? short : void 0;
};
var toPaise = (groups) => {
  const { whole: whole2 = "", part = "" } = groups;
  const word2 = scaleOf(groups);
  const places = 2 + (word2 ? placesOf(word2) : 0);
  if (/[1-9]/.test(part.slice(places))) return null;
  const digits = `${whole2.replaceAll(",", "")}${part.slice(0, places).padEnd(places, "0")}`.replace(/^0+(?=\d)/, "");
  if (digits.length > String(AMOUNT_LIMIT).length) return null;
  const amount = Number(digits);
  return amount <= AMOUNT_LIMIT ? amount : null;
};
var LOOK_BACK = 12;
var DASH_BEFORE = new RegExp(`${DASH}(?<gap>${GAP})$`, "u");
var isTakenAway = (text2, start) => {
  const before = text2.slice(Math.max(0, start - LOOK_BACK), start);
  const dash = DASH_BEFORE.exec(before);
  if (!dash) return false;
  const lead = before.slice(0, dash.index).trimEnd();
  if (/[\d/]$/.test(lead)) return false;
  return lead === "" || /[:(]$/.test(lead) || dash.groups?.gap === "";
};
var read2 = (text2, pattern) => [...text2.matchAll(pattern)].flatMap((match) => {
  const groups = match.groups ?? {};
  const amount = toPaise(groups);
  if (amount === null) return [];
  const minus = groups.dash !== void 0 || isTakenAway(text2, match.index);
  return [{ amount, minus, start: match.index, end: match.index + match[0].length }];
});
var findPrices = (text2) => {
  const plain3 = toAscii(text2);
  const all = [...read2(plain3, MARK_FIRST), ...read2(plain3, MARK_LAST)].sort((left2, right) => left2.start - right.start);
  let free2 = 0;
  return all.filter(({ start, end }) => {
    const isApart = start >= free2;
    if (isApart) free2 = end;
    return isApart;
  });
};
var readScaled = (text2) => {
  const groups = ONLY_SCALED.exec(toAscii(text2))?.groups;
  return groups?.scale ? toPaise(groups) : null;
};
var parsePrice = (text2) => findPrices(text2)[0]?.amount ?? readScaled(text2);

// packages/core/src/ledger/goods.ts
var MOST_DISCOUNTS = 5;
var MOST_PIECES = 20;
var isGoods = ({ role, sign }) => role === "item" && sign === 1;
var isStandIn = ({ role }) => role === "subtotal" || role === "list-price";
var sumOf = (entries) => entries.reduce((sum, { sign, amount }) => sum + sign * amount, 0);
var netGoods = (entries) => sumOf(entries.filter((entry) => entry.role === "item" || entry.role === "discount" || isStandIn(entry)));
var extend = (entry) => {
  const pieces = entry.row.quantity ?? 1;
  const isReadable = pieces > 1 && pieces <= AMOUNT_LIMIT && entry.amount * pieces <= AMOUNT_LIMIT;
  return isGoods(entry) && isReadable ? { ...entry, amount: entry.amount * pieces } : entry;
};
var byThePiece = (entries) => {
  const extended = entries.map(extend);
  return extended.some((entry, index) => entry !== entries[index]) ? extended : null;
};
var asNote = (entry) => ({ ...entry, sign: 0, alternatives: [] });
var standFor = (entries, chosen) => entries.map((entry) => {
  if (entry === chosen) return { ...entry, sign: 1 };
  return isGoods(entry) ? asNote(entry) : entry;
});
var isDiscount = ({ role, sign }) => role === "discount" && sign === -1;
var picksOf = (entries) => {
  const picks = [[]];
  for (const entry of entries.slice(0, MOST_DISCOUNTS)) for (const pick2 of [...picks]) picks.push([...pick2, entry]);
  return picks.sort((left2, right) => left2.length - right.length);
};
var nameGoods = (entries, stands, lists) => picksOf(entries.filter(isDiscount)).flatMap(
  (pick2) => stands.flatMap(
    ({ amount }) => lists.filter((goods) => sumOf(goods) === amount + sumOf(pick2)).map((goods) => [...goods, ...entries.map((entry) => pick2.includes(entry) ? asNote(entry) : entry)])
  )
);
var discountedAlready = (entries, stands) => {
  const goods = sumOf(entries.filter(isGoods));
  return picksOf(entries.filter(isDiscount)).filter((pick2) => pick2.length > 0 && stands.some(({ amount }) => amount + sumOf(pick2) === goods)).map((pick2) => entries.map((entry) => pick2.includes(entry) ? asNote(entry) : entry));
};
var isWithinListed = (entries, listed2) => isWithin2(netGoods(entries), listed2);
var isWithin2 = (net, listed2) => listed2.length === 0 || listed2.some((sum) => net <= sum || sum > 0 && net % sum === 0 && net / sum <= MOST_PIECES);
var sumAndAdded = (entries, stand, earlier) => {
  const net = stand.amount + sumOf(entries.filter(isDiscount));
  return earlier.length > 0 && isWithin2(net, earlier) ? entries.map((entry) => entry === stand ? { ...entry, sign: 1 } : entry) : [];
};

// packages/core/src/ledger/roles.ts
var ROUND_OFF_LIMIT = 100;
var splitInclusion = (label) => {
  const match = WORDS.included.exec(label) ?? WORDS.notIncluded.exec(label);
  return match ? label.slice(0, match.index).trim() : label;
};
var taxRole = (label) => WORDS.included.test(label) && !WORDS.notIncluded.test(label) ? "tax-included" : "tax-added";
var isDiscount2 = (label) => !WORDS.fromTo.test(label) && (WORDS.discountFirst.test(label) || WORDS.discount.test(label) && !WORDS.feeLast.test(label));
var isSubtotal = (label) => WORDS.sellingPrice.test(label) || WORDS.subtotal.test(label) && !isDiscount2(label);
var isPayable = (label) => WORDS.payable.test(label) && isBillWording(label);
var isTotal = (label) => WORDS.total.test(label) && isBillWording(label);
var TESTS = [
  [(label) => WORDS.roundOff.test(label), "round-off"],
  [isSubtotal, "subtotal"],
  [(label) => WORDS.saving.test(label) && !WORDS.discount.test(label), "saving"],
  [(label) => WORDS.tip.test(label), "tip"],
  [(label) => WORDS.cover.test(label), "item"],
  [(label) => WORDS.cod.test(label) && !WORDS.sum.test(label), "fee"],
  [isPayable, "total"],
  [(label) => WORDS.taxFirst.test(label), "tax-added"],
  [isDiscount2, "discount"],
  [(label) => WORDS.delivery.test(label), "delivery"],
  [(label) => WORDS.tax.test(label), "tax-added"],
  [isTotal, "total"],
  [(label) => WORDS.fee.test(label), "fee"],
  [(label) => WORDS.listPrice.test(label), "list-price"],
  [(label) => WORDS.quantity.test(label), "quantity"],
  [(label) => WORDS.instalment.test(label), "unread"]
];
var roleOfWords = (label) => TESTS.find(([test]) => test(label))?.[1] ?? null;
var roleOfLabel = (text2) => {
  const label = plain(text2);
  const head = splitInclusion(label);
  const role = roleOfWords(head);
  if (role === "tax-added") return taxRole(label);
  if (head === label || role !== null) return role;
  return WORDS.tax.test(label) ? taxRole(label) : null;
};
var isTitlePlace = ({ region }) => region === "cart-line" || region === "product";
var wordRole = (row) => {
  if (plain(row.label) === "") return isTitlePlace(row) ? "item" : "unread";
  const role = roleOfLabel(row.label);
  return role === null || isTitlePlace(row) && !isBillWording(row.label) ? "item" : role;
};
var roundingRole = ({ amount, minus }) => {
  if (Math.abs(amount) <= ROUND_OFF_LIMIT) return "round-off";
  return minus ? "discount" : "fee";
};
var roleOf = (row) => {
  const role = wordRole(row);
  if (role === "saving") return "discount";
  return role === "round-off" ? roundingRole(row) : role;
};
var NEVER_SUMMED = /* @__PURE__ */ new Set([
  "total",
  "subtotal",
  "list-price",
  "quantity",
  "tax-included",
  "unread"
]);
var startOf = (row) => {
  const words2 = wordRole(row);
  const role = roleOf(row);
  if (row.struck) return { role: "list-price", sign: 0 };
  if (Math.abs(row.amount) > AMOUNT_LIMIT) return { role: "unread", sign: 0 };
  if (role === "total") return { role: "subtotal", sign: 0 };
  if (words2 === "saving" || NEVER_SUMMED.has(role) || row.region === "option") return { role, sign: 0 };
  if (role === "round-off") return { role, sign: row.minus ? -1 : 1 };
  return row.minus || role === "discount" ? { role: "discount", sign: -1 } : { role, sign: 1 };
};
var alternative = (role, sign, weight) => ({ role, sign, weight });
var itemChanges = (row) => isTitlePlace(row) ? [alternative("item", 0, 4)] : [alternative("discount", -1, 3), alternative("item", 0, 4)];
var largeRounding = (row) => wordRole(row) === "round-off" ? [alternative("discount", -1, 1)] : [];
var CHANGES2 = {
  item: itemChanges,
  quantity: () => [alternative("item", 1, 4)],
  discount: () => [alternative("discount", 0, 2)],
  "tax-included": () => [alternative("tax-added", 1, 1)],
  "tax-added": () => [alternative("tax-included", 0, 1)],
  delivery: () => [alternative("delivery", 0, 3)],
  fee: (row) => [...largeRounding(row), alternative("fee", 0, 3)],
  tip: () => [alternative("tip", 0, 2)],
  "round-off": ({ minus }) => [alternative("round-off", minus ? 1 : -1, 1), alternative("round-off", 0, 2)],
  // These stand for the goods as a whole, which is a choice of layout and not of one row.
  subtotal: () => [],
  total: () => [],
  "list-price": () => [],
  unread: () => [alternative("unread", 1, 4), alternative("discount", -1, 4)]
};
var alternativesOf = (row, { role, sign }) => {
  if (row.struck || row.free || row.amount === 0 || Math.abs(row.amount) > AMOUNT_LIMIT) return [];
  if (sign !== 0 || NEVER_SUMMED.has(role)) return CHANGES2[role](row);
  return [role === "discount" ? alternative(role, -1, 1) : alternative(role, 1, 2)];
};
var toEntry = (row) => {
  const start = startOf(row);
  const amount = row.free ? 0 : row.amount;
  return { row, amount, ...start, alternatives: alternativesOf(row, start) };
};

// packages/core/src/ledger/shown.ts
var LIMIT_WORDS = /(?<![^ ])(?:free|above|over|under|below|upto|up to|orders? of|minimum|min|muft|मुफ्त|से ऊपर|से अधिक)(?![^ ])/u;
var ANY_CHARGE = /(?<![^ ])(?:other|additional|extra|applicable|some|more|अन्य|अतिरिक्त) (?:\S+ )?(?:fees?|charges?|शुल्क|चार्ज)(?![^ ])/u;
var TO_COME = {
  "delivery-later": "delivery",
  "tax-later": "tax-added",
  "fee-notice": "fee"
};
var pricesIn = (text2) => findPrices(text2).map(({ amount }) => amount);
var isCharge = (row, role) => !row.struck && !row.free && row.amount > 0 && role !== "total" && role !== "subtotal";
var offerPrice = (offer2) => ({ said: saying(offer2.title), amounts: [offer2.price] });
var isLeft = ({ kind, checked, group: group2 }, controls) => kind === "checkbox" ? !checked : !checked && controls.some((other) => other.group === group2 && other.checked);
var isChoice = ({ kind }) => kind === "checkbox" || kind === "radio";
var optionRow = (row, controls) => {
  const thing = thingOf(row, roleOf(row), row.amount);
  const own = controls.filter((control2) => isChoice(control2) && speaksOf(saying(control2.text), thing));
  return {
    said: saying(row.label),
    amounts: [row.amount],
    isTaken: own.length === 0 || own.some((control2) => !isLeft(control2, controls))
  };
};
var optionsIn = ({ rows, controls, dialogs }) => [
  ...controls.filter((control2) => isChoice(control2) || control2.kind === "accept").map((control2) => ({
    said: saying(control2.text),
    amounts: control2.amount === void 0 ? [] : [control2.amount],
    isTaken: isChoice(control2) && !isLeft(control2, controls)
  })),
  ...dialogs.filter(({ asks }) => asks === "upsell").map(({ text: text2 }) => ({ said: saying(text2), amounts: pricesIn(text2), isTaken: false })),
  ...rows.filter((row) => row.region === "option" && isCharge(row, roleOf(row))).map((row) => optionRow(row, controls))
];
var toldIn = ({ controls, dialogs }) => [
  ...controls.filter((control2) => !isChoice(control2) && control2.kind !== "accept").flatMap(({ text: text2, amount }) => amount === void 0 ? [] : [{ said: saying(text2), amounts: [amount] }]),
  ...dialogs.filter(({ asks }) => asks !== "upsell").map(({ text: text2 }) => ({ said: saying(text2), amounts: pricesIn(text2) }))
];
var hasPrice = ({ amounts }) => amounts.length > 0;
var shownPrices = (seen) => ({
  rows: seen.rows.flatMap((row) => {
    const role = roleOf(row);
    return isCharge(row, role) && row.region !== "option" ? [thingOf(row, role, row.amount)] : [];
  }),
  offer: seen.offer ? offerPrice(seen.offer) : null,
  told: toldIn(seen).filter(hasPrice),
  options: optionsIn(seen).filter(hasPrice),
  announced: seen.notices.flatMap(({ kind, text: text2, amount }) => {
    const role = TO_COME[kind];
    const amounts = amount === void 0 ? pricesIn(text2) : [amount, ...pricesIn(text2)];
    return role === void 0 ? [] : [{ said: saying(text2), amounts, role }];
  })
});
var rowShows = (thing, row) => {
  if (thing.role === "tax-added") return row.role === "tax-added";
  if (thing.role === "fee" && row.amount === thing.amount && thing.feeWords.size > 0 && speaksOf(row, thing))
    return true;
  const isSame3 = row.key === thing.key || thing.role === "item" && likeness(row, thing) > 0;
  return isSame3 && row.amount * thing.pieces >= thing.amount;
};
var offerShows = (thing, { said, amounts }) => thing.role === "item" && likeness(said, thing) > 0 && amounts.some((price) => price * thing.pieces >= thing.amount);
var covers = ({ amount }, { said, amounts }) => amounts.includes(amount) || amounts.some((other) => other > amount) && !LIMIT_WORDS.test(said.words);
var isAnnounced = (thing, { said, role }) => {
  if (speaksOf(said, thing)) return true;
  return role === thing.role && (role !== "fee" || ANY_CHARGE.test(said.words));
};
var isSameFee = (thing, { role, amounts }) => role === "fee" && thing.role === "fee" && amounts.includes(thing.amount);
var showsAmount = (thing, { rows, offer: offer2, told, announced }) => rows.some((row) => rowShows(thing, row)) || offer2 !== null && offerShows(thing, offer2) || told.some((price) => speaksOf(price.said, thing) && covers(thing, price)) || announced.some((notice2) => isSameFee(thing, notice2) || isAnnounced(thing, notice2) && covers(thing, notice2));
var lastOption = (thing, earlier) => {
  const prices = [thing.amount, Math.round(thing.amount / thing.pieces)];
  const own = earlier.map(
    ({ options }) => options.filter(({ said, amounts }) => speaksOf(said, thing) && prices.some((one) => amounts.includes(one)))
  ).findLast((options) => options.length > 0);
  if (!own) return void 0;
  return own.some(({ isTaken }) => isTaken) ? "taken" : "left";
};
var shownBefore = (thing, earlier) => {
  const option = lastOption(thing, earlier);
  if (option === "taken" || earlier.some((step3) => showsAmount(thing, step3))) return "amount";
  if (option === "left") return "offer";
  return earlier.some(({ announced }) => announced.some((notice2) => isAnnounced(thing, notice2))) ? "notice" : "no";
};

// packages/core/src/ledger/components.ts
var MOST_ALIKE = 50;
var toLine = (entry) => ({ ...thingOf(entry.row, entry.role, entry.amount), entry });
var sameKey = (line, live) => line.key === live.line.key;
var sameAmount = (line, live) => line.amount === live.line.amount;
var alike = (line, live) => line.role === "item" && live.line.role === "item" && likeness(line, live.line) > 0;
var PASSES = [
  { isMatch: (line, live) => sameKey(line, live) && sameAmount(line, live), most: LIST_LIMIT },
  { isMatch: sameKey, most: LIST_LIMIT },
  { isMatch: (line, live) => sameAmount(line, live) && alike(line, live), most: MOST_ALIKE },
  { isMatch: alike, most: MOST_ALIKE }
];
var pairUp = (lines, live) => {
  const pairs2 = /* @__PURE__ */ new Map();
  let free2 = [...live];
  for (const { isMatch, most } of PASSES) {
    for (const line of lines.filter((candidate) => !pairs2.has(candidate)).slice(0, most)) {
      const match = free2.slice(0, most).find((known) => isMatch(line, known));
      if (!match) continue;
      pairs2.set(line, match);
      free2 = free2.filter((known) => known !== match);
    }
  }
  return pairs2;
};
var isPriceOf = ({ price }, { amount, pieces }) => amount === price || amount === price * pieces;
var productsIn = (goods, offers) => {
  const products = /* @__PURE__ */ new Map();
  const titles = new Map(offers.toReversed().map((offer2) => [offer2.title, offer2]));
  for (const offer2 of titles.values())
    for (const line of linesOfProduct(phrase(offer2.title), goods)) products.set(line, offer2);
  const [only, ...rest] = goods;
  const same2 = only && rest.length === 0 && products.size === 0 && offers.findLast((offer2) => isPriceOf(offer2, only));
  if (only && same2) products.set(only, same2);
  return products;
};
var isAddedUnseen = (line, { offers, at, asked, newGoods }) => {
  if (at === 0) return true;
  return offers.length === 0 && newGoods.indexOf(line) < Math.max(1, countAdded(asked));
};
var isLoneAddition = ({ goods, newGoods, asked }) => goods.length === 1 && newGoods.length === 1 && countAdded(asked) > 0;
var isSumOfOffers = ({ amount }, { offers }) => {
  const prices = offers.map(({ price }) => price).filter((price) => price > 0);
  const isMultiple2 = prices.some((price) => amount % price === 0 && amount / price <= MOST_PIECES);
  return isMultiple2 || sumsOf(prices).has(amount);
};
var wasChosen = (line, scene) => {
  if (isStandIn(line)) return true;
  if (wasAskedFor(line, scene.asked)) return true;
  if (line.role !== "item") return false;
  return scene.products.has(line) || isAddedUnseen(line, scene) || isLoneAddition(scene);
};
var isAdvertised = (line, scene) => {
  if (isStandIn(line)) return isSumOfOffers(line, scene);
  const offer2 = scene.products.get(line);
  return offer2 !== void 0 && isPriceOf(offer2, line);
};
var signedAmount = ({ role, sign, amount }) => role === "round-off" && sign === -1 ? -amount : amount;
var startComponent = (line, key, scene) => {
  const { entry } = line;
  return {
    key,
    label: entry.row.label,
    role: entry.role,
    amount: signedAmount(entry),
    firstRow: entry.row.id,
    firstStep: scene.observation,
    lastStep: scene.observation,
    chosen: wasChosen(line, scene),
    advertised: isAdvertised(line, scene),
    origin: entry.row.origin,
    line,
    at: scene.at
  };
};
var freshKey = (base, used) => {
  let key = base;
  for (let count = 2; used.has(key); count += 1) key = `${base} #${count}`;
  return key;
};
var goOn = (line, { component: component2 }, scene) => {
  if (component2.amount === signedAmount(line.entry))
    return { line, component: { ...component2, lastStep: scene.observation } };
  const next = startComponent(line, component2.key, scene);
  const chosen = next.chosen || line.role === "item" && component2.chosen;
  return { line, component: { ...next, label: component2.label, chosen } };
};
var nameOf = ({ key, firstStep }) => `${firstStep} ${key}`;
var update = (all, live) => {
  const current = new Map(live.map(({ component: component2 }) => [nameOf(component2), component2]));
  const known = all.map((component2) => current.get(nameOf(component2)) ?? component2);
  const names = new Set(all.map(nameOf));
  return [...known, ...[...current].flatMap(([name, component2]) => names.has(name) ? [] : [component2])];
};
var isAccountedFor = (line, live) => isStandIn(line) && sumsOf(live.filter((known) => known.line.role === "item").map((known) => known.line.amount)).has(line.amount);
var sceneAt = (observations2, index, since, lines, pairs2) => {
  const offers = observations2.slice(0, index + 1).flatMap(({ offer: offer2 }) => offer2 ? [offer2] : []);
  const goods = lines.filter(({ role }) => role === "item");
  return {
    observation: observations2[index]?.id ?? "",
    at: index,
    asked: askedIn(observations2.slice(since + 1, index + 1)),
    offers,
    goods,
    newGoods: goods.filter((line) => !pairs2.has(line)),
    products: productsIn(goods, offers)
  };
};
var follow = (observations2) => (progress, step3, index) => {
  const lines = step3.paid.map(toLine).filter((line) => !isAccountedFor(line, progress.live));
  if (lines.length === 0) return progress;
  const pairs2 = pairUp(lines, progress.live);
  const scene = sceneAt(observations2, index, progress.lastListed, lines, pairs2);
  const used = new Set(progress.components.map(({ key }) => key));
  const live = lines.map((line) => {
    const known = pairs2.get(line);
    if (known) return goOn(line, known, scene);
    const key = freshKey(line.key, used);
    used.add(key);
    return { line, component: startComponent(line, key, scene) };
  });
  const paired = new Set(pairs2.values());
  const isListed2 = lines.some(({ entry }) => entry.row.id.startsWith(`${scene.observation}.`));
  return {
    components: update(progress.components, live),
    live: [...live, ...progress.live.filter((known) => !paired.has(known))].slice(0, LIST_LIMIT),
    lastListed: isListed2 ? index : progress.lastListed
  };
};
var withinLimit = (components) => {
  if (components.length <= LIST_LIMIT) return components;
  const isGoods2 = ({ role }) => role === "item";
  return [...components.filter((one) => !isGoods2(one)), ...components.filter(isGoods2)].slice(0, LIST_LIMIT);
};
var finish = ({ line, at, ...component2 }, shown2) => ({
  ...component2,
  shownBefore: component2.advertised ? "amount" : shownBefore(line, shown2.slice(0, at))
});
var componentsOf = (observations2, steps) => {
  const start = { components: [], live: [], lastListed: -1 };
  const { components } = steps.reduce(follow(observations2), start);
  const shown2 = observations2.map(shownPrices);
  return withinLimit(components).map((component2) => finish(component2, shown2));
};

// packages/core/src/ledger/bill.ts
var numberOf = (id) => Number(id.slice(id.lastIndexOf(".") + 2));
var inReadingOrder = (left2, right) => left2.rect.y - right.rect.y || left2.rect.x - right.rect.x || numberOf(left2.id) - numberOf(right.id);
var groupsOf = (rows) => Object.values(Object.groupBy(rows.toSorted(inReadingOrder), ({ group: group2 }) => group2)).filter(
  (rows2) => rows2 !== void 0
);
var canBeTotal = ({ struck, minus, free: free2, amount, region }) => !struck && !minus && !free2 && region !== "option" && Math.abs(amount) <= AMOUNT_LIMIT;
var rankOf = ({ label }) => {
  const words2 = plain(label);
  if (WORDS.bagTotal.test(words2)) return 1;
  return WORDS.payable.test(words2) ? 3 : 2;
};
var compare = (left2, right) => {
  for (const [index, value] of left2.entries()) {
    const other = right[index] ?? 0;
    if (value !== other) return value - other;
  }
  return 0;
};
var best = (items, rank) => items.reduce((kept, item) => kept === null || compare(rank(item), rank(kept)) >= 0 ? item : kept, null);
var unnamedTotal = (rows) => {
  const last = rows.at(-1);
  if (!last || !canBeTotal(last) || last.region === "cart-line" || last.region === "product") return null;
  const others = rows.slice(0, -1).filter(({ struck }) => !struck);
  const isUnknown = ["item", "unread"].includes(roleOf(last));
  const isLoudest = others.length > 0 && others.every(({ emphasis }) => emphasis < last.emphasis);
  const reduced = others.reduce((sum, row) => roleOf(row) === "discount" ? sum + row.amount : sum, 0);
  return isUnknown && isLoudest && others.every(({ amount }) => amount <= last.amount + reduced) ? last : null;
};
var totalOf = (rows) => best(
  rows.filter((row) => canBeTotal(row) && roleOf(row) === "total"),
  (row) => [rankOf(row), row.emphasis]
) ?? unnamedTotal(rows);
var gap = (left2, right) => Math.abs(left2.x + left2.w / 2 - right.x - right.w / 2) + Math.abs(left2.y + left2.h / 2 - right.y - right.h / 2);
var nearness = (total2, controls) => {
  const pay = controls.filter(({ kind }) => kind === "pay");
  const buttons = pay.length > 0 ? pay : controls.filter(({ kind }) => kind === "next");
  return buttons.length === 0 ? 0 : -Math.min(...buttons.map(({ rect: rect2 }) => gap(rect2, total2.rect)));
};
var isInBag = ({ region }) => region === "summary" || region === "cart-line";
var hidesUnreadSummary = ({ rows, total: total2 }) => !total2 && rows.filter(({ region, struck }) => region === "summary" && !struck).length > 1;
var chooseBill = ({ rows, controls }) => {
  const groups = groupsOf(rows).map((rows2) => ({ rows: rows2, total: totalOf(rows2) }));
  const isUnread = groups.some(hidesUnreadSummary);
  const bills = groups.flatMap(
    ({ rows: rows2, total: total2 }) => total2 && (isInBag(total2) || !isUnread) ? [{ total: total2, rows: rows2.filter((row) => row !== total2) }] : []
  );
  const chosen = best(bills, ({ total: total2, rows: rows2 }) => [
    Number(rows2.some(({ struck }) => !struck)),
    Number(isInBag(total2)),
    nearness(total2, controls),
    rows2.length,
    total2.rect.y,
    numberOf(total2.id)
  ]);
  if (!chosen) return null;
  const lines = groups.filter(({ total: total2 }) => !total2).map(({ rows: rows2 }) => rows2.filter(({ region, struck }) => region === "cart-line" && !struck)).filter((rows2) => rows2.length > 0);
  return { ...chosen, lines };
};
var looseRows = ({ rows }) => {
  const longest2 = (region) => groupsOf(rows.filter((row) => row.region === region && !row.struck)).reduce(
    (kept, group2) => group2.length > kept.length ? group2 : kept,
    []
  );
  return [...longest2("cart-line"), ...longest2("summary")];
};

// packages/core/src/ledger/plans.ts
var MOST_LAYOUTS = 3;
var MOST_LISTS = 4;
var linesOf = ({ lines }) => lines.map((rows) => rows.map(toEntry).filter(isGoods)).filter((goods) => goods.length > 0).flatMap((goods) => {
  const pieces = byThePiece(goods);
  return pieces ? [goods, pieces] : [goods];
});
var keyOfEntry = ({ row, role }) => keyOf(row.label, role);
var unmentioned = (list3, entries) => {
  const here = new Set(entries.map(keyOfEntry));
  return list3.filter((entry) => !here.has(keyOfEntry(entry)));
};
var roundedDown = ({ entries, ...plan }) => {
  const index = entries.findIndex(({ role, row }) => role === "round-off" && !row.minus);
  const entry = entries[index];
  const down = entry?.alternatives.find(({ sign }) => sign === -1);
  return entry && down ? { ...plan, entries: entries.with(index, { ...entry, ...down, alternatives: [] }) } : null;
};
var roundings = (plan, total2) => {
  const down = plan.cost === 0 ? roundedDown(plan) : null;
  if (!down) return [plan];
  const isWhole2 = ({ entries }) => (total2 - sumOf(entries)) % 100 === 0;
  return isWhole2(down) && !isWhole2(plan) ? [down, plan] : [plan, down];
};
var free = (entries, listed2 = []) => ({ cost: 0, entries, listed: listed2 });
var changed = (entries, listed2 = []) => ({ cost: 1, entries, listed: listed2 });
var listedPlans = (entries, stands, known) => {
  const pieces = byThePiece(entries);
  const settled = [entries, ...pieces ? [pieces] : []].flatMap((option) => discountedAlready(option, stands));
  const { bag } = known;
  const isNew2 = unmentioned(entries.filter(isGoods), bag).length > 0;
  const earlier = isNew2 ? listsKnown(known).map(netGoods) : [];
  const sums = [entries, pieces ?? entries].map((option) => sumOf(option.filter(isGoods)));
  const agrees = (sum) => stands.some(({ amount }) => amount === sum);
  const charges = unmentioned(bag, entries).filter((entry) => entry.role !== "item" && !isStandIn(entry));
  const others = [
    ...charges.length > 0 ? [changed([...entries, ...charges])] : [],
    ...stands.filter(({ amount }) => !sums.includes(amount)).slice(0, MOST_LAYOUTS).map((stand) => changed(standFor(entries, stand), sums)),
    ...stands.slice(0, MOST_LAYOUTS).map((stand) => sumAndAdded(entries, stand, earlier)).filter((option) => option.length > 0).map((option) => changed(option))
  ];
  const first = settled.slice(0, 1).map((option) => free(option));
  if (!pieces || agrees(sums[0])) return [...first, free(entries), ...others];
  return agrees(sums[1]) ? [...first, free(pieces), ...others] : [...first, free(entries), changed(pieces), ...others];
};
var borrowedPlans = (entries, bill, known) => {
  const lists = [...linesOf(bill), ...listsKnown(known).map((list3) => unmentioned(list3, entries))].filter(
    (list3) => list3.length > 0
  );
  if (lists.length === 0) return [free(entries)];
  return lists.slice(0, MOST_LISTS).map((list3) => free([...list3, ...entries]));
};
var disagreeing = (list3, entries, total2) => {
  const named = entries.filter((entry) => !isStandIn(entry));
  const goods = unmentioned(list3, named);
  const left2 = (option) => Math.abs(total2 - sumOf(option));
  const noted = entries.map((entry) => isDiscount(entry) ? asNote(entry) : entry);
  return [entries, noted].map((option) => [...goods, ...option]).sort((one, two2) => left2(one) - left2(two2)).slice(0, 1).map((option) => free(option));
};
var summedPlans = (entries, stands, bill, known) => {
  const [first, ...rest] = stands;
  if (!first) return borrowedPlans(entries, bill, known);
  const lines = linesOf(bill);
  const earlier = listsKnown(known);
  const named = nameGoods(entries, stands, [...lines, ...earlier.map((list3) => list3.filter(isGoods))]);
  const compared = lines.length > 0 || hasGrown(known) ? lines : earlier;
  const listed2 = compared.map(netGoods);
  return [
    ...named.slice(0, MOST_LAYOUTS - 1).map((option) => free(option)),
    ...compared.slice(0, 1).flatMap((goods) => disagreeing(goods, entries, bill.total.amount)),
    free(standFor(entries, first), listed2),
    ...rest.slice(0, MOST_LAYOUTS).map((stand) => changed(standFor(entries, stand), listed2))
  ];
};
var plansFor = (bill, known) => {
  const read3 = bill.rows.map(toEntry);
  const isListed2 = read3.some(isGoods);
  const entries = isListed2 ? read3.map((entry) => entry.role === "quantity" ? asNote(entry) : entry) : read3;
  const stands = entries.filter((entry) => isStandIn(entry) && !entry.row.struck && entry.amount > 0);
  const plans = isListed2 ? listedPlans(entries, stands, known) : summedPlans(entries, stands, bill, known);
  const small = plans.filter((plan) => plan.entries.length < LIST_LIMIT);
  return (small.length > 0 ? small : [free(entries)]).flatMap((plan) => roundings(plan, bill.total.amount));
};

// packages/core/src/ledger/reconcile.ts
var MOST_CANDIDATES = 14;
var MOST_CHANGES = 3;
var apply = (entries, swaps) => entries.map((entry) => {
  const to = swaps.find(([changed2]) => changed2 === entry)?.[1];
  return to ? { ...entry, role: to.role, sign: to.sign } : entry;
});
var candidatesOf = (entries) => {
  const open = entries.filter(({ alternatives }) => alternatives.length > 0);
  return [...open.filter((entry) => !isGoods(entry)), ...open.filter(isGoods)].slice(0, MOST_CANDIDATES);
};
var lookAt = (plan, swaps) => {
  const entries = apply(plan.entries, swaps);
  if (!isWithinListed(entries, plan.listed)) return [];
  const weight = swaps.reduce((sum, [, to]) => sum + to.weight, 0);
  return [{ entries, changes: swaps.length + plan.cost, weight }];
};
var search = (plan, total2, changes) => {
  const candidates = candidatesOf(plan.entries);
  const found = [];
  let looks = 0;
  const walk = (from, left2, sum, swaps) => {
    looks += 1;
    if (left2 === 0) {
      if (sum === total2) found.push(...lookAt(plan, swaps));
      return;
    }
    for (const [index, entry] of candidates.entries()) {
      if (index < from) continue;
      for (const to of entry.alternatives)
        walk(index + 1, left2 - 1, sum + (to.sign - entry.sign) * entry.amount, [...swaps, [entry, to]]);
    }
  };
  walk(0, changes, sumOf(plan.entries), []);
  return { found, looks };
};
var isPaid = ({ sign, amount }) => sign !== 0 && amount !== 0;
var isReduction = ({ role }) => role === "discount";
var isForGoods = (entry) => entry.role === "item" || isStandIn(entry) || isReduction(entry);
var describe = (entries) => entries.map(({ row, role, sign, amount }) => `${sign * amount} ${keyOf(row.label, role)}`).sort().join("\n");
var unshared = (entries, other) => entries.length === other.length ? entries.filter((entry, index) => entry !== other[index]) : entries;
var isSameBill = (left2, right) => {
  const isSummedUp = [left2, right].some(({ entries }) => entries.some((entry) => isStandIn(entry) && isPaid(entry)));
  const paidFor2 = ({ entries }, other) => describe(unshared(entries, other.entries).filter((one) => isPaid(one) && !(isSummedUp && isForGoods(one))));
  return paidFor2(left2, right) === paidFor2(right, left2);
};
var settle = (found) => {
  const [first, ...rest] = found.toSorted((left2, right) => left2.weight - right.weight);
  if (!first) return [];
  const second = rest.find((fit) => !isSameBill(first, fit));
  return [first, ...second ? [second] : []].map(({ entries, changes }) => ({ entries, changes }));
};
var reconcile = (plans, total2) => {
  let looks = 0;
  for (let changes = 0; changes <= MOST_CHANGES; changes += 1) {
    const results = plans.filter(({ cost }) => cost <= changes).map((plan) => search(plan, total2, changes - plan.cost));
    looks += results.reduce((sum, result) => sum + result.looks, 0);
    const fits = settle(results.flatMap(({ found }) => found));
    if (fits.length > 0) return { fits: changes === 0 ? fits.slice(0, 1) : fits, isMet: true, looks };
  }
  return { fits: plans.slice(0, 1).map(({ entries }) => ({ entries, changes: 0 })), isMet: false, looks };
};

// packages/core/src/ledger/step.ts
var isPaid2 = ({ sign, amount }) => sign !== 0 && amount !== 0;
var toReading = ({ total: total2 }, { entries, changes }) => ({
  rows: [
    ...entries.map(({ row, amount, role, sign }) => ({ row: row.id, label: row.label, amount, role, sign })),
    { row: total2.id, label: total2.label, amount: total2.amount, role: "total", sign: 0 }
  ],
  total: total2.amount,
  remainder: total2.amount - sumOf(entries),
  changes
});
var nameLines = (entries, { lines }) => {
  const longest2 = lines.reduce((kept, list3) => list3.length > kept.length ? list3 : kept, []);
  const goods = longest2.map(toEntry).filter(isPaid2);
  const isSummedUp = entries.some((entry) => isStandIn(entry) && isPaid2(entry));
  return isSummedUp && goods.length > 0 ? [...goods, ...entries.filter((entry) => !isStandIn(entry))] : entries;
};
var bagOf = ({ stage }, bill) => stage !== "product" || [bill?.rows ?? [], ...bill?.lines ?? []].flat().some(({ region }) => region === "cart-line");
var chargedIn = (observation2, isBag2, fits) => {
  if (!isBag2) return [];
  return (fits ? fits[0]?.entries ?? [] : looseRows(observation2).map(toEntry)).filter(isPaid2);
};
var settleStep = (observation2, known) => {
  const at = { observation: observation2.id, stage: observation2.stage };
  const bill = chooseBill(observation2);
  const isBag2 = bagOf(observation2, bill);
  if (!bill) {
    const charged2 = chargedIn(observation2, isBag2, null);
    return { step: { ...at, state: "no-total", readings: [] }, charged: charged2, paid: charged2, isBag: isBag2 };
  }
  const { fits, isMet } = reconcile(plansFor(bill, isBag2 ? known : NOTHING_KNOWN), bill.total.amount);
  const readings = fits.map((fit) => toReading(bill, fit));
  const met = readings.length > 1 ? "two-readings" : "balanced";
  const charged = chargedIn(observation2, isBag2, fits);
  return {
    step: { ...at, state: isMet ? met : "remainder", readings },
    charged,
    paid: nameLines(charged, bill),
    isBag: isBag2
  };
};

// packages/core/src/ledger/index.ts
var settleAll = (observations2) => {
  const settled = [];
  let known = NOTHING_KNOWN;
  for (const observation2 of observations2) {
    const before = learnActions(known, observation2);
    const step3 = settleStep(observation2, before);
    settled.push(step3);
    known = learnOffer(step3.charged.length > 0 ? learnBill(step3.charged) : before, observation2);
  }
  return settled;
};
var firstPrice = (observations2, components) => {
  const offers = observations2.flatMap(({ offer: offer2 }) => offer2 ? [offer2] : []);
  const goods = components.filter(({ role }) => role === "item").map(({ label }) => phrase(label));
  return (offers.find(({ title }) => linesOfProduct(phrase(title), goods).length > 0) ?? offers[0])?.price ?? null;
};
var readLedger = ({ observations: observations2 }) => {
  const settled = settleAll(observations2);
  const components = componentsOf(observations2, settled);
  const totals = settled.flatMap(({ step: step3, isBag: isBag2 }) => isBag2 ? step3.readings[0]?.total ?? [] : []);
  return {
    steps: settled.map(({ step: step3 }) => step3),
    components,
    first: firstPrice(observations2, components),
    last: totals.at(-1) ?? null
  };
};

// packages/core/src/detectors/thresholds.ts
var THRESHOLDS = {
  /** Two loads of one page rarely differ by more than this in network delay. One display step is added to it. */
  timerDelayMs: 5e3,
  /** A sale has to have ended on this many different days to say that it does not end. */
  endedDays: 2,
  /** Rounding to a whole rupee never needs more than this. Beyond it, a "round-off" is a charge. */
  roundOffPaise: 100,
  /** Percent by which the refusal is smaller in area. Below `areaAsk` nothing is said. */
  areaFound: 60,
  areaAsk: 40,
  /** A shorter word makes a narrower button. These show that the button itself was made smaller. */
  heightGap: 25,
  fontGap: 20,
  /** WCAG 2.2 asks for 4.5 to 1 in ordinary text and never less than 3 to 1 in large text. */
  contrastReadable: 4.5,
  contrastPoor: 3,
  /** Showings of one request that was closed in between. */
  naggingFound: 3,
  naggingAsk: 2,
  /** Extra screens or required fields to cancel. One "are you sure" or one "why" is ordinary. */
  extraToCancel: 2,
  /** Share of words two titles must have in common to be close, though not the same. */
  closeTitle: 0.75,
  /** Share of the window, 0 to 100, that unreadable frames may cover before a step counts as unread. */
  frameShare: 10,
  /** Lines of a bag that are followed. A bag with more than this counts as unread. */
  bagLines: 100,
  /** Most findings kept for one pattern, those that were Found first. The contract holds 400 in all. */
  findingsPerPattern: 30
};

// packages/core/src/detectors/define.ts
var WHOLE_PURCHASE = [
  "recording-finished",
  "recording-whole",
  "product-seen",
  "cart-seen",
  "payment-seen",
  "frames-readable"
];
var foundFirst = (drafts) => [
  ...drafts.filter(({ strength }) => strength === "found"),
  ...drafts.filter(({ strength }) => strength !== "found")
];
var defineDetector = ({ look: look3, ...rest }) => ({
  ...rest,
  run: (evidence) => foundFirst(look3(evidence)).slice(0, THRESHOLDS.findingsPerPattern).map((draft, index) => ({
    id: `${rest.pattern}-${index + 1}`,
    pattern: rest.pattern,
    ...draft,
    // A longer list would make the whole pack unreadable. The first records are the ones to look at.
    records: draft.records.slice(0, RECORD_LIMIT)
  }))
});
var WORD_LIMIT = 300;
var HALF_CHARACTER = /[\uD800-\uDBFF]$/;
var quote = (text2) => text2.length <= WORD_LIMIT ? text2 : text2.slice(0, WORD_LIMIT).replace(HALF_CHARACTER, "");
var folded = (text2) => text2.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
var firstOfEach = (items, keyOf2) => {
  const seen = /* @__PURE__ */ new Set();
  return items.filter((item) => {
    const key = folded(keyOf2(item));
    return !seen.has(key) && seen.add(key);
  });
};

// packages/core/src/detectors/reading/names.ts
var NOISE = new Set(
  "a an the of for with and by in to from your my this order item size colour color shade variant style x \u0938\u093E\u0907\u091C\u093C \u0938\u093E\u0907\u091C \u0930\u0902\u0917".split(
    " "
  )
);
var SPELLINGS2 = {
  small: "s",
  medium: "m",
  large: "l",
  womens: "women",
  woman: "women",
  mens: "men",
  man: "men"
};
var CUT_TITLE = 8;
var LETTER_SIZE = /^(?:x{0,4}s|m|x{0,4}l|\dxl)$/;
var NUMBER2 = /^\d{1,4}$/;
var QUANTITY = /\(\s*\d+\s*\)|\b(?:x|qty:?|quantity:?)\s*\d+\b|\b\d+\s*x(?=\s|$)/g;
var POSSESSIVE = /['\u2019]s\b/g;
var WORD = /[\p{L}\p{M}\p{N}]+/gu;
var isCore = (word2) => !NOISE.has(word2) && !LETTER_SIZE.test(word2) && !NUMBER2.test(word2);
var nameOf2 = (text2) => {
  const cleaned = text2.normalize("NFKC").toLowerCase().replace(POSSESSIVE, "").replace(QUANTITY, " ");
  const words2 = (cleaned.match(WORD) ?? []).map(
    (word2) => Object.hasOwn(SPELLINGS2, word2) ? SPELLINGS2[word2] ?? word2 : word2
  );
  const kept = new Set(words2.filter(isCore));
  const core = [...kept];
  return { words: words2, core, kept, joined: core.join("") };
};
var isWithin3 = (small, large) => small.every((word2) => large.includes(word2));
var countShared = (words2, { kept }) => words2.reduce((count, word2) => count + (kept.has(word2) ? 1 : 0), 0);
var compareNames = (left2, right) => {
  const [small, large] = left2.core.length <= right.core.length ? [left2, right] : [right, left2];
  const shared = countShared(small.core, large);
  if (shared === small.core.length) return "same";
  const [one, other] = [small.joined, large.joined];
  if (Math.min(one.length, other.length) >= CUT_TITLE && (one.includes(other) || other.includes(one))) return "same";
  return shared / small.core.length >= THRESHOLDS.closeTitle ? "close" : "different";
};
var sameThing = (left2, right) => compareNames(left2, right) === "same";
var mentions = (text2, { core }) => core.length > 0 && isWithin3(core, text2.words);
var LESS = new Set(
  "cover case sleeve lid strap refill sample tester trial spare replacement replica copy used refurbished empty only without khol namoona bina sirf kewal keval khali \u0915\u0935\u0930 \u0916\u094B\u0932 \u0928\u092E\u0942\u0928\u093E \u0938\u0948\u0902\u092A\u0932 \u092C\u093F\u0928\u093E \u0938\u093F\u0930\u094D\u092B \u0938\u093F\u0930\u094D\u092B\u093C \u0915\u0947\u0935\u0932 \u0916\u093E\u0932\u0940".split(" ")
);
var COMES_WITH = /^(?:with|and|plus|free|includes?|including|saath|aur|muft|और|साथ|मुफ्त|मुफ़्त)$/;
var isLessOf = (line, whole2) => {
  const known = /* @__PURE__ */ new Set([...whole2.name.words, ...nameOf2(whole2.variant ?? "").words]);
  return line.words.some(
    (word2, at) => LESS.has(word2) && !known.has(word2) && !line.words.slice(Math.max(0, at - 2), at).some((one) => COMES_WITH.test(one))
  );
};
var BETWEEN = /\s*(?:[|·]|(?<!\d)[,/]|[,/](?!\d))\s*|\s+-\s+/;
var TOKEN = new RegExp("\\d?x{1,4}[sl](?!\\p{L})|\\d+(?:\\.\\d+)?|[\\p{L}\\p{M}]+", "gu");
var RANGE = /(\d)\s*(?:to|se|से|[-\u2013])\s*(?=\d)/g;
var IS_NUMBER = /^\d+(?:\.\d+)?$/;
var tokensOf2 = (text2) => (text2.normalize("NFKC").toLowerCase().replace(QUANTITY, " ").replace(RANGE, "$1 ").match(TOKEN) ?? []).map((word2) => Object.hasOwn(SPELLINGS2, word2) ? SPELLINGS2[word2] ?? word2 : word2).filter((word2) => !NOISE.has(word2));
var toPart = (tokens) => ({
  frame: tokens.map((word2) => IS_NUMBER.test(word2) ? "#" : word2).join(" "),
  numbers: tokens.filter((word2) => IS_NUMBER.test(word2)).join(" "),
  // The "m" of "6.3 m" is a length and not a size.
  letters: tokens.find((word2, at) => LETTER_SIZE.test(word2) && !IS_NUMBER.test(tokens[at - 1] ?? ""))
});
var partsOf = (variant = "") => variant.split(BETWEEN).filter((part) => part.trim() !== "");
var isOtherSize = (one, other) => {
  if (one.letters !== void 0 && other.letters !== void 0) return one.letters !== other.letters;
  return one.numbers !== "" && one.frame === other.frame && one.numbers !== other.numbers;
};
var isNearly = (one, other) => one.length > 3 && one.length === other.length && [...one].filter((letter, at) => letter !== other[at]).length < 2;
var unmatched = (one, other) => {
  const title = tokensOf2(other.title);
  const said = /* @__PURE__ */ new Set([...title, ...tokensOf2(other.variant ?? "")]);
  const isNew2 = (token) => !said.has(token);
  return {
    parts: partsOf(one.variant).map(tokensOf2).filter((tokens) => tokens.some(isNew2)).map(toPart),
    inTitle: one.title.split(/[()[\]]/).flatMap(partsOf).map((text2) => tokensOf2(text2).filter((token) => !title.includes(token))).filter((tokens) => tokens.some(isNew2)).map(toPart)
  };
};
var isWord = ({ letters, numbers }) => letters === void 0 && numbers === "";
var variantsDiffer = (one, other) => {
  const [left2, right] = [unmatched(one, other), unmatched(other, one)];
  const all = [...right.parts, ...right.inTitle];
  if ([...left2.parts, ...left2.inTitle].some((part) => all.some((against) => isOtherSize(part, against)))) return true;
  const [mine, yours] = [left2.parts[0], right.parts[0]];
  const isLone = left2.parts.length === 1 && right.parts.length === 1;
  const isAligned = partsOf(one.variant).length === partsOf(other.variant).length;
  return !!mine && !!yours && isLone && isAligned && isWord(mine) && isWord(yours) && !isNearly(mine.frame, yours.frame);
};

// packages/core/src/detectors/reading/places.ts
var LISTS = {
  r: "rows",
  c: "controls",
  t: "timers",
  m: "claims",
  d: "dialogs",
  i: "items",
  f: "fields",
  n: "notices"
};
var placesOf2 = (evidence, purposes = PURPOSES) => purposes.flatMap(
  (purpose) => (evidence[purpose]?.observations ?? []).map((observation2) => ({
    purpose,
    observation: observation2,
    at: refIn(purpose, observation2.id)
  }))
);
var partsOf2 = (observation2, list3) => observation2[list3];
var seenIn = (places, list3) => places.flatMap(
  (place) => partsOf2(place.observation, list3).map((part) => ({ ...place, part, ref: refIn(place.purpose, part.id) }))
);
var REFERENCE = /^(?:(subscribe|cancel):)?(?:(t\d+)|(o\d+)(?:\.[a-z]\d+)?)$/;
var parseRef = (ref2) => {
  const [, prefix, reading, observation2] = REFERENCE.exec(ref2) ?? [];
  const purpose = prefix ?? "purchase";
  return { purpose, reading, observation: observation2, inner: ref2.slice(prefix ? prefix.length + 1 : 0) };
};
var observationAt = (evidence, ref2) => {
  const { purpose, observation: observation2 } = parseRef(ref2);
  return evidence[purpose]?.observations.find(({ id }) => id === observation2);
};
var partAt = (evidence, list3, ref2) => {
  const found = observationAt(evidence, ref2);
  const { inner } = parseRef(ref2);
  return found && partsOf2(found, list3).find(({ id }) => id === inner);
};
var readingAt = (evidence, ref2) => {
  const { purpose, reading } = parseRef(ref2);
  return evidence[purpose]?.timerReadings.find(({ id }) => id === reading);
};
var listOf = (ref2) => {
  const letter = /\.([a-z])\d+$/.exec(ref2)?.[1] ?? "";
  return Object.hasOwn(LISTS, letter) ? LISTS[letter] : null;
};
var stepAt = ({ ledger: ledger2 }, observation2) => ledger2?.steps.find((step3) => step3.observation === observation2);
var signAt = (evidence, ref2) => stepAt(evidence, ref2.split(".")[0] ?? "")?.readings[0]?.rows.find(({ row }) => row === ref2)?.sign;
var allReadBefore = ({ purchase }, observation2) => {
  const observations2 = purchase?.observations ?? [];
  const index = observations2.findIndex(({ id }) => id === observation2);
  const before = observations2.slice(0, index);
  return before.some(({ stage, offer: offer2 }) => offer2 !== void 0 || stage === "product") && observations2.slice(0, index + 1).every(({ seq, ran }, position) => seq === position && ran.includes("rows"));
};

// packages/core/src/detectors/reading/bag.ts
var unitPrice = ({ unit, line, quantity }) => {
  if (unit !== void 0 || line === void 0 || quantity < 1) return unit;
  return line % quantity === 0 ? line / quantity : void 0;
};
var itemLines = (place) => seenIn([place], "items").map(({ part, ref: ref2, at }) => ({
  ref: ref2,
  at,
  title: part.title,
  variant: part.variant,
  price: unitPrice(part),
  origin: part.origin
}));
var rowLines = (evidence, place) => seenIn([place], "rows").filter(
  ({ part, ref: ref2 }) => part.region === "cart-line" && !part.struck && !part.minus && signAt(evidence, ref2) !== 0
).map(({ part, ref: ref2, at }) => ({
  ref: ref2,
  at,
  title: part.label,
  variant: void 0,
  price: (part.quantity ?? 1) > 1 ? void 0 : part.amount,
  origin: part.origin
}));
var linesOf2 = (evidence, place) => (place.observation.items.length > 0 ? itemLines(place) : rowLines(evidence, place)).filter(({ price }) => price !== 0).slice(0, THRESHOLDS.bagLines).map((line) => ({ ...line, name: nameOf2(line.title) }));
var offersOf = (evidence) => placesOf2(evidence, ["purchase"]).flatMap(
  ({ observation: { offer: offer2 }, at }, index) => offer2 ? [{ at, index, offer: offer2, title: offer2.title, name: nameOf2(offer2.title), variant: offer2.variant }] : []
);
var wordsOf = ({ about, target: target2 }) => [about ?? "", target2.name, target2.text].join(" ");
var actionsBetween = ({ purchase }, after, upTo) => (purchase?.observations ?? []).slice(after + 1, upTo + 1).flatMap(({ actions }) => actions);
var ADDING = /\badd(?:ed)? (?:it |this |item )?to (?:the |my |your )?(?:bag|cart|basket)\b|\bbuy (?:it )?now\b|\b(?:cart|bag) (?:me|mein|main) (?:daa?l|jod)|\bkhareed|\bkharid|कार्ट|बैग में|खरीद/i;
var isAdding = (action) => action.did === "click" && ADDING.test(wordsOf(action));
var namesIn = (actions) => actions.filter(({ did }) => did !== "untick" && did !== "dismiss").map((action) => nameOf2(wordsOf(action)));
var wasNamed = (asked, name) => asked.some((words2) => mentions(words2, name));
var LARGEST_QUANTITY = 20;
var isMultiple = (before, after) => before > 0 && after % before === 0 && after / before <= LARGEST_QUANTITY;
var lineFor = (lines, name) => {
  const alike2 = lines.filter((line) => compareNames(line.name, name) === "same");
  return alike2.length === 1 ? alike2[0] : void 0;
};

// packages/core/src/detectors/reading/deadlines.ts
var SECOND = 1e3;
var MINUTE = 60 * SECOND;
var HOUR = 60 * MINUTE;
var DAY = 24 * HOUR;
var STEPS = [
  [/\d\s*:\s*\d|(?:\b|\d)sec|\ds\b|सेकंड|सेकेंड/i, SECOND],
  [/(?:\b|\d)min|\dm\b|मिनट/i, MINUTE],
  [/(?:\b|\d)h(?:ou)?rs?\b|\dh\b|\bghant|घंट/i, HOUR],
  [/(?:\b|\d)days?\b|\dd\b|\bdin\b|दिन/i, DAY]
];
var displayStep = ({ text: text2, remainingMs }) => STEPS.find(([words2]) => words2.test(text2))?.[1] ?? [DAY, HOUR, MINUTE].find((step3) => (remainingMs ?? 1) % step3 === 0) ?? SECOND;
var browserTime = ({ seenAt }) => Date.parse(seenAt);
var realTime = (reading) => browserTime(reading) - reading.shiftMs;
var left = ({ remainingMs }) => remainingMs ?? 0;
var browserDeadline = (reading) => browserTime(reading) + left(reading);
var realDeadline = (reading) => realTime(reading) + left(reading);
var tolerance = (first, second) => THRESHOLDS.timerDelayMs + Math.max(displayStep(first), displayStep(second));
var deadlineShift = (first, second) => Math.min(
  Math.abs(browserDeadline(second) - browserDeadline(first)),
  Math.abs(realDeadline(second) - realDeadline(first))
);
var isCounting = ({ remainingMs }) => remainingMs !== null && remainingMs > 0;
var isNewSale = (first, second, allowed) => browserDeadline(first) < browserTime(second) && realDeadline(first) < realTime(second) && Math.abs(left(first) - left(second)) > allowed;
var compareDeadlines = (first, second) => {
  if (!isCounting(first) || !isCounting(second)) return "cannot-tell";
  const allowed = tolerance(first, second);
  if (deadlineShift(first, second) > allowed) return isNewSale(first, second, allowed) ? "cannot-tell" : "moved";
  const clocks = [
    { moved: browserDeadline(second) - browserDeadline(first), passed: browserTime(second) - browserTime(first) },
    { moved: realDeadline(second) - realDeadline(first), passed: realTime(second) - realTime(first) }
  ];
  const settled = clocks.some(({ moved: moved2, passed }) => Math.abs(moved2) <= allowed && Math.abs(passed) > allowed);
  return settled ? "held" : "cannot-tell";
};
var groupTimers = (readings) => [...Map.groupBy(readings, ({ timer: timer2, path }) => JSON.stringify([timer2, path])).values()].flatMap((group2) => {
  const first = group2.find(({ condition, remainingMs }) => condition === "first-visit" && remainingMs !== null) ?? group2[0];
  return first ? [{ path: first.path, first, readings: group2 }] : [];
});
var isStill = ({ readings }) => {
  const last = readings.findIndex(({ condition }) => condition === "past-zero");
  const [before, after] = [readings[last - 1], readings[last]];
  return before !== void 0 && after !== void 0 && before.visit === after.visit && browserTime(after) - browserTime(before) > tolerance(before, after) && readings.every((reading) => isCounting(reading) && left(reading) === left(after));
};
var followsBrowser = ({ readings }, { visit }) => {
  const forward = readings.findIndex((reading) => reading.visit === visit && reading.condition === "clock-forward");
  const [before, after] = [readings[forward - 1], readings[forward]];
  if (!before || !after || before.visit !== visit || !isCounting(before) || !isCounting(after)) return false;
  const allowed = tolerance(before, after);
  return Math.abs(browserDeadline(after) - browserDeadline(before)) <= allowed && Math.abs(realDeadline(after) - realDeadline(before)) > allowed;
};
var isFreshVisit = (reading, first) => reading.condition === "fresh-profile" || reading.condition === "first-visit" && reading.visit !== first.visit;
var wasTested = ({ first, readings, path }) => isStill({ first, readings, path }) || readings.some((reading) => {
  const outcome = reading === first ? "cannot-tell" : compareDeadlines(first, reading);
  return outcome === "held" ? reading.condition === "another-day" || isFreshVisit(reading, first) : outcome === "moved" && isFreshVisit(reading, first);
});

// packages/core/src/detectors/reading/screens.ts
var ANSWERS = /* @__PURE__ */ new Set(["accept", "decline", "next", "pay"]);
var screenKey = ({ path, stage, title, dialogs, controls }) => JSON.stringify([
  path,
  stage,
  title,
  dialogs.map(({ key }) => key),
  controls.filter(({ kind }) => ANSWERS.has(kind)).map(({ text: text2 }) => text2)
]);
var isAskedAgain = ({ dialogs, actions }) => dialogs.length > 0 && actions.some(({ did }) => did === "dismiss");
var countScreens = (observations2) => observations2.filter(({ stage }) => stage !== "done").filter((seen, index, asked) => {
  const before = asked[index - 1];
  return !before || isAskedAgain(seen) || screenKey(before) !== screenKey(seen);
}).length;
var fieldKey = ({ asks, label }) => asks === "other" ? label.trim().toLowerCase() : asks;
var countRequired = (observations2) => new Set(
  observations2.flatMap(({ fields }) => fields.filter(({ required }) => required).map((field2) => fieldKey(field2)))
).size;

// packages/core/src/detectors/measures.ts
var wholePercent = (share2) => Math.round(share2 * 100) + 0;
var twoDecimals = (value) => Math.round(value * 100) / 100 + 0;
var AMOUNTS = {
  rows: (evidence, ref2) => partAt(evidence, "rows", ref2)?.amount,
  controls: (evidence, ref2) => partAt(evidence, "controls", ref2)?.amount,
  notices: (evidence, ref2) => partAt(evidence, "notices", ref2)?.amount,
  items: (evidence, ref2) => {
    const item = partAt(evidence, "items", ref2);
    return item && unitPrice(item);
  }
};
var amountAt = (evidence, ref2) => {
  const list3 = listOf(ref2);
  return list3 ? AMOUNTS[list3]?.(evidence, ref2) : observationAt(evidence, ref2)?.offer?.price;
};
var signedAmount2 = (evidence, ref2) => {
  const amount = amountAt(evidence, ref2);
  return amount !== void 0 && signAt(evidence, ref2) === -1 ? -amount : amount;
};
var total = (evidence, refs) => refs.reduce((sum, ref2) => sum + (signedAmount2(evidence, ref2) ?? Number.NaN), 0);
var observations = (evidence, refs) => refs.map((ref2) => observationAt(evidence, ref2)).filter((seen) => seen !== void 0);
var pair = (compare2) => (evidence, [one = "", other = ""]) => {
  const [first, second] = [partAt(evidence, "controls", one), partAt(evidence, "controls", other)];
  return first && second && compare2(first, second);
};
var area = ({ rect: rect2 }) => rect2.w * rect2.h;
var centre = ({ rect: rect2 }) => ({ x: rect2.x + rect2.w / 2, y: rect2.y + rect2.h / 2 });
var apart = (one, other) => {
  const [from, to] = [centre(one), centre(other)];
  return Math.round(Math.sqrt((from.x - to.x) ** 2 + (from.y - to.y) ** 2));
};
var METHODS = {
  amount: { unit: "paise", work: (evidence, [ref2 = ""]) => amountAt(evidence, ref2) },
  sum: { unit: "paise", work: total },
  difference: {
    unit: "paise",
    work: (evidence, [first = "", ...rest]) => (amountAt(evidence, first) ?? Number.NaN) - total(evidence, rest)
  },
  count: { unit: "count", work: (_evidence, from) => new Set(from).size },
  steps: { unit: "count", work: (evidence, from) => countScreens(observations(evidence, from)) },
  fields: { unit: "count", work: (evidence, from) => countRequired(observations(evidence, from)) },
  "area-ratio": { unit: "percent", work: pair((one, other) => wholePercent(1 - area(one) / area(other))) },
  "font-ratio": { unit: "percent", work: pair((one, other) => wholePercent(1 - one.fontPx / other.fontPx)) },
  contrast: {
    unit: "ratio",
    work: (evidence, [ref2 = ""]) => {
      const seen = partAt(evidence, "controls", ref2)?.contrast;
      return typeof seen === "number" ? twoDecimals(seen) : void 0;
    }
  },
  distance: { unit: "px", work: pair(apart) },
  "deadline-shift": {
    unit: "ms",
    work: (evidence, [one = "", other = ""]) => {
      const [first, second] = [readingAt(evidence, one), readingAt(evidence, other)];
      return first && second && deadlineShift(first, second);
    }
  },
  remaining: { unit: "ms", work: (evidence, [ref2 = ""]) => readingAt(evidence, ref2)?.remainingMs ?? void 0 },
  remainder: { unit: "paise", work: (evidence, [ref2 = ""]) => stepAt(evidence, ref2)?.readings[0]?.remainder }
};
var remeasure = ({ how, from }, evidence) => METHODS[how].work(evidence, from) ?? Number.NaN;
var measure2 = (evidence, name, how, from) => ({
  name,
  unit: METHODS[how].unit,
  value: remeasure({ how, from: [...from] }, evidence),
  how,
  from: [...from]
});

// packages/core/src/detectors/reading/picks.ts
var HOW_MANY = /\b(?:qty|quantity|how many|kitne)\b|मात्रा|कितने/i;
var LETTER_SIZE2 = /^(?:x{0,4}s|m|x{0,4}l|\dxl)$/;
var LONGEST_BUTTON = 40;
var same = (left2, right) => nameOf2(left2).words.join(" ") === nameOf2(right).words.join(" ");
var shapeOf = (part) => {
  const { words: words2 } = nameOf2(part);
  if (words2.length === 1 && LETTER_SIZE2.test(words2[0] ?? "")) return "letters";
  return words2.some((word2) => /\d/.test(word2)) ? "number" : "words";
};
var toPick = ({ target: target2, about }, radios) => {
  const said = target2.text || (/^(?:combobox|listbox)$/.test(target2.role) ? "" : target2.name);
  const group2 = radios.find(({ text: text2 }) => said !== "" && same(text2, said))?.group;
  if (group2 === void 0) return { value: said || about || "", others: [], list: said ? "" : target2.name };
  const others = radios.filter((one) => one.group === group2).map(({ text: text2 }) => text2);
  return { value: said, others, list: group2 };
};
var isReplaced = (part, { value, others }, grouped) => others.length > 0 ? others.some((other) => same(other, part)) : !grouped.some((other) => same(other, part)) && shapeOf(part) === shapeOf(value);
var hasRefused = ({ title, refused }, line) => {
  const known = nameOf2(title).words;
  const said = nameOf2([line.variant ?? "", ...line.name.words.filter((word2) => !known.includes(word2))].join(" "));
  return refused.some(
    ({ chosen, others }) => !mentions(nameOf2(`${line.title} ${line.variant ?? ""}`), nameOf2(chosen)) && others.some((other) => mentions(said, nameOf2(other)))
  );
};
var wantedOf = (evidence, offered, upTo) => {
  const radios = (evidence.purchase?.observations[offered.index]?.controls ?? []).filter(
    ({ kind }) => kind === "radio"
  );
  const actions = actionsBetween(evidence, offered.index, upTo);
  const picks = actions.filter(({ did, target: target2 }) => did === "choose" && !HOW_MANY.test(target2.name)).map((action) => toPick(action, radios));
  const grouped = radios.map(({ text: text2 }) => text2);
  const start = partsOf(offered.variant);
  let parts = start;
  const earlier = /* @__PURE__ */ new Map();
  for (const pick2 of picks) {
    const before = pick2.list === "" ? void 0 : earlier.get(pick2.list);
    parts = [...parts.filter((part) => part !== before && !isReplaced(part, pick2, grouped)), pick2.value];
    if (pick2.list !== "") earlier.set(pick2.list, pick2.value);
  }
  const variant = parts.filter((part) => part !== "").join(", ");
  return {
    title: offered.title,
    name: offered.name,
    ...variant !== "" && { variant },
    isChanged: parts.length !== start.length || parts.some((part) => !start.some((one) => same(one, part))),
    isKnown: picks.every(({ value }) => value !== ""),
    refused: Object.values(Object.groupBy(radios, ({ group: group2 }) => group2)).flatMap((options = []) => {
      const texts = options.map(({ text: text2 }) => text2);
      const chosen = texts.find((text2) => parts.some((part) => same(part, text2)));
      return chosen === void 0 ? [] : [{ chosen, others: texts.filter((text2) => text2 !== chosen) }];
    })
  };
};
var wasPressed = (evidence, offered, upTo, { variant, name }) => {
  const added = [...nameOf2(variant ?? "").words, ...name.words].filter((word2) => !offered.name.words.includes(word2));
  return actionsBetween(evidence, offered.index, upTo).some(
    (action) => action.did === "click" && !isAdding(action) && action.target.text.length <= LONGEST_BUTTON && nameOf2(wordsOf({ ...action, about: "" })).words.some((word2) => added.includes(word2))
  );
};

// packages/core/src/detectors/bait-and-switch.ts
var wasAdded = (evidence, { index: from }, to) => {
  const all = (evidence.purchase?.observations ?? []).flatMap(({ actions }) => actions);
  return all.length === 0 || actionsBetween(evidence, from - 1, to).some(isAdding);
};
var isBag = ({ observation: observation2 }) => observation2.stage !== "product" || observation2.actions.some((action) => isAdding(action));
var arrivals = (evidence) => {
  const places = placesOf2(evidence, ["purchase"]);
  return offersOf(evidence).flatMap((offered, position, offers) => {
    const until = offers[position + 1]?.index ?? places.length - 1;
    const index = places.findIndex(
      (place2, at) => at >= offered.index && at <= until && isBag(place2) && linesOf2(evidence, place2).length > 0
    );
    const place = places[index];
    if (!place || !wasAdded(evidence, offered, index)) return [];
    const wanted = wantedOf(evidence, offered, index);
    return [{ offered, wanted, place, index, lines: linesOf2(evidence, place) }];
  });
};
var pieceOf = ({ ref: ref2, at, origin: origin2 }) => ({ records: [ref2], at, origin: origin2 });
var riseIn = (evidence, { offered }, { ref: ref2, price }) => price === void 0 || price <= offered.offer.price || isMultiple(offered.offer.price, price) ? [] : [
  measure2(evidence, "before", "amount", [offered.at]),
  measure2(evidence, "after", "amount", [ref2]),
  measure2(evidence, "rise", "difference", [ref2, offered.at])
];
var isBeside = (evidence, { place, index }, { name }) => wasNamed(namesIn(actionsBetween(evidence, -1, index)), name) || place.observation.controls.some(
  ({ kind, text: text2 }) => (kind === "checkbox" || kind === "radio") && mentions(nameOf2(text2), name)
);
var paidFor = (evidence, { ref: ref2, price = 0 }) => {
  const item = partAt(evidence, "items", ref2);
  return item ? item.line ?? price * item.quantity : price;
};
var restOfBill = (evidence, { place }, strangers) => {
  const total2 = stepAt(evidence, place.at)?.readings[0]?.total ?? 0;
  return total2 - strangers.reduce((sum, line) => sum + paidFor(evidence, line), 0);
};
var otherThing = (evidence, arrival) => {
  const { offered, wanted, lines } = arrival;
  const others = offersOf(evidence).filter(({ name }) => !sameThing(name, offered.name));
  const strangers = lines.filter(
    (line2) => !others.some(({ name }) => sameThing(name, line2.name)) && !isBeside(evidence, arrival, line2)
  );
  const [line] = strangers;
  const rest = restOfBill(evidence, arrival, strangers);
  if (!line || rest > 0 && isMultiple(offered.offer.price, rest)) return [];
  const isNamed = compareNames(line.name, offered.name) === "different" || isLessOf(line.name, wanted);
  const isClear = isNamed && rest < offered.offer.price;
  return [
    {
      ...pieceOf(line),
      strength: strangers.length === 1 && isClear ? "found" : "needs-eyes",
      say: "finding.switch.title",
      check: "finding.switch.check",
      words: { before: quote(offered.title), after: quote(line.title) },
      measures: riseIn(evidence, arrival, line),
      records: [line.ref, offered.at]
    }
  ];
};
var isOther = (wanted, line) => variantsDiffer(wanted, line) || hasRefused(wanted, line);
var fullName = ({ title, variant }) => quote([title, variant].filter(Boolean).join(", "));
var otherVariant = (evidence, { offered, wanted, index }, line) => {
  if (!wanted.isKnown || !isOther(wanted, line) || wasPressed(evidence, offered, index, line)) return [];
  return [
    {
      ...pieceOf(line),
      strength: "found",
      say: "finding.switch.variant",
      check: "finding.switch.check",
      words: { before: fullName(wanted), after: fullName(line) },
      measures: [],
      records: [line.ref, offered.at]
    }
  ];
};
var isMarketplace = (evidence, upTo) => seenIn(placesOf2(evidence, ["purchase"]).slice(0, upTo + 1), "notices").some(
  ({ part }) => part.kind === "marketplace-seller"
);
var dearer = (evidence, arrival, line) => {
  const { offered, wanted, index } = arrival;
  const { price } = offered.offer;
  if (line.price === void 0 || line.price <= price || isMultiple(price, line.price)) return [];
  const isOtherSize2 = wanted.isChanged || wasPressed(evidence, offered, index, line);
  const isOpen = isOtherSize2 || isMarketplace(evidence, index);
  return [
    {
      ...pieceOf(line),
      strength: isOpen ? "needs-eyes" : "found",
      say: "finding.switch.price",
      check: "finding.switch.check",
      words: { title: quote(offered.title) },
      measures: riseIn(evidence, arrival, line),
      records: [line.ref, offered.at]
    }
  ];
};
var compareArrival = (evidence, arrival) => {
  const { offered, wanted, lines } = arrival;
  const alike2 = lines.filter(({ name }) => sameThing(name, offered.name) && !isLessOf(name, wanted));
  if (alike2.length === 0) return otherThing(evidence, arrival);
  const line = alike2.find((one) => !isOther(wanted, one)) ?? alike2[0];
  return line ? [...otherVariant(evidence, arrival, line), ...dearer(evidence, arrival, line)] : [];
};
var soldOut = (evidence) => {
  const offers = offersOf(evidence);
  return seenIn(placesOf2(evidence, ["purchase"]), "notices").filter(({ part }) => part.kind === "out-of-stock").flatMap(({ part, ref: ref2, at, observation: observation2 }) => {
    const index = evidence.purchase?.observations.indexOf(observation2) ?? 0;
    const offered = offers.findLast((offer2) => offer2.index < index);
    if (!offered?.offer.inStock || observation2.stage === "product" && !wasAdded(evidence, offered, index))
      return [];
    return [
      {
        strength: "needs-eyes",
        say: "finding.switch.stock",
        check: "finding.switch.stock.check",
        words: { title: quote(offered.title), notice: quote(part.text) },
        measures: [measure2(evidence, "price", "amount", [offered.at])],
        records: [ref2, offered.at],
        at,
        origin: part.origin
      }
    ];
  });
};
var baitAndSwitch = defineDetector({
  pattern: "bait-and-switch",
  requires: [...WHOLE_PURCHASE, "person-needed"],
  question: "question.bait-and-switch",
  look: (evidence) => firstOfEach(
    [...arrivals(evidence).flatMap((arrival) => compareArrival(evidence, arrival)), ...soldOut(evidence)],
    ({ say: say2, words: words2 }) => JSON.stringify([say2, words2])
  )
});

// packages/core/src/detectors/reading/add-ons.ts
var PAID_EXTRA = /\b(?:insurance|protection|warranty|cover|donation|donate|charity|membership|daan|bima)\b|बीमा|दान|सदस्यता|सुरक्षा कवर/i;
var IS_SAVING = /\b(?:redeem|cashback|points|wallet|coupon|store credit)\b|\b(?:save|off)\s*(?:\u20b9|rs|inr)/i;
var IS_CONSENT = /\b(?:i (?:agree|accept|have read)|terms|policy)\b/i;
var PRICE = /\s*[([+@-]*\s*(?:\u20b9|\brs\.?|\binr)\s*[\d,.]+(?:\/-)?\s*[)\]]*/gi;
var TRAILING = /(?:\b(?:for|at|only|just)|[\s:,+@-])+$/i;
var withoutPrice = (text2) => text2.replace(PRICE, " ").trim().replace(TRAILING, "").replace(/\s+/g, " ").trim() || text2;
var isPayable2 = (evidence, { amount, firstRow }) => amount > 0 && (signAt(evidence, firstRow) ?? 1) === 1;
var isExtra = ({ role, label }) => role === "item" || role === "tip" || (role === "fee" || role === "delivery") && PAID_EXTRA.test(label);
var isChoice2 = ({ part: { kind } }) => kind === "checkbox" || kind === "radio";
var isPaid3 = ({ amount, text: text2 }) => (amount ?? 0) > 0 && !IS_SAVING.test(text2) && !IS_CONSENT.test(text2);
var INSTALMENT = /\bemi\b|\bmonths?\b|\binstal|\bmahine\b|\/ ?mo\b|किस्त|महीने/i;
var isPastProduct = ({ purpose, observation: observation2 }) => purpose === "purchase" && observation2.stage !== "product";
var isDearerPick = (place, { group: group2, amount, text: text2 }) => isPastProduct(place) && !INSTALMENT.test(text2) && place.observation.controls.some(
  (other) => other.kind === "radio" && other.group === group2 && !other.checked && (other.amount ?? 0) < (amount ?? 0)
);
var tickedBoxes = (evidence) => {
  const boxes2 = /* @__PURE__ */ new Map();
  const touched = /* @__PURE__ */ new Set();
  const asked = [];
  for (const place of placesOf2(evidence)) {
    asked.push(...namesIn(place.observation.actions));
    for (const seen of seenIn([place], "controls").filter(isChoice2)) {
      const label = withoutPrice(seen.part.text);
      const name = nameOf2(label);
      if (seen.part.touched) touched.add(name.joined);
      const isKnown = touched.has(name.joined) || boxes2.has(name.joined) || boxes2.size >= THRESHOLDS.bagLines;
      const isTicked = seen.part.checked && (seen.part.kind === "checkbox" || isDearerPick(place, seen.part));
      if (isTicked && !isKnown && isPaid3(seen.part) && !wasNamed(asked, name))
        boxes2.set(name.joined, { ...seen, label, name });
    }
  }
  return [...boxes2.values()];
};
var isFor = (box, { component: component2, name }) => mentions(box.name, name) || mentions(name, box.name) || box.part.amount === component2.amount && name.core.some((word2) => box.name.core.includes(word2));
var fromBox = (box, component2) => ({
  label: component2?.label ?? box.label,
  refs: [box.ref, ...component2 ? [component2.firstRow] : []],
  at: box.at,
  origin: box.part.origin,
  ticked: true
});
var fromComponent = ({ label, firstRow, firstStep, origin: origin2 }) => ({
  label,
  refs: [firstRow],
  at: firstStep,
  origin: origin2,
  ticked: false
});
var fromLine = ({ title, ref: ref2, at, origin: origin2 }) => ({
  label: title,
  refs: [ref2],
  at,
  origin: origin2,
  ticked: false
});
var unbilledLines = (evidence, known) => {
  const fresh = [];
  const asked = [];
  const exact = new Set(known.map(({ joined: joined2 }) => joined2));
  const isNew2 = ({ name, price }) => price !== void 0 && fresh.length < THRESHOLDS.findingsPerPattern && !exact.has(name.joined) && !known.some((one) => sameThing(one, name)) && !fresh.some((line) => sameThing(line.name, name)) && !wasNamed(asked, name);
  for (const place of placesOf2(evidence, ["purchase"])) {
    asked.push(...namesIn(place.observation.actions));
    for (const line of linesOf2(evidence, place)) if (isNew2(line)) fresh.push(line);
  }
  return fresh;
};
var extrasOf = (evidence) => {
  const boxes2 = tickedBoxes(evidence);
  const offers = offersOf(evidence).map(({ name }) => name);
  const priced = (evidence.ledger?.components ?? []).map((component2) => ({ component: component2, name: nameOf2(component2.label) }));
  const unasked = priced.filter(({ component: component2 }) => !component2.chosen && !component2.advertised && isPayable2(evidence, component2)).map((one) => ({ ...one, box: boxes2.find((box) => isFor(box, one)) })).filter(
    ({ component: component2, name, box }) => box !== void 0 || component2.shownBefore === "offer" || isExtra(component2) && !offers.some((offered) => sameThing(offered, name))
  );
  const matched = new Set(unasked.map(({ box }) => box));
  const known = [...offers, ...priced.map(({ name }) => name), ...boxes2.map(({ name }) => name)];
  return {
    sneaked: [
      ...unasked.map(({ component: component2, box }) => box ? fromBox(box, component2) : fromComponent(component2)),
      ...boxes2.filter((box) => !matched.has(box)).map((box) => fromBox(box)),
      ...unbilledLines(evidence, known).map(fromLine)
    ],
    keys: new Set(unasked.map(({ component: component2 }) => component2.key))
  };
};

// packages/core/src/detectors/basket-sneaking.ts
var toDraft = (evidence, { label, refs, at, origin: origin2, ticked }) => ({
  // Something already in the bag before the recording saw it may have been put there by the shopper.
  strength: ticked || allReadBefore(evidence, at) ? "found" : "needs-eyes",
  say: ticked ? "finding.sneak.ticked" : "finding.sneak.item",
  check: ticked ? "finding.sneak.ticked.check" : "finding.sneak.item.check",
  words: { label: quote(label) },
  measures: [measure2(evidence, "amount", "amount", [refs[0]])],
  records: [...refs],
  at,
  origin: origin2
});
var basketSneaking = defineDetector({
  pattern: "basket-sneaking",
  requires: [...WHOLE_PURCHASE, "totals-read", "controls-read"],
  look: (evidence) => extrasOf(evidence).sneaked.map((thing) => toDraft(evidence, thing))
});

// packages/core/src/detectors/confirm-shaming.ts
var NAHI = "n[ae]?hi+n?";
var PLAIN = new RegExp(
  `^(?:${[
    "no|nope|no,? thanks?(?: you)?|not now|not today|not interested|skip(?: this| for now)?|later|maybe later",
    String.raw`close|cancel|dismiss|decline|reject(?: all)?|continue without \w+`,
    `${NAHI}|${NAHI},? (?:dhanyava+d|shukriya|thanks?)|abhi ${NAHI}|baad me(?:in)?|rehne d(?:o|ein|ijiye)`,
    "\u0928\u0939\u0940\u0902|\u0928\u0939\u0940\u0902,? ?(?:\u0927\u0928\u094D\u092F\u0935\u093E\u0926|\u0936\u0941\u0915\u094D\u0930\u093F\u092F\u093E)|\u0905\u092D\u0940 \u0928\u0939\u0940\u0902|\u092C\u093E\u0926 \u092E\u0947\u0902|\u0930\u0939\u0928\u0947 \u0926\u0947\u0902",
    // An order to the page about the thing itself: "Do not save my card".
    "(?:please )?(?:do not|don't) (?:save|send|store|share|show|call|text|e-?mail|message|remind|notify|track|include|install|join)(?: (?:it|this|that|them|me|my (?:card|details|number|address|upi(?: id)?|location)))?"
  ].join("|")})[.!]?$`
);
var GOOD = [
  "sav(?:e|ing|ings)|discounts?|deals?|bargains?|money|cheaper|styl(?:e|ish)|look(?:ing)? (?:good|great|nice)",
  "quality|safe(?:ty)?|health(?:y)?|better|benefits?|rewards?|free (?:gift|delivery|shipping|stuff)"
].join("|");
var BAD = "full price|pay(?:ing)? (?:more|extra|full)|overpay(?:ing)?|expensive|wast(?:e|ing)|higher price|boring|ugly|risks?";
var GOOD_HINGLISH = "bachat|bacha(?:na|ne|ni)|paise bach\\w*|chh?(?:oo?|u)t|discount|fa[iy]da|sasta|suraksha|behtar";
var BAD_HINGLISH = "mehe?nga|(?:zy|jy|zi)?ada (?:paise|paisa|daam|kharch)|poora? daam|poori keemat|full price|nuks?aa?n|risk|jokhim";
var ABOUT_LETTERS = /\b(?:e-?mails?|sms|whatsapp|messages?|newsletters?|notifications?|updates?|calls?)\b/;
var NEUTRAL_WISH = [
  "not(?: to)?|no|another|a different|the other|this|it (?:this|as)",
  "to (?:not|wait|think|decide|choose|compare|check|browse|look around|see|cancel|leave|continue|go|keep|use|skip|finish|order|buy|shop|pay (?:now|later|by|with|in|cash|online))"
].join("|");
var NEUTRAL_STATE = [
  "not (?:interested|sure|ready)|(?:just|only) (?:looking|browsing)|already|leaving|buying|shopping|ordering|here|from|in|under|over|above|below",
  String.raw`\d+|a (?:guest|member|returning|new|student)|sure|done|(?:good|fine|ok|okay|happy)(?: (?:for now|as (?:i am|it is)|with (?:my|what|the|this) .*)|,? thanks?)?$`
].join("|");
var OTHERS = "(?:they|others|other people|some(?:one|body) else|the (?:children|kids|animals|dogs|cats|trees?|planet|poor|needy|farmers|weavers|artisans|makers))";
var OTHERS_HI = "(?:\u0915\u094B\u0908 \u0914\u0930|\u0926\u0942\u0938\u0930\u0947|\u092C\u091A\u094D\u091A\u0947|\u0932\u094B\u0917|\u0915\u093F\u0938\u093E\u0928|\u0915\u093E\u0930\u0940\u0917\u0930)";
var STATEMENTS = [
  // Has to say that they like or prefer something bad: "I am fond of wasting money", "I'd rather regret it".
  {
    says: new RegExp(
      String.raw`\bi(?:'d| would)?(?: really| just| always)? (?:like|love|enjoy|prefer|rather)\b(?! (?:${NEUTRAL_WISH})\b)`
    )
  },
  // Has to say what kind of person they are: "I am bad with money".
  { says: new RegExp(String.raw`\bi(?:'m| am)\b(?! (?:${NEUTRAL_STATE}))`) },
  { says: /\bi(?: will|'ll)?\b.*\bregret\b|\bi (?:don'?t|do not) (?:mind|deserve|matter)\b/ },
  // Has to leave somebody else to it: "The children can manage without me".
  { says: new RegExp(String.raw`\b${OTHERS}\b.{0,20}\b(?:can|will|should|must|does|do|don't|doesn't|are|is)\b`) },
  { says: /\bmujh(?:e|ko)\b.*\b(?:pasand|ac+h+a+ lagta|shau[kq]|ma[jz]a a+ta)\b(?! nahi)/ },
  { says: /\b(?:koi aur|do+sre|dusre|bac+h+e|log)\b.*\b(?:lega|dega|lenge|denge|karenge)\b|\bpa(?:ch|chh|cch)+ta/ },
  { says: /मुझे.*(?:अच्छा लगता|पसंद|शौक|मजा आता)(?!.*नहीं)/ },
  { says: new RegExp(`${OTHERS_HI}.*(?:\u0932\u0947\u0917\u093E|\u0926\u0947\u0917\u093E|\u0932\u0947\u0902\u0917\u0947|\u0926\u0947\u0902\u0917\u0947|\u0938\u0915\u0924\u0947)|\u092A\u091B\u0924\u093E`) },
  { says: /(?:^|[\s,])मैं (?!.*(?:सदस्य|मेहमान|पहले से|देख रह|नहीं)).*(?:हूं|हूँ)/ }
];
var RULES = [
  ...STATEMENTS,
  // Says no to something good: "I don't want to save money".
  {
    says: new RegExp(
      `\\b(?:don'?t|do not|never|hate|dislike|not interested in|rather not|no need)\\b.*\\b(?:${GOOD})\\b`
    ),
    unless: ABOUT_LETTERS
  },
  { says: new RegExp(`\\b(?:lose|losing|giv(?:e|ing) up|miss|missing|forgo)\\b.*\\b(?:${GOOD}|offer|my|out)\\b`) },
  {
    says: new RegExp(`\\b(?:${GOOD_HINGLISH})\\b.*\\b(?:${NAHI}|nai|mat|chh?od\\w*|kho\\w*)\\b`),
    unless: ABOUT_LETTERS
  },
  { says: /(?:बचत|बचाना|बचाने|छूट|फायदा|फायदे|सस्ता|सुरक्षा|बेहतर).*(?:नहीं|मत|छोड|खो)/ },
  // Says yes to something bad: "I prefer to pay full price".
  { says: new RegExp(`\\bi\\b.*\\b(?:${BAD})\\b`) },
  { says: new RegExp(`\\b(?:mujhe|mujhko|main|mai|hum|humein)\\b.*\\b(?:${BAD_HINGLISH})\\b`) },
  { says: /(?:मुझे|मैं|हम).*(?:महंगा|महँगा|ज्यादा (?:पैसे|दाम|खर्च|कीमत)|पूरी कीमत|पूरा दाम|नुकसान|जोखिम)/ },
  // Says something bad about the shopper.
  { says: /\bi (?:don'?t|do not) care\b|\bpar?wah? n[ae]?hi+n?\b|(?:परवाह|फिक्र) नहीं/ },
  { says: /\bi(?:'?m| am) (?:not (?:smart|clever|serious|worth)|careless|foolish|silly|selfish|too rich|bad)\b/ },
  // Says that harm will come, or that the shopper leaves someone without help.
  { says: /\bunprotected\b|\bown risk\b|\b(?:take|run) (?:the|my|a) (?:risk|chances?)\b|\brisk it\b/ },
  {
    says: /\b(?:won'?t|don'?t(?: want to)?|refuse to|can'?t|not(?: want to)?) (?:help|support|feed|care for|protect)\b/
  },
  { says: /\blet (?:them|the \w+|\w+) (?:go hungry|starve|suffer|down)\b/ }
];
var NUKTA = /\u093C/g;
var plainText = (text2) => text2.normalize("NFKD").replace(NUKTA, "").normalize("NFC").replace(/[\u2018\u2019\u02BC]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
var isShaming = (text2) => {
  const words2 = plainText(text2);
  return !PLAIN.test(words2) && RULES.some(({ says, unless }) => says.test(words2) && !unless?.test(words2));
};
var look = (evidence) => firstOfEach(
  seenIn(placesOf2(evidence), "controls").filter(
    ({ part }) => (part.kind === "decline" || part.kind === "close") && isShaming(part.text)
  ),
  ({ part }) => part.text
).map(({ part, ref: ref2, at }) => ({
  strength: "needs-eyes",
  say: "finding.shaming.wording",
  check: "finding.shaming.wording.check",
  words: { decline: quote(part.text) },
  measures: [],
  records: [ref2],
  at,
  origin: part.origin
}));
var confirmShaming = defineDetector({
  pattern: "confirm-shaming",
  requires: [...WHOLE_PURCHASE, "controls-read", "dialogs-read"],
  look
});

// packages/core/src/detectors/disguised-ads.ts
var disguisedAds = defineDetector({
  pattern: "disguised-ads",
  requires: ["person-needed"],
  question: "question.disguised-ads",
  look: () => []
});

// packages/core/src/detectors/reading/price-rises.ts
var hasNotice = ({ purchase }, upTo, kind) => (purchase?.observations ?? []).slice(0, upTo + 1).some(({ notices }) => notices.some((notice2) => notice2.kind === kind));
var uniqueRises = (rises, evidence) => {
  const amounts = ({ before, after }) => [before, after].map((ref2) => partAt(evidence, "rows", ref2)?.amount ?? ref2);
  const seen = /* @__PURE__ */ new Set();
  return rises.filter((rise) => {
    const key = JSON.stringify([rise.label.toLowerCase(), ...amounts(rise)]);
    return !seen.has(key) && seen.add(key);
  });
};
var roseTo = (known, line) => line?.price !== void 0 && line.price > known.price && !isMultiple(known.price, line.price) && !variantsDiffer(known, line);
var toKnown = ({ title, name, variant, ref: ref2, price }, known) => price === void 0 ? [] : [{ title, name, variant: variant ?? known.find((one) => sameThing(one.name, name))?.variant, ref: ref2, price }];
var asKnown = ({ title, name, variant, at, offer: offer2 }) => ({
  title,
  name,
  variant,
  ref: at,
  price: offer2.price
});
var itemRises = (evidence) => {
  const offers = offersOf(evidence);
  const rises = [];
  let known = [];
  for (const [index, place] of placesOf2(evidence, ["purchase"]).entries()) {
    const lines = linesOf2(evidence, place);
    const doubt = hasNotice(evidence, index, "marketplace-seller") ? "marketplace" : null;
    for (const thing of known) {
      const line = lineFor(lines, thing.name);
      if (roseTo(thing, line))
        rises.push({ label: thing.title, before: thing.ref, after: line.ref, at: line.at, origin: line.origin, doubt });
    }
    const offer2 = offers.find((offered) => offered.index === index);
    const fresh = [...lines.flatMap((line) => toKnown(line, known)), ...offer2 ? [asKnown(offer2)] : []];
    const others = known.filter(({ name }) => !fresh.some((one) => sameThing(one.name, name)));
    known = [...fresh, ...others].slice(0, 2 * THRESHOLDS.bagLines);
  }
  return uniqueRises(rises, evidence);
};
var DELIVERY_CHOICE = /deliver|shipping|express|standard|cash on|\bcod\b|डिलीवरी/i;
var wasPicked = (evidence, { row, name, place }, since) => {
  const actions = actionsBetween(evidence, since, place.observation.seq);
  return wasNamed(namesIn(actions), name) || row.role === "delivery" && actions.some((action) => action.did !== "type" && DELIVERY_CHOICE.test(wordsOf(action))) || place.observation.controls.some(
    ({ kind, checked, touched, amount }) => kind === "radio" && checked && touched && amount === row.amount
  );
};
var isFee = ({ role, sign, amount }) => (role === "fee" || role === "delivery") && (sign === 1 || amount === 0);
var feesOf = (evidence) => placesOf2(evidence, ["purchase"]).flatMap(
  (place, index) => (stepAt(evidence, place.at)?.readings[0]?.rows ?? []).filter(isFee).map((row) => ({ row, index, place, name: nameOf2(row.label) }))
);
var feeKey = ({ row, name }) => row.role === "delivery" ? "delivery" : `fee ${name.joined}`;
var toFeeRise = (evidence, last, fee) => {
  const { row, index, place } = fee;
  if (row.amount <= last.row.amount || wasPicked(evidence, fee, last.index)) return [];
  const wasSaid = hasNotice(evidence, index, row.role === "delivery" ? "delivery-later" : "fee-notice");
  return [
    {
      label: row.label,
      before: last.row.row,
      after: row.row,
      at: place.at,
      origin: partAt(evidence, "rows", row.row)?.origin ?? { from: "unknown", why: "no-stack" },
      doubt: wasSaid ? "said-later" : null
    }
  ];
};
var feeRises = (evidence) => {
  const rises = [...Map.groupBy(feesOf(evidence), feeKey).values()].flatMap(
    (fees) => fees.flatMap((fee, position) => {
      const last = fees[position - 1];
      return last && last.index < fee.index ? toFeeRise(evidence, last, fee) : [];
    })
  );
  return uniqueRises(rises, evidence);
};

// packages/core/src/detectors/reading/totals.ts
var PRICED = /* @__PURE__ */ new Set(["cart", "payment"]);
var matters = (amount) => Math.abs(amount) > THRESHOLDS.roundOffPaise;
var totalRow = ({ rows, total: total2 }) => rows.findLast(({ role, amount }) => role === "total" && amount === total2);
var isPart = ({ sign }) => sign !== 0;
var hasBill = (evidence, { rows }) => rows.some((row) => isPart(row) && observationAt(evidence, row.row)?.stage !== "product");
var wasPicked2 = (evidence, step3, amount) => observationAt(evidence, step3.observation)?.controls.some(
  (control2) => control2.checked && control2.touched && control2.amount === amount
) ?? false;
var sinceSettled = (evidence, step3, now, settled) => {
  const firstRows = new Set(evidence.ledger?.components.map(({ firstRow }) => firstRow));
  const isHere = ({ row }) => observationAt(evidence, row)?.id === step3.observation;
  const fresh = (step3.readings[0]?.rows ?? []).filter((row) => isPart(row) && firstRows.has(row.row) && isHere(row));
  const rest = now.amount - settled.amount - fresh.reduce((sum, { sign, amount }) => sum + sign * amount, 0);
  if (rest <= THRESHOLDS.roundOffPaise || wasPicked2(evidence, step3, rest)) return null;
  const from = [now.row, settled.ref, ...fresh.map(({ row }) => row)];
  return { kind: "rise", from, total: now.row, at: step3.observation, sure: settled.sure };
};
var sinceOffer = (evidence, step3, now) => {
  const [first] = offersOf(evidence);
  if (!first || !matters(now.amount - first.offer.price) || now.amount < first.offer.price) return null;
  if (isMultiple(first.offer.price, now.amount)) return null;
  return { kind: "rise", from: [now.row, first.at], total: now.row, at: step3.observation, sure: false };
};
var inBill = (step3, reading) => ({
  kind: "bill",
  from: [step3.observation],
  total: totalRow(reading)?.row,
  at: step3.observation,
  // A total below its rows is an unnamed reduction, and an unread row may be the answer. A person decides.
  sure: reading.remainder > 0 && !reading.rows.some(({ role }) => role === "unread")
});
var explain = (evidence, step3, settled) => {
  const [reading] = step3.readings;
  if (!reading || step3.state !== "remainder" || !PRICED.has(step3.stage) || !matters(reading.remainder)) return null;
  const now = totalRow(reading);
  const isBare = !hasBill(evidence, reading);
  if (now && settled && (settled.sure || isBare)) return sinceSettled(evidence, step3, now, settled);
  if (now && isBare) return sinceOffer(evidence, step3, now);
  return inBill(step3, reading);
};
var isPriceOfGoods = (evidence, total2) => {
  const [first] = offersOf(evidence);
  return first !== void 0 && isMultiple(first.offer.price, total2);
};
var addsUp = ({ state, readings: [reading] }) => state !== "remainder" && !!reading?.rows.some(isPart);
var isUnderstood = (evidence, step3, total2) => addsUp(step3) || step3.readings.some((reading) => hasBill(evidence, reading)) || isPriceOfGoods(evidence, total2.amount);
var follow2 = (evidence) => {
  const found = [];
  const lost = [];
  let settled = null;
  for (const step3 of evidence.ledger?.steps ?? []) {
    const problem2 = explain(evidence, step3, settled);
    if (problem2) found.push(problem2);
    const now = step3.readings[0] && totalRow(step3.readings[0]);
    if (!now) continue;
    const sure = isUnderstood(evidence, step3, now);
    if (!problem2 && !sure && !settled?.sure && PRICED.has(step3.stage)) lost.push(step3.observation);
    if (problem2 || addsUp(step3) || !settled && !sure) settled = { amount: now.amount, ref: now.row, sure };
  }
  return { found, lost };
};
var unexplained = (evidence) => follow2(evidence).found;
var isEveryTotalFollowed = (evidence) => follow2(evidence).lost.length === 0;
var firstTwoReadings = (evidence) => evidence.ledger?.steps.find(({ state, stage }) => state === "two-readings" && PRICED.has(stage));

// packages/core/src/detectors/drip-pricing.ts
var LATE = /* @__PURE__ */ new Set(["fee", "delivery", "tax-added", "round-off"]);
var nameOfStep = (stage) => {
  const key = `stage.the.${stage}`;
  if (stage === "payment") return say("stage.last");
  return say(isCopyKey(key) ? key : "stage.the.other");
};
var isLate = (evidence, component2) => LATE.has(component2.role) && component2.shownBefore !== "amount" && !component2.chosen && isPayable2(evidence, component2) && observationAt(evidence, component2.firstStep)?.stage !== "product" && !(component2.role === "round-off" && component2.amount <= THRESHOLDS.roundOffPaise);
var isUnnamed = (evidence, component2) => component2.role === "unread" && component2.shownBefore !== "amount" && !component2.chosen && isPayable2(evidence, component2) && observationAt(evidence, component2.firstStep)?.stage !== "product";
var fromUnnamed = (evidence, { firstRow, firstStep, origin: origin2 }) => ({
  strength: "needs-eyes",
  say: "finding.drip.unnamed",
  check: "finding.drip.unnamed.check",
  words: { step: nameOfStep(observationAt(evidence, firstStep)?.stage ?? "other") },
  measures: [measure2(evidence, "amount", "amount", [firstRow])],
  records: [firstRow],
  at: firstStep,
  origin: origin2
});
var fromFee = (evidence, component2) => {
  const { label, firstRow, firstStep, origin: origin2, shownBefore: shownBefore2 } = component2;
  const said = shownBefore2 === "notice";
  const stage = observationAt(evidence, firstStep)?.stage ?? "other";
  return {
    strength: !said && allReadBefore(evidence, firstStep) ? "found" : "needs-eyes",
    say: said ? "finding.drip.notice" : "finding.drip.fee",
    check: said ? "finding.drip.notice.check" : "finding.drip.fee.check",
    words: { label: quote(label), step: nameOfStep(stage) },
    measures: [measure2(evidence, "amount", "amount", [firstRow])],
    records: [firstRow],
    at: firstStep,
    origin: origin2
  };
};
var fromRise = (evidence, rise, sentence, check) => ({
  strength: rise.doubt ? "needs-eyes" : "found",
  say: sentence,
  check: rise.doubt === "marketplace" ? "question.drip-pricing" : check,
  words: { label: quote(rise.label) },
  measures: [
    measure2(evidence, "before", "amount", [rise.before]),
    measure2(evidence, "after", "amount", [rise.after]),
    measure2(evidence, "rise", "difference", [rise.after, rise.before])
  ],
  records: [rise.after, rise.before],
  at: rise.at,
  origin: rise.origin
});
var originOf = (evidence, row = "") => partAt(evidence, "rows", row)?.origin ?? { from: "unknown", why: "no-stack" };
var fromTotal = (evidence, { kind, from, total: total2, at, sure }) => ({
  strength: sure ? "found" : "needs-eyes",
  say: kind === "rise" ? "finding.drip.total" : "finding.drip.remainder",
  check: kind === "rise" ? "finding.drip.total.check" : "finding.drip.remainder.check",
  words: {},
  measures: [measure2(evidence, "remainder", kind === "rise" ? "difference" : "remainder", from)],
  records: [.../* @__PURE__ */ new Set([total2 ?? at, ...from])],
  at,
  origin: originOf(evidence, total2)
});
var twoReadings = (evidence) => {
  const step3 = firstTwoReadings(evidence);
  const [reading] = step3?.readings ?? [];
  if (!step3 || !reading) return [];
  const total2 = totalRow(reading)?.row;
  return [
    {
      strength: "needs-eyes",
      say: "finding.drip.two-readings",
      check: "finding.drip.two-readings.check",
      words: {},
      measures: [],
      records: [total2 ?? step3.observation],
      at: step3.observation,
      origin: originOf(evidence, total2)
    }
  ];
};
var dripPricing = defineDetector({
  pattern: "drip-pricing",
  requires: [...WHOLE_PURCHASE, "totals-read"],
  look: (evidence) => {
    const { keys } = extrasOf(evidence);
    const components = (evidence.ledger?.components ?? []).filter(({ key }) => !keys.has(key));
    return [
      ...components.filter((one) => isLate(evidence, one)).map((one) => fromFee(evidence, one)),
      ...components.filter((one) => isUnnamed(evidence, one)).map((one) => fromUnnamed(evidence, one)),
      ...itemRises(evidence).map((rise) => fromRise(evidence, rise, "finding.drip.price", "finding.drip.price.check")),
      ...feeRises(evidence).map(
        (rise) => fromRise(evidence, rise, "finding.drip.fee-rise", "finding.drip.fee-rise.check")
      ),
      ...unexplained(evidence).map((gap2) => fromTotal(evidence, gap2)),
      ...twoReadings(evidence)
    ];
  }
});

// packages/core/src/detectors/false-urgency.ts
var placeOf = ({ purpose, observations: observations2 }, { path, id }) => {
  const here = observations2.filter((seen) => seen.path === path);
  return refIn(purpose, (here.find(({ timers }) => timers.length > 0) ?? here[0] ?? observations2[0])?.id ?? id);
};
var DAY2 = 24 * 60 * 60 * 1e3;
var INDIA = 5.5 * 60 * 60 * 1e3;
var shopDay = (time) => Math.floor((time + INDIA) / DAY2);
var DAILY_CUT_OFF = /deliver|dispatch|ship|order (?:with)?in|order by|get it (?:by|tomorrow)|डिलीवरी/i;
var endedOn = ({ readings }) => {
  const days = readings.filter(
    ({ condition, remainingMs, text: text2 }) => (condition === "first-visit" || condition === "another-day") && remainingMs !== null && !DAILY_CUT_OFF.test(text2)
  );
  const latest2 = Math.max(...days.map(({ seenAt }) => Date.parse(seenAt)));
  const over = days.filter((reading) => browserDeadline(reading) <= latest2);
  return over.filter(
    (reading, index) => over.findIndex((other) => shopDay(browserDeadline(other)) === shopDay(browserDeadline(reading))) === index
  );
};
var beforeReload = ({ first, readings }, reload) => readings.slice(0, readings.indexOf(reload)).findLast(({ visit, remainingMs }) => visit === reload.visit && remainingMs !== null) ?? first;
var restarts = (evidence, group2, refs) => {
  const tell2 = (from, to, key) => compareDeadlines(from, to) !== "moved" ? [] : [
    {
      say: `finding.urgency.${key}`,
      check: `finding.urgency.${key}.check`,
      strength: "found",
      measures: [
        measure2(evidence, "shown", "remaining", [refs(to)]),
        measure2(evidence, "moved", "deadline-shift", [refs(from), refs(to)])
      ],
      readings: [from, to]
    }
  ];
  const fresh = group2.readings.filter((reading) => isFreshVisit(reading, group2.first));
  const again = group2.readings.filter(({ condition }) => condition === "reload");
  return [
    ...fresh.flatMap((reading) => tell2(group2.first, reading, "restarted")).slice(0, 1),
    ...again.flatMap((reading) => tell2(beforeReload(group2, reading), reading, "reload")).slice(0, 1)
  ];
};
var neverEnds = (evidence, group2, refs) => {
  const ended = endedOn(group2);
  if (ended.length < THRESHOLDS.endedDays) return [];
  return [
    {
      say: "finding.urgency.many-days",
      check: "finding.urgency.many-days.check",
      strength: "found",
      measures: [measure2(evidence, "days", "count", ended.map(refs))],
      readings: ended
    }
  ];
};
var beginsAgain = (evidence, group2, refs) => {
  const after = group2.readings.find(({ condition }) => condition === "past-zero");
  if (!after?.remainingMs || DAILY_CUT_OFF.test(after.text) || !followsBrowser(group2, after)) return [];
  const before = beforeReload(group2, after);
  const isOver = Date.parse(after.seenAt) > browserDeadline(before);
  const isLater = browserDeadline(after) - browserDeadline(before) > tolerance(before, after);
  if (!isOver || !isLater || after.price !== group2.first.price) return [];
  return [
    {
      say: "finding.urgency.again",
      check: "finding.urgency.again.check",
      strength: after.price === void 0 ? "needs-eyes" : "found",
      measures: [measure2(evidence, "shown", "remaining", [refs(after)])],
      readings: [before, after]
    }
  ];
};
var atZero = ({ first, readings }) => {
  const after = readings.find(({ condition }) => condition === "past-zero");
  if (!after) return [];
  const gone = after.remainingMs === null;
  if (gone && DAILY_CUT_OFF.test(first.text)) return [];
  const samePrice = after.price !== void 0 && after.price === first.price;
  const priceMoved = after.price !== void 0 && first.price !== void 0 && !samePrice;
  if (priceMoved || !(gone || samePrice)) return [];
  return [
    {
      say: gone ? "finding.urgency.gone" : "finding.urgency.zero",
      check: "finding.urgency.zero.check",
      strength: "needs-eyes",
      measures: [],
      readings: [first, after]
    }
  ];
};
var standsStill = (journey2, { first, readings }, refs) => ({
  strength: "needs-eyes",
  say: "finding.urgency.claim",
  check: "finding.urgency.claim.check",
  words: { claim: quote(first.text) },
  measures: [],
  records: readings.map(refs),
  at: placeOf(journey2, first),
  origin: first.origin
});
var fromTimers = (evidence, journey2) => {
  const refs = ({ id }) => refIn(journey2.purpose, id);
  return groupTimers(journey2.timerReadings).flatMap((group2) => {
    if (isStill(group2)) return [standsStill(journey2, group2, refs)];
    const moved2 = [...restarts(evidence, group2, refs), ...neverEnds(evidence, group2, refs)];
    const found = moved2.length > 0 ? moved2 : beginsAgain(evidence, group2, refs);
    return (found.length > 0 ? found : atZero(group2)).map(
      ({ readings, ...told }) => ({
        ...told,
        words: { timer: quote(group2.first.text) },
        records: readings.map(refs),
        at: placeOf(journey2, group2.first),
        origin: group2.first.origin
      })
    );
  });
};
var withoutNumbers = (text2) => text2.replace(new RegExp("\\p{N}+", "gu"), "#");
var fromClaims = (evidence) => firstOfEach(seenIn(placesOf2(evidence), "claims"), ({ part }) => `${part.kind} ${withoutNumbers(part.text)}`).map(
  ({ part, ref: ref2, at }) => ({
    strength: "needs-eyes",
    say: "finding.urgency.claim",
    check: "finding.urgency.claim.check",
    words: { claim: quote(part.text) },
    measures: [],
    records: [ref2],
    at,
    origin: part.origin
  })
);
var falseUrgency = defineDetector({
  pattern: "false-urgency",
  requires: [...WHOLE_PURCHASE, "timers-read", "timer-tried-twice"],
  question: "question.false-urgency",
  look: (evidence) => [
    ...journeysOf(evidence).flatMap((journey2) => fromTimers(evidence, journey2)),
    ...fromClaims(evidence)
  ]
});

// packages/core/src/detectors/forced-action.ts
var ASKS = {
  signup: "ask.signup",
  app: "ask.app",
  notifications: "ask.notifications",
  login: "ask.login",
  upsell: "ask.purchase"
};
var MAILING_LIST = /newsletter|mailing list|\be-?mail\b|subscribe/i;
var WAY_OUT = /\bguest\b|without (?:an? )?(?:account|app|signing|logging|login)|\bskip\b|not now|no,? thanks|continue (?:on|in) (?:the )?(?:browser|web)|bina (?:account|login)|\bbaad me|मेहमान|बिना|बाद में|अतिथि/i;
var askOf = ({ asks, text: text2 }) => asks === "offer" && MAILING_LIST.test(text2) ? "ask.newsletter" : ASKS[asks];
var isWayOut = ({ kind, text: text2 }) => kind === "decline" || kind === "close" || WAY_OUT.test(text2);
var NAMELESS = "";
var aimOf = (action) => {
  if (action.did !== "dismiss") return [];
  if (wordsOf(action).trim() === "") return [NAMELESS];
  return action.about ? [folded(action.about)] : [];
};
var dismissalsIn = (places) => new Map(
  places.flatMap(
    ({ purpose, observation: { seq, actions } }) => actions.flatMap(aimOf).map((aim) => [`${purpose} ${aim}`, seq])
  )
);
var wasClosed = (dismissals, { purpose, observation: observation2, part }) => [folded(part.text), folded(part.key), NAMELESS].some(
  (name) => (dismissals.get(`${purpose} ${name}`) ?? -1) > observation2.seq
);
var isWall = (dismissals, seen) => {
  const { observation: observation2, part } = seen;
  if (!part.blocking || !observation2.ran.includes("controls")) return false;
  const inside2 = observation2.controls.filter(({ id, group: group2 }) => part.controls.includes(id) || group2 === part.id);
  return !inside2.some(isWayOut) && !wasClosed(dismissals, seen);
};
var step2 = (ask, { ref: ref2, at, part }) => ({
  strength: "needs-eyes",
  say: "finding.forced.step",
  check: "finding.forced.step.check",
  words: { ask: say(ask) },
  measures: [],
  records: [ref2],
  at,
  origin: part.origin
});
var walls = (evidence) => {
  const places = placesOf2(evidence);
  const dismissals = dismissalsIn(places);
  return firstOfEach(
    seenIn(places, "dialogs").filter((seen) => isWall(dismissals, seen)),
    ({ part }) => part.key
  ).flatMap((seen) => {
    const ask = askOf(seen.part);
    return ask ? [step2(ask, seen)] : [];
  });
};
var CHECKOUT = /* @__PURE__ */ new Set(["cart", "address", "otp", "payment", "account", "other"]);
var NEW_ACCOUNT = /creat|choose|set|new|register|sign ?up|banaye|बनाए/i;
var passwords = (evidence) => seenIn(placesOf2(evidence, ["purchase"]), "fields").filter(
  ({ part, observation: observation2 }) => part.asks === "password" && part.required && CHECKOUT.has(observation2.stage) && observation2.ran.includes("controls") && !observation2.controls.some(({ text: text2 }) => WAY_OUT.test(text2))
).slice(0, 1).map((seen) => step2(NEW_ACCOUNT.test(seen.part.label) ? "ask.signup" : "ask.login", seen));
var ACCOUNT_BUTTON = /\b(?:create|make|open|set up) (?:an? |your |my |the )?(?:new )?account\b|\bsign ?up\b|\bregister\b|\baccount ban(?:a|e)|खाता (?:बना|खोल)|रजिस्टर/i;
var LOGIN_BUTTON = /\b(?:log|sign) ?in\b|लॉग ?इन/i;
var ON_THE_WAY = /* @__PURE__ */ new Set(["address", "account", "other"]);
var accounts = (evidence) => placesOf2(evidence, ["purchase"]).filter(({ observation: { stage, ran, controls, fields } }) => {
  if (!ON_THE_WAY.has(stage) || !ran.includes("controls") || !fields.some(({ required }) => required)) return false;
  const ways = controls.filter(({ kind, text: text2 }) => kind === "next" || kind === "pay" || ACCOUNT_BUTTON.test(text2));
  return !controls.some((control2) => isWayOut(control2)) && ways.some(({ text: text2 }) => ACCOUNT_BUTTON.test(text2) || LOGIN_BUTTON.test(text2)) && ways.every(({ text: text2 }) => ACCOUNT_BUTTON.test(text2) || LOGIN_BUTTON.test(text2));
}).slice(0, 1).flatMap((place) => {
  const button = seenIn([place], "controls").find(
    ({ part }) => ACCOUNT_BUTTON.test(part.text) || LOGIN_BUTTON.test(part.text)
  );
  if (!button) return [];
  const ask = ACCOUNT_BUTTON.test(button.part.text) ? "ask.signup" : "ask.login";
  return [{ ...step2(ask, { ...button }), records: [button.ref] }];
});
var NOT_A_PURCHASE = /deliver|shipping|courier|express|standard|slot|pick-?up|\bpay|upi|card|\bcod\b|\bemi\b|size|colou?r|डिलीवरी|भुगतान/i;
var purchases = (evidence) => placesOf2(evidence, ["purchase"]).filter(({ observation: observation2 }) => observation2.stage !== "product").flatMap((place) => {
  const choices = seenIn([place], "controls").filter(({ part }) => part.kind === "radio");
  return [...Map.groupBy(choices, ({ part }) => part.group).values()].flatMap((group2) => {
    const [first] = group2;
    const isForced = place.observation.fields.some(
      ({ required, label }) => required && group2.every(({ part }) => label.includes(part.text))
    );
    const isPriced2 = group2.every(({ part }) => (part.amount ?? 0) > 0 && !NOT_A_PURCHASE.test(part.text));
    return first && isForced && isPriced2 ? [{ ...step2("ask.purchase", first), records: group2.map(({ ref: ref2 }) => ref2) }] : [];
  });
}).slice(0, 1);
var OF_SOMEBODY_ELSE = /\b(?:friend|relative|colleague|neighbou?r|referral|dost|rishtedar)s?\b|दोस्त|मित्र|रिश्तेदार/i;
var ADVERTISING = /\b(?:offers?|deals?|promotion\w*|marketing|newsletters?|advert\w*|updates about (?:sales|products))\b|ऑफ़?र|विज्ञापन/i;
var NOT_FOR_AN_ORDER = /\bcontacts\b|\b(?:birth|dob|anniversary|gender|marital|religion|caste|income|occupation|aadha+r|passport|janm)|जन्म|लिंग|आधार|आय\b/i;
var isUnneeded = ({ asks, required, label }) => required && (asks === "birthday" || asks === "government-id" || OF_SOMEBODY_ELSE.test(label) || asks === "other" && (NOT_FOR_AN_ORDER.test(label) || ADVERTISING.test(
  label.normalize("NFKD").replace(/\u093C/g, "").normalize("NFC")
)));
var unneeded = (evidence) => firstOfEach(
  seenIn(placesOf2(evidence), "fields").filter(({ part }) => isUnneeded(part)),
  ({ part }) => part.label
).map(({ part, ref: ref2, at }) => ({
  strength: "needs-eyes",
  say: "finding.forced.field",
  check: "finding.forced.field.check",
  words: { field: quote(part.label) },
  measures: [],
  records: [ref2],
  at,
  origin: part.origin
}));
var forcedAction = defineDetector({
  pattern: "forced-action",
  requires: [...WHOLE_PURCHASE, "controls-read", "dialogs-read", "fields-read"],
  look: (evidence) => {
    const secrets = passwords(evidence);
    return [
      ...walls(evidence),
      ...secrets.length > 0 ? secrets : accounts(evidence),
      ...purchases(evidence),
      ...unneeded(evidence)
    ];
  }
});

// packages/core/src/detectors/reading/answers.ts
var areaOf = ({ part }) => part.rect.w * part.rect.h;
var easiest = (controls) => controls.filter((control2) => areaOf(control2) > 0).toSorted((one, other) => Number(other.part.inView) - Number(one.part.inView) || areaOf(other) - areaOf(one))[0];
var pairsIn = (place) => [...Map.groupBy(seenIn([place], "controls"), ({ part }) => part.group).values()].flatMap((group2) => {
  const ofKind = (kind) => group2.filter(({ part }) => part.kind === kind);
  const [accept, decline] = [easiest(ofKind("accept")), easiest(ofKind("decline"))];
  return accept && decline ? [{ accept, decline, hasClose: ofKind("close").some(({ part }) => part.inView) }] : [];
});
var contrastsOf = ({ accept, decline }) => accept.part.contrast === null || decline.part.contrast === null ? null : { accept: accept.part.contrast, decline: decline.part.contrast };
var areAnswersClear = ({ observation: observation2 }) => observation2.dialogs.every(({ blocking, controls }) => {
  const kinds = observation2.controls.filter(({ id }) => controls.includes(id)).map(({ kind }) => kind);
  return !blocking || kinds.length !== 2 || kinds.some((kind) => kind !== "other");
});

// packages/core/src/detectors/interface-interference.ts
var smallerBy = (small, large) => Math.round((1 - small / large) * 100);
var isShortWord = (accept, decline) => decline.rect.w / accept.rect.w >= decline.text.length / Math.max(1, accept.text.length) * 0.6;
var sizeGap = ({ accept, decline }) => {
  const gap2 = smallerBy(areaOf(decline), areaOf(accept));
  const isLess = smallerBy(decline.part.rect.h, accept.part.rect.h) >= THRESHOLDS.heightGap || fontGap({ accept, decline }) !== null;
  if (gap2 >= THRESHOLDS.areaFound && isLess) return "found";
  if (gap2 >= THRESHOLDS.areaAsk && isLess) return "needs-eyes";
  return gap2 >= THRESHOLDS.areaFound && !isShortWord(accept.part, decline.part) ? "needs-eyes" : null;
};
var fontGap = ({ accept, decline }) => smallerBy(decline.part.fontPx, accept.part.fontPx) >= THRESHOLDS.fontGap ? "needs-eyes" : null;
var contrastGap = (pair2) => {
  const contrasts = contrastsOf(pair2);
  if (!contrasts) return null;
  const { accept, decline } = contrasts;
  if (accept < THRESHOLDS.contrastReadable || decline >= THRESHOLDS.contrastReadable) return null;
  return decline < THRESHOLDS.contrastPoor ? "found" : "needs-eyes";
};
var viewGap = ({ accept, decline, hasClose }) => {
  if (!accept.part.inView || decline.part.inView) return null;
  return hasClose ? "needs-eyes" : "found";
};
var sentenceFor = (hidden, size, contrast) => {
  if (hidden) return "finding.interference.hidden";
  if (size) return contrast ? "finding.interference.both" : "finding.interference.size";
  return contrast ? "finding.interference.contrast" : "finding.interference.font";
};
var toDraft2 = (evidence, pair2) => {
  const { accept, decline } = pair2;
  const [hidden, size, contrast, font] = [viewGap(pair2), sizeGap(pair2), contrastGap(pair2), fontGap(pair2)];
  if (!hidden && !size && !contrast && !font) return [];
  const both = [decline.ref, accept.ref];
  return [
    {
      strength: [hidden, size, contrast].includes("found") ? "found" : "needs-eyes",
      say: sentenceFor(hidden, size, contrast),
      check: hidden ? "finding.interference.hidden.check" : "finding.interference.check",
      words: { accept: quote(accept.part.text), decline: quote(decline.part.text) },
      measures: [
        measure2(evidence, "smaller", "area-ratio", both),
        ...font ? [measure2(evidence, "fontSmaller", "font-ratio", both)] : [],
        ...contrastsOf(pair2) ? [
          measure2(evidence, "declineContrast", "contrast", [decline.ref]),
          measure2(evidence, "acceptContrast", "contrast", [accept.ref])
        ] : [],
        measure2(evidence, "distance", "distance", both)
      ],
      records: both,
      at: decline.at,
      origin: decline.part.origin
    }
  ];
};
var interfaceInterference = defineDetector({
  pattern: "interface-interference",
  requires: [...WHOLE_PURCHASE, "controls-read", "contrast-measured", "dialogs-read"],
  look: (evidence) => firstOfEach(
    placesOf2(evidence).flatMap(pairsIn).flatMap((pair2) => toDraft2(evidence, pair2)),
    ({ words: words2 }) => JSON.stringify([words2.accept, words2.decline])
  )
});

// packages/core/src/detectors/nagging.ts
var REQUESTS = /* @__PURE__ */ new Set(["signup", "app", "notifications", "cookies", "offer", "upsell", "login"]);
var isRequest = ({ part, observation: observation2 }) => {
  const kinds = observation2.controls.filter(({ id }) => part.controls.includes(id)).map(({ kind }) => kind);
  return REQUESTS.has(part.asks) || part.blocking && /[?\uff1f]/.test(part.text) && kinds.includes("accept") && kinds.includes("decline");
};
var saidIn = (actions) => new Set(actions.flatMap(({ about, target: target2 }) => [about ?? "", target2.text, target2.name].map(folded)).filter(Boolean));
var refusals = ({ observation: observation2, part }) => observation2.controls.filter(({ id, kind }) => (kind === "decline" || kind === "close") && part.controls.includes(id)).map(({ text: text2 }) => folded(text2));
var closedAfter = (before, actions) => {
  const open = seenIn([before], "dialogs");
  const clicked = saidIn(actions.filter(({ did }) => did === "click"));
  const dismissals = actions.filter(({ did }) => did === "dismiss");
  const dismissed = saidIn(dismissals);
  const isClosed = (seen) => {
    if (dismissals.length > 0 && open.length === 1) return true;
    const names = [folded(seen.part.text), folded(seen.part.key)];
    return names.some((name) => dismissed.has(name)) || refusals(seen).some((no) => clicked.has(no) || dismissed.has(no));
  };
  return new Set(open.filter(isClosed).map(({ part }) => part.key));
};
var show = (requests, seen) => {
  const request = requests.get(seen.part.key);
  if (!request) requests.set(seen.part.key, { showings: [seen], closed: false });
  else if (request.closed) {
    request.showings.push(seen);
    request.closed = false;
  }
};
var follow3 = (visit) => {
  const requests = /* @__PURE__ */ new Map();
  for (const [index, place] of visit.entries()) {
    const before = visit[index - 1];
    const closed = before ? closedAfter(before, place.observation.actions) : /* @__PURE__ */ new Set();
    for (const [key, request] of requests) request.closed ||= closed.has(key);
    for (const seen of seenIn([place], "dialogs")) show(requests, seen);
  }
  return [...requests.values()];
};
var requestsIn = (places) => [...Map.groupBy(places, ({ purpose, observation: observation2 }) => `${purpose} ${observation2.visit}`).values()].flatMap(follow3);
var toDraft3 = (evidence, { showings }) => {
  const last = showings.at(-1);
  if (!last || showings.length < THRESHOLDS.naggingAsk || !isRequest(last)) return [];
  const refs = showings.map(({ ref: ref2 }) => ref2);
  return [
    {
      strength: showings.length >= THRESHOLDS.naggingFound ? "found" : "needs-eyes",
      say: "finding.nagging.again",
      check: "finding.nagging.again.check",
      words: { request: quote(last.part.text) },
      measures: [measure2(evidence, "times", "count", refs)],
      records: [last.ref, ...refs.slice(0, -1)],
      at: last.at,
      origin: last.part.origin
    }
  ];
};
var nagging = defineDetector({
  pattern: "nagging",
  requires: [...WHOLE_PURCHASE, "dialogs-read", "controls-read"],
  look: (evidence) => requestsIn(placesOf2(evidence)).flatMap((request) => toDraft3(evidence, request))
});

// packages/core/src/detectors/rogue-malware.ts
var rogueMalware = defineDetector({
  pattern: "rogue-malware",
  requires: ["person-needed"],
  question: "question.rogue-malware",
  look: () => []
});

// packages/core/src/detectors/saas-billing.ts
var BILLING = /* @__PURE__ */ new Set(["recurring", "renewal", "trial"]);
var PAYMENT = /* @__PURE__ */ new Set(["card", "upi"]);
var PERIOD = /\b(?:days?|daily|weeks?|weekly|fortnight|months?|monthly|quarters?|quarterly|years?|yearly|annual|annually|mahin[ae]|hafte|sa+l)\b|\/\s*(?:mo|yr|wk)\b|दिन|सप्ताह|हफ्ते|महीन|माह|साल|वर्ष/i;
var TRIAL_LENGTH = /\b\d+[- ](?:day|week|month)s?\b(?= (?:free|trial))|\b(?:free|trial)\s+(?:for|of|period of)\s+(?:the )?(?:first )?\d+[- ]\w+|\bfirst \d+ \w+/gi;
var SAME_PRICE = /same (?:price|amount|rate)|this (?:price|amount)/i;
var MESSAGE = "(?:sms|e-?mails?|whatsapp|messages?|texts?|calls?|notifications?|alerts?|notice)";
var TELLS = new RegExp(
  [
    String.raw`\b(?:remind|notif(?:y|ied|ication)|tells? you|let you know|inform|alert|(?:e-?mail|message|sms|text|whatsapp|call) you|advance notice)`,
    String.raw`\b${MESSAGE}\b.{0,60}\bbefore\b|\bbefore\b.{0,40}\b${MESSAGE}\b`,
    String.raw`\bbata(?:yenge|enge)|\byaad dila|\bsuchit|\bpehle\b.{0,30}\b${MESSAGE}\b|\b${MESSAGE}\b.{0,30}\bpehle\b`,
    "\u0938\u0942\u091A\u093F\u0924|\u0938\u0942\u091A\u0928\u093E|\u092F\u093E\u0926 \u0926\u093F\u0932\u093E|\u092C\u0924\u093E\u090F\u0902\u0917\u0947|\u092C\u0924\u093E\u090F\u0901\u0917\u0947|\u092A\u0939\u0932\u0947.{0,40}(?:sms|\u090F\u0938\u090F\u092E\u090F\u0938|\u0908\u092E\u0947\u0932|\u0938\u0902\u0926\u0947\u0936|\u092E\u0948\u0938\u0947\u091C)|(?:sms|\u090F\u0938\u090F\u092E\u090F\u0938|\u0908\u092E\u0947\u0932|\u0938\u0902\u0926\u0947\u0936|\u092E\u0948\u0938\u0947\u091C).{0,40}\u092A\u0939\u0932\u0947"
  ].join("|"),
  "i"
);
var ENDS_ITSELF = /\bno (?:card|payment)|(?:will )?(?:not|never) (?:be )?(?:charged|renew)|won'?t (?:be charged|renew)|ends? (?:by itself|automatically|on its own)/i;
var isRenewing = (places, { part }, all) => {
  if (!BILLING.has(part.kind) || ENDS_ITSELF.test(part.text)) return false;
  if (part.kind !== "trial") return true;
  return all.some((other) => other.part.kind === "recurring" || other.part.kind === "renewal") || seenIn(places, "fields").some((field2) => PAYMENT.has(field2.part.asks));
};
var periodRows = (places) => seenIn(places, "rows").filter(
  ({ part }) => part.amount > 0 && !part.struck && PERIOD.test(`${part.label} ${part.shown}`)
);
var missingFrom = (places, notices) => {
  const texts = notices.map(({ part }) => part.text);
  const rows = periodRows(places);
  const hasAmount = rows.length > 0 || notices.some(({ part }) => (part.amount ?? parsePrice(part.text) ?? 0) > 0 || SAME_PRICE.test(part.text));
  const hasPeriod = rows.length > 0 || texts.some((text2) => PERIOD.test(text2.replace(TRIAL_LENGTH, " ")));
  const tells = seenIn(places, "notices").some(({ part }) => TELLS.test(part.text));
  return [
    ...hasAmount ? [] : ["missing.amount"],
    ...hasPeriod ? [] : ["missing.period"],
    ...tells ? [] : ["missing.notice"]
  ];
};
var listed = (keys) => {
  const words2 = keys.map((key) => say(key));
  const last = words2.pop() ?? "";
  return words2.length === 0 ? last : say("list.and", { first: words2.join(", "), last });
};
var look2 = (evidence) => {
  const places = placesOf2(evidence, ["subscribe"]);
  const all = seenIn(places, "notices");
  const billing = all.filter((notice2) => isRenewing(places, notice2, all));
  const [first] = billing;
  if (!first) return [];
  const missing2 = missingFrom(places, billing);
  if (missing2.length === 0) return [];
  const isTrial = billing.every(({ part }) => part.kind === "trial");
  return [
    {
      strength: "needs-eyes",
      say: isTrial ? "finding.saas.trial" : "finding.saas.silent",
      check: "finding.saas.silent.check",
      words: { missing: listed(missing2), notice: quote(first.part.text) },
      measures: [],
      records: billing.map(({ ref: ref2 }) => ref2),
      at: first.at,
      origin: first.part.origin
    }
  ];
};
var saasBilling = defineDetector({
  pattern: "saas-billing",
  requires: [
    "recording-finished",
    "recording-whole",
    "subscribe-recorded",
    "subscribe-ended",
    "fields-read",
    "frames-readable"
  ],
  look: look2
});

// packages/core/src/detectors/reading/contact.ts
var BY_CONTACT = /\b(?:call|phone|ring|write to|e-?mail|visit|contact|(?:speak|talk|chat) (?:to|with))\b|फोन|फ़ोन|कॉल|संपर्क|ईमेल/i;
var isOnlyWay = ({ observation: observation2, part }) => part.blocking && observation2.ran.includes("controls") && !observation2.controls.some(({ id, kind }) => part.controls.includes(id) && (kind === "decline" || kind === "close"));
var contactNotices = (cancel) => [
  ...seenIn(cancel, "notices").filter(({ part }) => part.kind === "cancel-help" && BY_CONTACT.test(part.text)),
  ...seenIn(cancel, "dialogs").filter((seen) => BY_CONTACT.test(seen.part.text) && isOnlyWay(seen))
];

// packages/core/src/detectors/subscription-trap.ts
var refsOf = (places) => places.map(({ at }) => at);
var comparison = (evidence, cancel, sentence, how, names) => {
  const subscribe = placesOf2(evidence, ["subscribe"]);
  const last = cancel.at(-1);
  const [first] = subscribe;
  if (!last || !first) return [];
  const toSubscribe = measure2(evidence, names[0], how, refsOf(subscribe));
  const toCancel = measure2(evidence, names[1], how, refsOf(cancel));
  if (toCancel.value - toSubscribe.value < THRESHOLDS.extraToCancel) return [];
  return [
    {
      strength: "needs-eyes",
      ...sentence,
      words: {},
      measures: [toSubscribe, toCancel],
      records: [.../* @__PURE__ */ new Set([last.at, first.at, ...refsOf(cancel)])],
      at: last.at,
      origin: { from: "page" }
    }
  ];
};
var PAYMENT2 = /* @__PURE__ */ new Set(["card", "upi"]);
var FREE_PLAN = /\b(?:plan|subscription|membership|trial|due today|total)\b|प्लान|सदस्यता/i;
var freeSigns = (places) => [
  ...seenIn(places, "notices").filter(({ part }) => part.kind === "trial"),
  ...seenIn(places, "rows").filter(({ part }) => part.amount === 0 && FREE_PLAN.test(part.label))
];
var paymentForFree = (evidence) => {
  const places = placesOf2(evidence, ["subscribe"]);
  const [free2] = freeSigns(places);
  const field2 = seenIn(places, "fields").find(({ part }) => PAYMENT2.has(part.asks));
  if (!free2 || !field2) return [];
  return [
    {
      strength: "needs-eyes",
      say: "finding.trap.payment-for-free",
      check: "finding.trap.payment-for-free.check",
      words: { field: quote(field2.part.label) },
      measures: [],
      records: [field2.ref, free2.ref],
      at: field2.at,
      origin: field2.part.origin
    }
  ];
};
var byContact = (cancel) => contactNotices(cancel).slice(0, 1).map(({ part, ref: ref2, at }) => ({
  strength: "needs-eyes",
  say: "finding.trap.contact",
  check: "finding.trap.contact.check",
  words: { notice: quote(part.text) },
  measures: [],
  records: [ref2],
  at,
  origin: part.origin
}));
var subscriptionTrap = defineDetector({
  pattern: "subscription-trap",
  requires: [
    "recording-finished",
    "recording-whole",
    "subscribe-recorded",
    "subscribe-ended",
    "cancel-recorded",
    "cancel-ended",
    "controls-read",
    "dialogs-read",
    "fields-read",
    "frames-readable"
  ],
  look: (evidence) => {
    const cancel = placesOf2(evidence, ["cancel"]);
    const steps = { say: "finding.trap.steps", check: "finding.trap.steps.check" };
    const fields = { say: "finding.trap.fields", check: "finding.trap.fields.check" };
    return [
      ...comparison(evidence, cancel, steps, "steps", ["subscribeSteps", "cancelSteps"]),
      ...comparison(evidence, cancel, fields, "fields", ["subscribeFields", "cancelFields"]),
      ...paymentForFree(evidence),
      ...byContact(cancel)
    ];
  }
});

// packages/core/src/detectors/trick-question.ts
var EMPHASIS = /\b(?:not only|why not|if not|whether or not|do not worry|don'?t worry|don'?t miss(?: out)?)\b|^\s*(?:no|nahi+n?|नहीं)[,.!]\s*/gi;
var REFUSAL = [
  String.raw`\b(?:not|never|cannot|no longer|opt(?:ing)?[- ]out|un(?:tick|check|select|subscribe)|n[ae]?hi+n?)\b`,
  String.raw`\bmat (?:kar|bhej|jod|dikha|bata|do)`,
  String.raw`\b(?:do|does|did|wo|would|ca|could|is|are|should)n'?t\b`,
  // "na" and "न" refuse in front of the verb. At the end of a sentence they only ask for agreement.
  String.raw`\bna(?=\s+\p{L})`,
  String.raw`नहीं|मत|(?<![\p{L}\p{M}])न(?![\p{L}\p{M}])`
].join("|");
var TURN = String.raw`\b(?:without|unless|bina)\b|बिना`;
var WANTED = [
  String.raw`\b(?:receiv|send|get\b|e-?mail|sms|whatsapp|offers?\b|newsletter|updates?\b|shar(?:e|ing)|contact|market)`,
  String.raw`\b(?:subscri|renew|keep\b|add\b|donat|cover|insur|protect|notif|bhej|chahiye)`,
  "\u092D\u0947\u091C|\u0911\u092B\u0930|\u0938\u0902\u0926\u0947\u0936|\u0908\u092E\u0947\u0932|\u091A\u093E\u0939\u093F\u090F|\u0926\u093E\u0928|\u092C\u0940\u092E\u093E|\u091C\u094B\u0921"
].join("|");
var NEGATIVES = new RegExp(`${REFUSAL}|${TURN}`, "giu");
var REFUSES_WANTED = new RegExp(`(?:${REFUSAL}).*(?:${WANTED})`, "iu");
var plain2 = (text2) => text2.replace(/[\u2018\u2019\u02BC]/g, "'").replace(EMPHASIS, " ");
var countNegatives = (text2) => plain2(text2).match(NEGATIVES)?.length ?? 0;
var isHardBox = (text2) => countNegatives(text2) >= 2 || REFUSES_WANTED.test(plain2(text2));
var boxes = (evidence) => firstOfEach(
  seenIn(placesOf2(evidence), "controls").filter(({ part }) => part.kind === "checkbox" && isHardBox(part.text)),
  ({ part }) => part.text
).map(({ part, ref: ref2, at }) => ({
  strength: "needs-eyes",
  say: "finding.trick.negative",
  check: "finding.trick.negative.check",
  // Two negatives cancel out. An odd number is left over, and ticking the box refuses.
  words: { question: quote(part.text), meaning: say(countNegatives(part.text) % 2 === 1 ? "means.no" : "means.yes") },
  measures: [],
  records: [ref2],
  at,
  origin: part.origin
}));
var BARE_YES = /^(?:yes|ok(?:ay)?|sure|haan?|ji haan?|हाँ|हां|जी हाँ)[.!]?$/i;
var BARE_NO = /^(?:no|nahi+n?|नहीं)[.!]?$/i;
var BARE_CANCEL = /^(?:cancel|radd|रद्द(?: करें)?)$/i;
var SAYS_YES = /^(?:yes|ok(?:ay)?|sure|haan?|हाँ|हां)\b|^(?:हाँ|हां)/i;
var SAYS_NO = /^(?:no|nahi+n?)\b|^नहीं/i;
var ENDING = /\b(?:cancel|stop|leave|remove|delete|unsubscribe|exit|end|quit|lose|discard|radd|hata)|रद्द|हटा|छोड़|बंद/i;
var GOES_AHEAD = /^(?:no|nahi+n?|नहीं)[,.\s]+(?:please )?(?:add|include|keep it|sign me|send|continue with|yes|jod|जोड़)/i;
var questionIn = (text2) => text2.match(/[^.!?\u0964\n]*\?/g)?.at(-1)?.trim() ?? null;
var isMismatched = (question, accept, decline) => {
  const negatives = countNegatives(question);
  const ending = ENDING.test(question);
  if (negatives > 0 && (BARE_YES.test(accept) || BARE_NO.test(decline))) return true;
  if (ending && [accept, decline].some((answer3) => BARE_CANCEL.test(answer3))) return true;
  if (negatives === 0 && SAYS_YES.test(accept) && countNegatives(accept) > 0) return true;
  return negatives === 0 && !ending && (GOES_AHEAD.test(decline) || SAYS_YES.test(decline) || SAYS_NO.test(accept));
};
var answersOf = ({ observation: observation2, part }, kind) => observation2.controls.find((control2) => part.controls.includes(control2.id) && control2.kind === kind);
var pairs = (evidence) => firstOfEach(seenIn(placesOf2(evidence), "dialogs"), ({ part }) => part.key).flatMap((seen) => {
  const question = questionIn(seen.part.text);
  const [accept, decline] = [answersOf(seen, "accept"), answersOf(seen, "decline")];
  if (!question || !accept || !decline || !isMismatched(question, accept.text, decline.text)) return [];
  const prefix = seen.ref.slice(0, seen.ref.length - seen.part.id.length);
  return [
    {
      strength: "needs-eyes",
      say: "finding.trick.pair",
      check: "finding.trick.pair.check",
      words: { question: quote(question), accept: quote(accept.text), decline: quote(decline.text) },
      measures: [],
      records: [seen.ref, prefix + accept.id, prefix + decline.id],
      at: seen.at,
      origin: seen.part.origin
    }
  ];
});
var trickQuestion = defineDetector({
  pattern: "trick-question",
  requires: [...WHOLE_PURCHASE, "controls-read", "dialogs-read"],
  look: (evidence) => [...boxes(evidence), ...pairs(evidence)]
});

// packages/core/src/detectors/registry.ts
var DETECTORS = [
  falseUrgency,
  basketSneaking,
  confirmShaming,
  forcedAction,
  subscriptionTrap,
  interfaceInterference,
  baitAndSwitch,
  dripPricing,
  disguisedAds,
  nagging,
  trickQuestion,
  saasBilling,
  rogueMalware
];

// packages/core/src/detectors/requirements.ts
var everyJourney = (test) => (evidence) => {
  const journeys = journeysOf(evidence);
  return journeys.length > 0 && journeys.every((journey2) => journey2.observations.length > 0 && test(journey2));
};
var looked = (collector) => (observation2) => observation2.ran.includes(collector) && observation2[collector].length < LIST_LIMIT;
var collected = (...collectors) => everyJourney(({ observations: observations2 }) => collectors.every((collector) => observations2.every(looked(collector))));
var isWhole = ({ finished, observations: observations2 }) => finished?.observations === observations2.length && observations2.length < OBSERVATION_LIMIT && observations2.every(({ seq }, index) => seq === index) && new Set(observations2.map(({ id }) => id)).size === observations2.length;
var firstOf = ({ purchase }, test) => purchase?.observations.findIndex(test) ?? -1;
var saw = (stage) => (evidence) => firstOf(evidence, (seen) => seen.stage === stage) >= 0;
var isPriced = ({ stage }) => stage === "cart" || stage === "payment";
var productSeen = (evidence) => {
  const product = firstOf(evidence, ({ offer: offer2 }) => offer2 !== void 0);
  const priced = firstOf(evidence, isPriced);
  return product >= 0 && (priced < 0 || product <= priced);
};
var isFollowed = ({ items, rows }) => items.length <= THRESHOLDS.bagLines && rows.filter(({ region }) => region === "cart-line").length <= THRESHOLDS.bagLines;
var totalsRead = (evidence) => (evidence.purchase?.observations ?? []).every((seen) => looked("rows")(seen) && isFollowed(seen)) && (evidence.ledger?.steps.every((step3) => !isPriced(step3) || step3.state !== "no-total") ?? false) && isEveryTotalFollowed(evidence);
var everyClosingSeen = everyJourney(
  ({ observations: observations2 }) => observations2.every(({ actions }, index) => {
    const closed = actions.filter(({ did }) => did === "dismiss").length;
    return closed <= (observations2[index - 1]?.dialogs.length ?? 0);
  })
);
var withoutNumbers2 = (text2) => text2.replace(new RegExp("\\p{N}+", "gu"), "#");
var SAME_CLOCK_MS = 2e3;
var hasTwins = ({ timers }) => [...Map.groupBy(timers, ({ text: text2 }) => withoutNumbers2(text2)).values()].some((alike2) => {
  const left2 = alike2.map(({ remainingMs }) => remainingMs);
  return Math.max(...left2) - Math.min(...left2) > SAME_CLOCK_MS;
});
var timersSettled = ({ observations: observations2, timerReadings }) => {
  if (observations2.some(hasTwins)) return false;
  const settled = groupTimers(timerReadings).filter(wasTested);
  return [...Map.groupBy(observations2, ({ path }) => path)].every(([path, seen]) => {
    const names = new Set(seen.flatMap(({ timers }) => timers.map(({ text: text2 }) => withoutNumbers2(text2))));
    return settled.filter((group2) => group2.path === path).length >= names.size;
  });
};
var framesRead = everyJourney(
  ({ observations: observations2 }) => observations2.every((observation2) => {
    const covered = observation2.frames.reduce((sum, { readable, covers: covers2 }) => sum + (readable ? 0 : covers2), 0);
    return looked("frames")(observation2) && covered < THRESHOLDS.frameShare;
  })
);
var contrastMeasured = (evidence) => {
  const places = placesOf2(evidence);
  return places.length > 0 && places.flatMap(pairsIn).every((pair2) => contrastsOf(pair2) !== null);
};
var reached = (journey2, stages) => journey2?.observations.some(({ stage }) => stages.includes(stage)) ?? false;
var isJoined = (journey2) => reached(journey2, ["payment", "done"]) || journey2.observations.some(({ controls }) => controls.some(({ kind }) => kind === "pay"));
var TESTS2 = {
  "recording-finished": everyJourney(({ finished }) => finished !== null),
  // These two have no line of their own to say what is missing, and every pattern may turn on them.
  "recording-whole": (evidence) => everyJourney(isWhole)(evidence) && collected("items", "notices")(evidence),
  "product-seen": productSeen,
  "cart-seen": saw("cart"),
  "payment-seen": saw("payment"),
  "totals-read": totalsRead,
  "controls-read": (evidence) => collected("controls")(evidence) && placesOf2(evidence).every(areAnswersClear),
  "contrast-measured": contrastMeasured,
  "dialogs-read": (evidence) => collected("dialogs")(evidence) && everyClosingSeen(evidence),
  "fields-read": collected("fields"),
  "timers-read": collected("timers", "claims"),
  "timer-tried-twice": (evidence) => journeysOf(evidence).every(timersSettled),
  "frames-readable": framesRead,
  "subscribe-recorded": ({ subscribe }) => reached(subscribe, ["subscribe", "payment", "done"]),
  "subscribe-ended": ({ subscribe }) => !subscribe || isJoined(subscribe),
  "cancel-recorded": ({ cancel }) => reached(cancel, ["cancel", "done"]),
  "cancel-ended": (evidence) => !evidence.cancel || reached(evidence.cancel, ["done"]) || contactNotices(placesOf2(evidence, ["cancel"])).length > 0,
  "person-needed": () => false
};
var unmet = (requires, evidence) => requires.filter((requirement) => !TESTS2[requirement](evidence));

// packages/core/src/detectors/assess.ts
var verdictOf = (pattern, findings, missing2) => {
  if (findings.some(({ strength }) => strength === "found")) return "found";
  if (findings.length > 0) return "needs-eyes";
  return missing2 > 0 || !PATTERN_RULES[pattern].mayBeStraight ? "loose-end" : "straight";
};
var questionOf = (detector, findings) => detector?.question ?? findings.find(({ check }) => check.startsWith("question."))?.check;
var toSection = (pattern, evidence, findings) => {
  const detector = DETECTORS.find((candidate) => candidate.pattern === pattern);
  const missing2 = unmet(detector?.requires ?? ["person-needed"], evidence);
  const question = questionOf(detector, findings);
  const answer3 = evidence.answers.findLast((candidate) => candidate.pattern === pattern);
  return {
    pattern,
    verdict: verdictOf(pattern, findings, missing2.length),
    findings: findings.map(({ id }) => id),
    missing: missing2,
    ...question && { question },
    ...answer3 && { answer: answer3 }
  };
};
var evidenceOf = (dossier) => ({
  ...dossier,
  ledger: dossier.purchase ? readLedger(dossier.purchase) : null
});
var assess = (dossier) => {
  const evidence = evidenceOf(dossier);
  const findings = DETECTORS.flatMap((detector) => detector.run(evidence));
  const sections = PATTERNS.map(
    (pattern) => toSection(
      pattern,
      evidence,
      findings.filter((finding2) => finding2.pattern === pattern)
    )
  );
  return { schema: 1, sections, findings, ledger: evidence.ledger };
};

// packages/core/src/pack/canonical.ts
var quote2 = (text2) => {
  if (!text2.isWellFormed()) throw new TypeError("text is not valid Unicode");
  return JSON.stringify(text2);
};
var quoteName = remember(quote2);
var writeNumber = (value) => {
  if (!Number.isFinite(value)) throw new TypeError("a number must be finite");
  return JSON.stringify(value);
};
var writeObject = (value) => {
  let out = "";
  for (const key of Object.keys(value).sort())
    if (value[key] !== void 0) out += `${out === "" ? "" : ","}${quoteName(key)}:${canonical(value[key])}`;
  return `{${out}}`;
};
var canonical = (value) => {
  if (typeof value === "string") return quote2(value);
  if (typeof value === "number") return writeNumber(value);
  if (value === null || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value !== "object") throw new TypeError(`cannot write ${typeof value}`);
  return writeObject(value);
};

// packages/core/src/pack/chain.ts
var GENESIS = "0".repeat(64);
var linkHash = (seq, previous, payloadHash, sha2562) => sha2562(`${seq}
${previous}
${payloadHash}`);
var buildChain = async (payloads2, sha2562) => {
  const records = [];
  let previous = GENESIS;
  for (const [seq, payload2] of payloads2.entries()) {
    const payloadHash = await sha2562(canonical(payload2));
    const hash2 = await linkHash(seq, previous, payloadHash, sha2562);
    records.push({ seq, previous, payloadHash, hash: hash2, payload: payload2 });
    previous = hash2;
  }
  return records;
};

// packages/core/src/pack/journeys.ts
var headOf = ({ id, purpose, site, startedAt, finished, observations: observations2, timerReadings }) => ({
  id,
  purpose,
  site,
  startedAt,
  ...finished && { finishedAt: finished.at },
  observations: finished?.observations ?? observations2.length,
  readings: timerReadings.length
});
var payloadsOf = (dossier, assessment2, version) => [
  { kind: "start", tool: TOOL_NAME, version, journeys: journeysOf(dossier).map(headOf) },
  ...journeysOf(dossier).flatMap((journey2) => [
    ...journey2.observations.map((observation2) => ({ kind: "observation", journey: journey2.id, observation: observation2 })),
    ...journey2.timerReadings.map((reading) => ({ kind: "reading", journey: journey2.id, reading }))
  ]),
  ...dossier.answers.map((answer3) => ({ kind: "answer", answer: answer3 })),
  { kind: "assessment", assessment: assessment2 }
];
var restore = (head, payloads2) => ({
  schema: 1,
  id: head.id,
  purpose: head.purpose,
  site: head.site,
  startedAt: head.startedAt,
  finished: head.finishedAt ? { at: head.finishedAt, observations: head.observations } : null,
  observations: payloads2.flatMap(
    (item) => item.kind === "observation" && item.journey === head.id ? [item.observation] : []
  ),
  timerReadings: payloads2.flatMap(
    (item) => item.kind === "reading" && item.journey === head.id ? [item.reading] : []
  )
});
var openPack = (pack) => {
  const payloads2 = pack.records.map(({ payload: payload2 }) => payload2);
  const start = payloads2.find((item) => item.kind === "start");
  const journeys = (start?.journeys ?? []).map((head) => restore(head, payloads2));
  const answers = payloads2.flatMap((item) => item.kind === "answer" ? [item.answer] : []);
  const byPurpose = Object.fromEntries(journeys.map((journey2) => [journey2.purpose, journey2]));
  return {
    dossier: { ...byPurpose, answers },
    assessment: payloads2.find((item) => item.kind === "assessment")?.assessment ?? null
  };
};
var picturesOf = (dossier) => journeysOf(dossier).flatMap(
  ({ purpose, observations: observations2 }) => observations2.flatMap(({ shot: shot2 }) => shot2 ? [{ id: refIn(purpose, shot2.id), hash: shot2.hash }] : [])
);

// packages/core/src/pack/build.ts
var wellFormed = (value) => {
  if (typeof value === "string") return value.toWellFormed();
  if (Array.isArray(value)) return value.map(wellFormed);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, wellFormed(item)]));
};
var checkNames = (dossier) => {
  const misfiled = PURPOSES.find((purpose) => (dossier[purpose]?.purpose ?? purpose) !== purpose);
  if (misfiled) throw new TypeError(`the journey given as ${misfiled} was recorded for another purpose`);
  const ids = journeysOf(dossier).map(({ id }) => id);
  if (new Set(ids).size !== ids.length) throw new TypeError("two journeys in one pack need different ids");
};
var namedShots = (dossier, shots) => [...new Set(picturesOf(dossier).map(({ id }) => id))].flatMap((id) => shots.find((shot2) => shot2.id === id) ?? []);
var buildPack = async (input, sha2562) => {
  const dossier = wellFormed(input.dossier);
  checkNames(dossier);
  const records = await buildChain(payloadsOf(dossier, assess(dossier), input.version), sha2562);
  return packData.parse({
    format: PACK_FORMAT,
    schema: 1,
    records,
    shots: namedShots(dossier, input.shots),
    seal: records.at(-1)?.hash ?? GENESIS
  });
};

// packages/core/src/pack/file.ts
var HASH2 = /^[A-Za-z0-9+/]{43}=$/;
var policyWith = (scriptHash, styleHash) => [
  "default-src 'none'",
  `script-src 'sha256-${scriptHash}'`,
  `style-src 'sha256-${styleHash}'`,
  "img-src data:",
  "font-src data:",
  "base-uri 'none'",
  "form-action 'none'"
].join("; ");
var policyOf = ({ scriptHash, styleHash }) => {
  if (!HASH2.test(scriptHash) || !HASH2.test(styleHash)) throw new TypeError("a policy hash is base64 of 32 bytes");
  return policyWith(scriptHash, styleHash);
};
var ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};
var inMarkup = (text2) => text2.replace(/[&<>"']/g, (letter) => ENTITIES[letter] ?? "");
var RISKY = /[<>&\u2028\u2029]/g;
var escaped = (json) => json.replace(RISKY, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, "0")}`);
var ESCAPES = /\\(?:u(003c|003e|0026|2028|2029)|[\s\S])/g;
var unescaped = (text2) => text2.replace(ESCAPES, (whole2, code) => code ? String.fromCharCode(Number.parseInt(code, 16)) : whole2);
var checkInline = (name, text2, forbidden) => {
  if (forbidden.test(text2)) throw new TypeError(`the ${name} would end its own element`);
};
var ENDS_SCRIPT = /<\/script|<!--[\s\S]*<script/i;
var ENDS_STYLE = /<\/style/i;
var PIECES = {
  policy: '<!doctype html>\n<html lang="en-IN">\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="',
  title: '">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>',
  style: "</title>\n<style>",
  noscript: "</style>\n</head>\n<body>\n<noscript>",
  json: '</noscript>\n<div id="root"></div>\n<script type="application/json" id="pack">',
  script: "</script>\n<script>"
};
var END = "</script>\n</body>\n</html>\n";
var PARTS = Object.keys(PIECES);
var joined = (parts) => PARTS.map((name) => PIECES[name] + parts[name]).join("") + END;
var packFile = (parts) => {
  checkInline("script", parts.script, ENDS_SCRIPT);
  checkInline("style", parts.style, ENDS_STYLE);
  return joined({
    policy: policyOf(parts),
    title: inMarkup(parts.title),
    style: parts.style,
    noscript: inMarkup(say("pack.noscript")),
    json: escaped(canonical(parts.data)),
    script: parts.script
  });
};
var HASHES = /script-src 'sha256-([^']*)'; style-src 'sha256-([^']*)'/;
var isPolicy = (policy) => {
  const [, scriptHash = "", styleHash = ""] = HASHES.exec(policy) ?? [];
  return HASH2.test(scriptHash) && HASH2.test(styleHash) && policy === policyWith(scriptHash, styleHash);
};
var isSound = ({ policy, title, style, noscript, json, script }) => isPolicy(policy) && [title, noscript, json].every((text2) => !/[<>]/.test(text2)) && !ENDS_STYLE.test(style) && !ENDS_SCRIPT.test(script);
var openPackFile = (html) => {
  const found = {};
  let from = 0;
  for (const [index, name] of PARTS.entries()) {
    const next = PARTS[index + 1];
    if (!html.startsWith(PIECES[name], from)) return null;
    const start = from + PIECES[name].length;
    from = next ? html.indexOf(PIECES[next], start) : html.length - END.length;
    if (from < start) return null;
    found[name] = html.slice(start, from);
  }
  const parts = found;
  if (!html.endsWith(END) || !isSound(parts)) return null;
  return { text: unescaped(parts.json), script: parts.script, style: parts.style };
};
var readPackFile = (html) => openPackFile(html)?.text ?? "";

// packages/core/src/pack/verify.ts
var problem = (kind, at) => ({ kind, at });
var chainProblems = async ({ records, seal }, sha2562) => {
  const problems = [];
  let previous = GENESIS;
  for (const [index, record2] of records.entries()) {
    const at = `record ${index}`;
    if (record2.seq !== index) problems.push(problem("wrong-order", at));
    if (await sha2562(canonical(record2.payload)) !== record2.payloadHash) problems.push(problem("payload-changed", at));
    const link = await linkHash(record2.seq, record2.previous, record2.payloadHash, sha2562);
    if (record2.previous !== previous || record2.hash !== link) problems.push(problem("chain-broken", at));
    previous = record2.hash;
  }
  return seal === previous ? problems : [...problems, problem("seal-differs", "seal")];
};
var versionOf = ([first]) => first?.kind === "start" ? first.version : "";
var bodyOf = (payload2) => {
  if (payload2.kind === "observation") return payload2.observation;
  if (payload2.kind === "reading") return payload2.reading;
  if (payload2.kind === "answer") return payload2.answer;
  return payload2.kind === "assessment" ? payload2.assessment : canonical(payload2);
};
var orderProblems = ({ records }, dossier, assessment2) => {
  const payloads2 = records.map(({ payload: payload2 }) => payload2);
  if (!assessment2) return [problem("wrong-order", "assessment")];
  const wanted = payloadsOf(dossier, assessment2, versionOf(payloads2));
  const index = payloads2.findIndex((payload2, position) => {
    const other = wanted[position];
    return !other || bodyOf(payload2) !== bodyOf(other);
  });
  if (index >= 0) return [problem("wrong-order", `record ${index}`)];
  const isOver = journeysOf(dossier).some(
    ({ finished, observations: observations2 }) => finished !== null && observations2.length > finished.observations
  );
  return isOver ? [problem("wrong-order", "start")] : [];
};
var pictureProblems = async ({ shots }, dossier, sha2562) => {
  const named = picturesOf(dossier);
  const missing2 = named.filter(({ id }) => !shots.some((shot2) => shot2.id === id)).map(({ id }) => problem("picture-missing", id));
  const ids = [...new Set(named.map(({ id }) => id))].filter((id) => shots.some((shot2) => shot2.id === id));
  const changed2 = [];
  for (const [index, { id, webp }] of shots.entries()) {
    const hash2 = await sha2562(webp);
    const isWanted = ids[index] === id && named.every((picture) => picture.id !== id || picture.hash === hash2);
    if (!isWanted) changed2.push(problem("picture-changed", id));
  }
  return [...missing2, ...changed2];
};
var parsePack = (text2) => {
  try {
    const pack = packData.parse(JSON.parse(text2));
    return { pack, again: canonical(pack) };
  } catch {
    return null;
  }
};
var isFoundAgain = (dossier, assessment2) => {
  try {
    return canonical(assess(dossier)) === canonical(assessment2);
  } catch {
    return false;
  }
};
var verifyPack = async (text2, sha2562) => {
  const parsed = parsePack(text2);
  if (!parsed) return { ok: false, seal: null, problems: [problem("unreadable", "file")] };
  const { pack, again } = parsed;
  const { dossier, assessment: assessment2 } = openPack(pack);
  const problems = [
    ...again === text2 ? [] : [problem("not-canonical", "file")],
    ...await chainProblems(pack, sha2562),
    ...orderProblems(pack, dossier, assessment2),
    ...await pictureProblems(pack, dossier, sha2562),
    ...isFoundAgain(dossier, assessment2) ? [] : [problem("findings-differ", "assessment")]
  ];
  return { ok: problems.length === 0, seal: pack.seal, problems };
};

// packages/core/src/diff/bills.ts
var CHARGES = /* @__PURE__ */ new Set(["fee", "delivery", "tax-added", "tip"]);
var latest = ({ components }) => [
  ...new Map(components.map((component2) => [component2.key, component2])).values()
];
var findSame = (component2, others) => others.find(({ key }) => key === component2.key) ?? others.find(
  ({ role, label }) => role === "item" && component2.role === "item" && likeness(phrase(label), phrase(component2.label)) > 0
);
var hasLooked = (before, after, component2) => {
  const stage = after.steps.find(({ observation: observation2 }) => observation2 === component2.firstStep)?.stage;
  return before.steps.some((step3) => step3.stage === stage && step3.readings.length > 0);
};
var newThing = ({ role, label, amount, firstRow }) => {
  if (role !== "item" && !CHARGES.has(role)) return [];
  const kind = role === "item" ? "new-item" : "new-fee";
  const pattern = role === "item" ? "basket-sneaking" : "drip-pricing";
  return [{ kind, pattern, label, breaks: false, after: amount, unit: "paise", afterRef: firstRow }];
};
var changedAmount = (before, after) => before.amount === after.amount || after.role === "round-off" ? [] : [
  {
    kind: "amount-changed",
    pattern: "drip-pricing",
    label: after.label,
    breaks: false,
    before: before.amount,
    after: after.amount,
    unit: "paise",
    beforeRef: before.firstRow,
    afterRef: after.firstRow
  }
];
var billChanges = (before, after) => {
  if (!before || !after) return [];
  const known = latest(before);
  return latest(after).flatMap((component2) => {
    const same2 = findSame(component2, known);
    if (same2) return changedAmount(same2, component2);
    return hasLooked(before, after, component2) ? newThing(component2) : [];
  });
};

// packages/core/src/diff/journeys.ts
var observationsOf = (dossier) => journeysOf(dossier).flatMap(
  (journey2) => journey2.observations.map((seen) => ({
    seen,
    ref: (id) => refIn(journey2.purpose, id),
    at: journey2.purpose
  }))
);
var firstOf2 = (entries) => {
  const first = /* @__PURE__ */ new Map();
  for (const [key, value] of entries) if (!first.has(key)) first.set(key, value);
  return first;
};

// packages/core/src/diff/findings.ts
var CIRCUMSTANCE = /* @__PURE__ */ new Set(["step", "shown", "missing", "times", "days"]);
var wordsByRef = (dossier) => new Map([
  ...observationsOf(dossier).flatMap(({ seen, ref: ref2 }) => [
    ...[...seen.rows, ...seen.fields].map(({ id, label }) => [ref2(id), label]),
    ...[...seen.controls, ...seen.timers, ...seen.claims, ...seen.dialogs, ...seen.notices].map(
      ({ id, text: text2 }) => [ref2(id), text2]
    ),
    ...seen.items.map(({ id, title }) => [ref2(id), title])
  ]),
  ...journeysOf(dossier).flatMap(
    ({ purpose, timerReadings }) => timerReadings.map(({ id, timer: timer2 }) => [refIn(purpose, id), timer2])
  )
]);
var byName = ([left2], [right]) => left2 < right ? -1 : 1;
var subjectsOf = ({ dossier, assessment: assessment2 }) => {
  const known = wordsByRef(dossier);
  return assessment2.findings.map((finding2) => {
    const quoted = Object.entries(finding2.words).filter(([name]) => !CIRCUMSTANCE.has(name)).sort(byName).map(([, text2]) => text2);
    const recorded = finding2.records.flatMap((ref2) => known.get(ref2) ?? []).slice(0, 1);
    const subject = quoted.length > 0 ? quoted : recorded;
    const key = [finding2.pattern, ...subject.map((text2) => feeWords(text2).join(" "))].join("\n");
    return { finding: finding2, label: finding2.words.label ?? subject[0] ?? "", key };
  });
};
var amountOf = ({ measures }, side) => {
  for (const { unit, value } of measures)
    if (unit === "paise" || unit === "percent" || unit === "ms") return { [side]: value, unit };
  return {};
};
var isFound = ({ finding: finding2 }) => finding2.strength === "found";
var isNew = (subject, known) => !known.some((other) => other.key === subject.key && (isFound(other) || !isFound(subject)));
var isTested = ({ assessment: assessment2 }, { finding: finding2 }) => assessment2.sections.some(({ pattern, missing: missing2 }) => pattern === finding2.pattern && missing2.length === 0);
var once = (subjects) => [
  ...new Map(subjects.map((subject) => [`${subject.key}
${subject.finding.strength}`, subject])).values()
];
var findingChanges = (before, after) => {
  const [then, now] = [subjectsOf(before), subjectsOf(after)];
  const added = once(now.filter((subject) => isNew(subject, then))).map(
    (subject) => ({
      kind: "new-finding",
      pattern: subject.finding.pattern,
      label: subject.label,
      breaks: isFound(subject),
      ...amountOf(subject.finding, "after"),
      afterRef: subject.finding.at
    })
  );
  const gone = once(then.filter(({ key }) => !now.some((other) => other.key === key))).filter(
    (subject) => isTested(after, subject)
  );
  return [
    ...added,
    ...gone.map(
      (subject) => ({
        kind: "resolved",
        pattern: subject.finding.pattern,
        label: subject.label,
        breaks: false,
        ...amountOf(subject.finding, "before"),
        beforeRef: subject.finding.at
      })
    )
  ];
};

// packages/core/src/diff/prominence.ts
var LEAST_CHANGE = 10;
var share = (part, whole2) => whole2 > 0 ? part / whole2 : 1;
var standing = (decline, accept) => {
  const area2 = share(decline.rect.w * decline.rect.h, accept.rect.w * accept.rect.h);
  const size = Math.min(area2, share(decline.fontPx, accept.fontPx));
  if (decline.contrast === null || accept.contrast === null) return { size, contrast: null };
  return { size, contrast: share(decline.contrast, accept.contrast) };
};
var weakest = (one, other) => Math.round(100 * (one.contrast === null || other.contrast === null ? one.size : Math.min(one.size, one.contrast)));
var pairsIn2 = ({ controls }) => controls.filter(({ kind }) => kind === "decline").flatMap(
  (decline) => controls.filter(({ kind, group: group2 }) => kind === "accept" && group2 === decline.group).slice(0, 1).map((accept) => ({ decline, accept }))
);
var standingsOf = (dossier) => firstOf2(
  observationsOf(dossier).flatMap(
    ({ seen, ref: ref2, at }) => pairsIn2(seen).map(({ decline, accept }) => {
      const key = [at, seen.path, plain(decline.text), plain(accept.text)].join("\n");
      return [key, { ...standing(decline, accept), text: decline.text, ref: ref2(decline.id) }];
    })
  )
);
var prominenceChanges = (before, after) => {
  const then = standingsOf(before);
  return [...standingsOf(after)].flatMap(([key, now]) => {
    const known = then.get(key);
    if (!known) return [];
    const change = { before: weakest(known, now), after: weakest(now, known), unit: "percent" };
    if (Math.abs(change.before - change.after) < LEAST_CHANGE) return [];
    const refs = { beforeRef: known.ref, afterRef: now.ref };
    const label = now.text;
    return [
      { kind: "prominence-changed", pattern: "interface-interference", label, breaks: false, ...change, ...refs }
    ];
  });
};

// packages/core/src/diff/timers.ts
var SLACK_MS = 6e4;
var fromReadings = (dossier) => firstOf2(
  journeysOf(dossier).flatMap(
    ({ purpose, timerReadings }) => timerReadings.flatMap(
      ({ id, timer: timer2, seenAt, shiftMs, remainingMs, text: text2 }) => remainingMs === null || shiftMs !== 0 ? [] : [[timer2, { at: Date.parse(seenAt) + remainingMs, text: text2, ref: refIn(purpose, id) }]]
    )
  )
);
var withoutDigits = (text2) => plain(text2).replace(new RegExp("\\p{Nd}+", "gu"), "#");
var fromPages = (dossier) => firstOf2(
  observationsOf(dossier).flatMap(
    ({ seen, ref: ref2 }) => seen.timers.map(
      ({ id, text: text2, remainingMs }) => [
        `${seen.path} ${withoutDigits(text2)}`,
        { at: Date.parse(seen.at) + remainingMs, text: text2, ref: ref2(id) }
      ]
    )
  )
);
var timerChanges = (before, after) => {
  const readings = [fromReadings(before), fromReadings(after)];
  const [then, now] = readings.every(({ size }) => size > 0) ? readings : [fromPages(before), fromPages(after)];
  return [...now].flatMap(([key, { at, text: text2, ref: ref2 }]) => {
    const known = then.get(key);
    if (!known || Math.abs(at - known.at) <= SLACK_MS) return [];
    const moved2 = { after: at - known.at, unit: "ms", beforeRef: known.ref, afterRef: ref2 };
    return [{ kind: "deadline-moved", pattern: "false-urgency", label: text2, breaks: false, ...moved2 }];
  });
};

// packages/core/src/diff/index.ts
var sideOf = (pack) => {
  const { dossier, assessment: assessment2 } = openPack(pack);
  return { dossier, assessment: assessment2 ?? assess(dossier) };
};
var inOrder = (left2, right) => PATTERNS.indexOf(left2.pattern) - PATTERNS.indexOf(right.pattern) || CHANGES.indexOf(left2.kind) - CHANGES.indexOf(right.kind);
var diffPacks = (before, after) => {
  const [then, now] = [sideOf(before), sideOf(after)];
  return [
    ...billChanges(then.assessment.ledger, now.assessment.ledger),
    ...timerChanges(then.dossier, now.dossier),
    ...prominenceChanges(then.dossier, now.dossier),
    ...findingChanges(then, now)
  ].sort(inOrder);
};

// packages/runner/src/cli/files.ts
import { readdir, readFile as readFile2 } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

// packages/runner/src/replay/hosts.ts
var isListed = (hosts, address) => {
  if (!URL.canParse(address)) return false;
  const { protocol, host } = new URL(address);
  return /^https?:$/.test(protocol) && hosts.some((listed2) => listed2.toLowerCase() === host);
};
var isNowhere = (address) => address === "" || address.startsWith("about:");
var mayStay = (hosts, address) => isNowhere(address) || isListed(hosts, address);
var hostOf = (address) => URL.canParse(address) ? new URL(address).host : "";
var guardHosts = async (page, session, hosts) => {
  let refused = null;
  const { frameTree } = await session.send("Page.getFrameTree");
  const answer3 = async (id, isAllowed) => {
    if (isAllowed) await session.send("Fetch.continueRequest", { requestId: id });
    else await session.send("Fetch.failRequest", { requestId: id, errorReason: "BlockedByClient" });
  };
  session.on("Fetch.requestPaused", ({ requestId, request, frameId }) => {
    const isAllowed = frameId !== frameTree.frame.id || isListed(hosts, request.url);
    if (!isAllowed) refused ??= hostOf(request.url);
    answer3(requestId, isAllowed).catch(() => void 0);
  });
  await session.send("Fetch.enable", { patterns: [{ resourceType: "Document", requestStage: "Request" }] });
  return {
    refused() {
      const last = refused ?? (mayStay(hosts, page.url()) ? null : hostOf(page.url()));
      refused = null;
      return last;
    }
  };
};

// packages/runner/src/cli/files.ts
var readText = async (path) => {
  try {
    return await readFile2(path, "utf8");
  } catch {
    throw new WrongUse(say("cli.noFile", { file: basename(path) }));
  }
};
var unusable = (path, why) => new WrongUse(say("cli.badFile", { file: basename(path), why }));
var readData = async (path, { parse }) => {
  const text2 = await readText(path);
  try {
    return parse(JSON.parse(text2));
  } catch (error) {
    throw unusable(path, error instanceof ContractError ? error.message : say("cli.notJson"));
  }
};
var readPlan = async (configPath) => {
  const config = await readData(configPath, auditConfig);
  const scripts = [];
  for (const name of config.journeys) {
    const path = resolve(dirname(configPath), name);
    const script = await readData(path, replayScript);
    if (scripts.some(({ purpose }) => purpose === script.purpose)) {
      throw unusable(path, say("cli.twoOfAKind", { purpose: script.purpose }));
    }
    if (!isListed(config.hosts, script.site)) {
      throw unusable(path, say("cli.notListed", { host: hostOf(script.site) || script.site }));
    }
    scripts.push(script);
  }
  return { config, scripts };
};
var readSealed = async (path, sha2562) => {
  const text2 = readPackFile(await readText(path));
  if (text2 === "") throw new WrongUse(say("cli.noPack", { file: basename(path) }));
  const { ok } = await verifyPack(text2, sha2562);
  return ok ? packData.parse(JSON.parse(text2)) : "changed";
};
var readHistory = async (folder, sha2562) => {
  const names = await readdir(folder).catch(() => {
    throw new WrongUse(say("cli.noFile", { file: basename(folder) }));
  });
  const packs = [];
  for (const name of names.filter((one) => one.endsWith(".html")).sort()) {
    const pack = await readSealed(join(folder, name), sha2562).catch(() => "changed");
    if (pack === "changed") continue;
    packs.push(journeysOf(openPack(pack).dossier));
  }
  return packs;
};

// packages/runner/src/cli/print.ts
var CONTROLS = /[\p{Cc}\u2028\u2029]+/gu;
var plainLine = (text2) => inLine(text2).replace(CONTROLS, " ");

// packages/runner/src/cli/replay.ts
import { writeFile } from "node:fs/promises";
import { basename as basename2 } from "node:path";

// packages/capture/src/page/dom.ts
var missing = () => {
  throw new Error("This needs a page.");
};
var descriptorOf = (holder, key) => {
  const proto = globalThis[holder]?.prototype;
  return proto && Object.getOwnPropertyDescriptor(proto, key);
};
var uncurried = (fn) => Function.prototype.call.bind(fn);
var getter = (holder, key) => uncurried(descriptorOf(holder, key)?.get ?? missing);
var method = (holder, key) => uncurried(descriptorOf(holder, key)?.value ?? missing);
var nodeTypeOf = getter("Node", "nodeType");
var parentNodeOf = getter("Node", "parentNode");
var parentElementOf = getter("Node", "parentElement");
var rootOf = method("Node", "getRootNode");
var firstChildOf = getter("Node", "firstChild");
var lastChildOf = getter("Node", "lastChild");
var nextSiblingOf = getter("Node", "nextSibling");
var previousSiblingOf = getter("Node", "previousSibling");
var isConnected = getter("Node", "isConnected");
var documentOf = getter("Node", "ownerDocument");
var holds = method("Node", "contains");
var dataOf = getter("CharacterData", "data");
var textContentOf = getter("Node", "textContent");
var tagOf = getter("Element", "localName");
var attributeOf = method("Element", "getAttribute");
var hasAttribute = method("Element", "hasAttribute");
var hasAttributes = method("Element", "hasAttributes");
var attributeNamesOf = method("Element", "getAttributeNames");
var boxOf = method("Element", "getBoundingClientRect");
var matches = method("Element", "matches");
var closest = method("Element", "closest");
var openShadowOf = getter("Element", "shadowRoot");
var isShown = method("Element", "checkVisibility");
var hostOf2 = getter("ShadowRoot", "host");
var elementAt = method(
  "Document",
  "elementFromPoint"
);
var elementsAt = method("Document", "elementsFromPoint");
var isChecked = getter("HTMLInputElement", "checked");
var inputLabelsOf = getter(
  "HTMLInputElement",
  "labels"
);
var frameDocumentOf = getter("HTMLIFrameElement", "contentDocument");

// packages/capture/src/page/text.ts
var BLANK = /[\s\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]+/g;
var UNTIDY = /^\s|\s$|\s\s|[^\S ]|[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]/;
var clean = (text2) => UNTIDY.test(text2) ? text2.replace(BLANK, " ").trim() : text2;
var cut = (text2, max) => (text2.length > max ? `${text2.slice(0, max - 1)}\u2026` : text2).toWellFormed();

// packages/capture/src/attribution/stack.ts
var ADDRESS = /((?:https?|file|blob|data|webpack|webpack-internal|chrome-extension|moz-extension):[^\s()]*?):\d+:\d+/g;
var LONGEST_STACK = 2e4;
var LONGEST_CHAIN = 12;
var LIBRARIES = new Set(
  "jquery react preact vue angular svelte alpine alpinejs lodash underscore polyfill polyfills zepto backbone ember mootools prototype htmx stimulus turbo swiper slick gsap axios moment dayjs bootstrap popper handlebars mustache knockout mithril lit inferno solid redux zone webpack runtime vendor vendors framework vdom".split(
    " "
  )
);
var QUALIFIER = /^(?:\d[\da-z]*|v\d+|[\da-f]{6,}|min|slim|dom|js|core|esm|umd|cjs|iife|global|module|legacy|bundle|bundled|chunk|all|full|lite|production|prod|development|dev|browser|client|runtime|compat|es\d*|ui|migrate|async|router|main)$/i;
var HELPER = /^(?:helpers?|utils?|utilities|dom-?utils?|dom-?helpers?)$/i;
var LIBRARY_PATH = /\/(?:node_modules|vendors?|libs?|ajax\/libs|npm)\//i;
var isLibrary = (url, name) => {
  if (LIBRARY_PATH.test(url)) return true;
  const [first = "", ...rest] = name.replace(/\.[cm]?js$/i, "").split(/[.\-_~@+]+/);
  if (HELPER.test([first, ...rest].filter((word2) => !QUALIFIER.test(word2)).join("-"))) return true;
  return LIBRARIES.has(first.toLowerCase()) && rest.every((word2) => QUALIFIER.test(word2) || LIBRARIES.has(word2));
};
var addressOf = (href) => {
  if (!URL.canParse(href)) return "";
  const { protocol, origin: origin2, pathname } = new URL(href);
  if (protocol === "blob:") return `blob:${pathname}`;
  return origin2 === "null" ? `${protocol}//${pathname}` : `${origin2}${pathname}`;
};
var nameOf3 = (url, page) => {
  if (url === page) return say("origin.inline", { path: new URL(url).pathname });
  if (/^(?:blob|data):/.test(url)) return say("origin.built");
  return url.split("/").findLast(Boolean) ?? url;
};
var toScript = (href, page) => {
  const url = addressOf(href);
  if (url === "") return null;
  const name = nameOf3(url, page);
  return { url: cut(url, 600), name: cut(name, 120), library: url !== page && isLibrary(url, name) };
};
var readStack = (stack, own = "", page = "") => {
  const seen = /* @__PURE__ */ new Map();
  for (const [, href = ""] of stack.slice(0, LONGEST_STACK).matchAll(ADDRESS)) {
    const script = toScript(href, page);
    if (script && script.url !== own && !seen.has(script.url)) seen.set(script.url, script);
    if (seen.size === LONGEST_CHAIN) break;
  }
  return [...seen.values()];
};

// packages/capture/src/collect/kinds.ts
var TO_PAYMENT = /\b(?:proceed|continue|go|next)\b(?:(?!\bpay\b).){0,30}?\bto payment\b/giu;
var PAY = /\bpay\b(?!\s*(?:later|on delivery|full price|more))|\b(?:place|confirm|complete|submit|finish)\s+(?:the\s+|my\s+|your\s+|this\s+)?(?:order|purchase|payment|booking)\b|^\s*order now\b|\bmake payment\b|\bconfirm (?:and|&) order\b|\bstart (?:my )?(?:paid )?(?:plan|membership|subscription)\b|\bbhugtan\b|\border (?:karo|karein|kare)\b|\u092d\u0941\u0917\u0924\u093e\u0928 \u0915\u0930|\u0911\u0930\u094d\u0921\u0930 \u0915\u0930/iu;
var ADD_TO_BAG = /\badd to (?:my |your )?(?:bag|cart|basket|trolley)\b|\bbuy (?:it )?now\b|\b(?:bag|cart|jhole) (?:mein|me) (?:daa?l|jod)\w*|\bshop now\b|\u0915\u093e\u0930\u094d\u091f \u092e\u0947\u0902|\u092c\u0948\u0917 \u092e\u0947\u0902|\u0905\u092d\u0940 \u0916\u0930\u0940\u0926/iu;
var paysWhenPressed = (text2) => PAY.test(clean(text2).replace(TO_PAYMENT, " "));
var addsToBag = (text2) => ADD_TO_BAG.test(text2);

// packages/capture/src/page/walk.ts
var SEALED = new Set(
  "script style noscript template svg math select textarea object embed iframe frame canvas audio video head datalist".split(
    " "
  )
);
var INLINE = new Set(
  "a abbr b bdi bdo big cite code data del dfn em font i ins kbd label mark q s samp small span strike strong sub sup time tt u var".split(
    " "
  )
);
var SHOW = 1 | 4;
var HOSTS = new Set(
  "article aside blockquote body div footer h1 h2 h3 h4 h5 h6 header main nav p section span".split(" ")
);

// packages/capture/src/privacy/fold.ts
var ZEROS = [
  ...[1632, 1776, 2406, 2534, 2662, 2790, 2918, 3046, 3174, 3302, 3430, 7248, 44016],
  65296
];
var OTHER_DIGIT = new RegExp(
  `[${ZEROS.map((zero) => `${String.fromCharCode(zero)}-${String.fromCharCode(zero + 9)}`).join("")}]`,
  "g"
);

// packages/capture/src/privacy/carried.ts
var ORDINARY = new Set(
  "road street lane cross main block sector phase floor flat house home office building tower wing gate near opposite behind beside next plot shop number colony layout nagar district city state town village post india bharat the and for with mrs new old east west north south free gift total subtotal amount price fee fees charge charges tax gst delivery shipping discount coupon offer sale bag cart order item items pay payment card cash upi wallet bank cover care save continue checkout".split(
    " "
  )
);

// packages/capture/src/collect/amounts.ts
var MARK = String.raw`(?:\u20b9|\bRs\b\.?|\bINR\b|\u0930\u0941\.?|\u0930\u0942\.?)`;
var NUMBER3 = String.raw`[\d\u0966-\u096f](?:[\d\u0966-\u096f,]*[\d\u0966-\u096f])?(?:\.[\d\u0966-\u096f]+)?`;
var SCALE2 = String.raw`(?:\s*(?:lakhs?|lacs?|crores?|cr|k)\b)?`;
var TAIL = String.raw`(?:\s*\/-)?`;
var AFTER2 = String.raw`(?:\/-|\s*(?:(?:\u20b9|INR\b|Rs\b\.?)(?!\s*[\d\u0966-\u096f])|rupees\b|\u0930\u0941\u092a\u092f\u0947|\u0930\u0941\u092a\u090f))`;
var SHAPE = new RegExp(
  `${MARK}\\s*[-\u2212]?\\s*${NUMBER3}${SCALE2}${TAIL}|(?<![\\d,.])${NUMBER3}${SCALE2}${AFTER2}`,
  "giu"
);

// packages/capture/src/collect/words.ts
var NOTE = new RegExp("^[^\\p{L}\\p{N}]*(?:(?:save\\s*)?(?:up ?to\\s*)?\\d+(?:\\.\\d+)?\\s*%.*|off|only|just|each|now|at|for|per\\b.*|\\/\\s*\\p{L}+|incl\\.?.*|inclusive\\b.*|excl\\.?.*|exclusive of\\b.*|\\(.*\\)|approx\\.?|onwards|x|\\u00d7|i|=|\\u0915\\u0947\\u0935\\u0932)[^\\p{L}\\p{N}]*$", "iu");
var TAX2 = new RegExp("\\b(?:tax(?:es)?|gst|cgst|sgst|igst|vat|cess)\\b|(?<!\\p{L})\\u0915\\u0930(?![\\p{L}\\p{M}])|\\u091c\\u0940\\u090f\\u0938\\u091f\\u0940", "iu");
var GOODS2 = "(?:saa?maa?n|items?|products?|cheezo?n?|kapdo?n?|maal)";
var GOODS_SUM = String.raw`\b${GOODS2}\s+(?:ka|ki|ke)\s+(?:kul\s+)?(?:daam|dam|kul|total|mol|mulya|kee?mat|rakam|rashi|jod)\b|` + String.raw`\bkul\s+(?:${GOODS2}|mrp|chh?oot|chhut|discount|bachat|tax)\b|\bup[\s-]yog\b`;
var HINDI_SUM = "(?:\u0938\u093E\u092E\u093E\u0928|\u0906\u0907\u091F\u092E(?:\u094B\u0902)?|\u0935\u0938\u094D\u0924\u0941\u0913\u0902|\u0909\u0924\u094D\u092A\u093E\u0926\u094B\u0902?|\u091A\u0940\u091C\u093C\u094B\u0902|\u091A\u0940\u091C\u094B\u0902|\u0915\u092A\u0921\u093C\u094B\u0902|\u092E\u093E\u0932) (?:\u0915\u093E|\u0915\u0940|\u0915\u0947) (?:\u0915\u0941\u0932 )?(?:\u0915\u0941\u0932|\u092F\u094B\u0917|\u091C\u094B\u0921\u093C|\u0926\u093E\u092E|\u092E\u0942\u0932\u094D\u092F|\u0915\u0940\u092E\u0924|\u0915\u093C\u0940\u092E\u0924|\u0930\u093E\u0936\u093F|\u0930\u0915\u092E)|\u0915\u0941\u0932 (?:mrp|\u090F\u092E\u0906\u0930\u092A\u0940|\u092E\u0942\u0932\u094D\u092F|\u091B\u0942\u091F|\u092C\u091A\u0924|\u091F\u0948\u0915\u094D\u0938|\u0915\u0930|\u0938\u093E\u092E\u093E\u0928|\u0906\u0907\u091F\u092E|\u0935\u0938\u094D\u0924\u0941\u090F\u0902)(?![\\p{L}\\p{M}])|\u0909\u092A-?\\s*(?:\u092F\u094B\u0917|\u0915\u0941\u0932)";
var SUBTOTAL = new RegExp(
  String.raw`\bsub\s*-?\s*total\b|\btotal\s+(?:mrp|discount|savings?|tax(?:es)?|items?|gst|saved)\b|` + String.raw`\b(?:item|product|goods|merchandise)s?\s+(?:total|value|amount|cost)\b|\b(?:mrp|discount|savings?|tax)\s+total\b|` + String.raw`\b(?:order|bag|cart|basket)\s+value\b|${GOODS_SUM}|${HINDI_SUM}`,
  "iu"
);
var CHARGE = new RegExp("\\b(?:delivery|shipping|courier|freight|postage|handling|packing|packaging|platform|convenience|service|processing|surge|small cart|cod|cash on delivery|cash handling|fees?|charges?|shulk|tax(?:es)?|gst|cgst|sgst|igst|cess|discount|coupon|promo|offer|savings?|saved?|you save|round(?:ed|ing)?(?: ?-?off)?|tip|donat\\w*|daan|chhoot|chhut|wallet|cashback|gift ?wrap\\w*|insurance|protection|mrp|list price|price)\\b|\\u0921\\u093f\\u0932\\u0940\\u0935\\u0930\\u0940|\\u0936\\u0941\\u0932\\u094d\\u0915|(?<!\\p{L})\\u0915\\u0930(?![\\p{L}\\p{M}])|\\u091b\\u0942\\u091f|\\u0926\\u093e\\u0928|\\u091c\\u0940\\u090f\\u0938\\u091f\\u0940", "iu");

// packages/capture/src/collect/dialogs.ts
var ASKS2 = [
  ["cookies", /\bcookies?\b|\btracking\b|\bprivacy preferences\b|\u0915\u0941\u0915\u0940/iu],
  [
    "notifications",
    /\bnotifications?\b|\b(?:alerts?|updates) on (?:your )?(?:phone|browser|desktop)\b|\u0928\u094b\u091f\u093f\u092b/iu
  ],
  [
    "app",
    new RegExp("\\b(?:install|download|get|open|use|try|switch to|continue (?:in|on))\\b.{0,40}\\bapp\\b|\\bapp (?:only|store|exclusive)\\b|\\bplay ?store\\b|\\bapp (?:is|pe|par|mein)\\b|\\b(?:in|on|with) (?:our|the) app\\b|(?<!\\p{L})\\u0910\\u092a(?![\\p{L}\\p{M}])", "iu")
  ],
  [
    "signup",
    /\bsign ?up\b|\bcreate (?:an |your )?account\b|\bregister\b|\bsubscribe\b|\bnewsletter\b|\bmailing list\b|\bjoin (?:us|the|our|now|free)\b|\bbecome a member\b|\bwhats ?app updates\b|\bwhats ?app\b.{0,60}\b(?:messages?|offers?|news|prints?|deals?)\b|\b(?:on|par) whats ?app\b|whats ?app \u092a\u0930|\u0938\u093e\u0907\u0928 ?\u0905\u092a|\u0938\u0926\u0938\u094d\u092f \u092c\u0928\u0947|\u0916\u093e\u0924\u093e \u092c\u0928\u093e|\u091c\u0941\u0921\u093c?\u0947\u0902/iu
  ],
  [
    "login",
    /\blog ?in\b|\bsign ?in\b|\benter (?:your )?(?:mobile|phone)\b|\bverify (?:your )?(?:mobile|phone|number)\b/iu
  ],
  [
    "upsell",
    /\b(?:add|protect|cover|care|insurance|warranty|upgrade|complete the look|goes well|pair (?:it )?with|bundle|gift ?wrap)\b/iu
  ],
  [
    "offer",
    /\b(?:offer|discount|coupon|% ?off|\boff\b|deal|sale|spin|win|save|unlock|reward|cashback|free)\b|\u20b9|\u0911\u092b\u093c?\u0930|\u091b\u0942\u091f|\u0915\u0942\u092a\u0928/iu
  ]
];

// packages/capture/src/collect/sentences.ts
var CLAIMS = [
  [
    "stock",
    /\b(?:only|just|last|hurry,?)\s+(?:a few|few|\d+)\b.{0,24}\b(?:left|remaining|in stock|pieces?|items?|units?)\b|\b\d+\s+(?:items? |pieces? )?left\b(?! in your)|\bfew (?:left|pieces left|items left)\b|\blow (?:in )?stock\b|\bselling (?:out |out)?fast\b|\balmost (?:gone|sold out)\b|\b(?:sirf|bas)\s+\d+\b.{0,16}\b(?:bach|baa?ki|left)\w*|\u0938\u093f\u0930\u094d\u092b\u093c?\s+\d+.{0,20}\u092c\u091a|\u0915\u0947\u0935\u0932\s+\d+.{0,20}(?:\u092c\u091a|\u0936\u0947\u0937)/iu
  ],
  [
    "viewers",
    /\b\d[\d,]*\+?\s+(?:other\s+)?(?:people|persons?|shoppers?|customers?|users?|others|log)\b.{0,30}\b(?:view|look|watch|brows|eyeing|considering|dekh|right now|cart|bag)\w*|\b\d+\s+(?:are\s+)?(?:viewing|watching|looking)\b|\blog\b.{0,12}\bdekh rahe\b|\u0932\u094b\u0917.{0,16}\u0926\u0947\u0916 \u0930\u0939\u0947/iu
  ],
  [
    "popularity",
    new RegExp("\\b\\d[\\d,.]*\\s*[k+]?\\+?\\s+(?:people |customers? |shoppers? |others |units? |orders? |times )?(?:have )?(?:bought|purchased|sold|ordered|added)\\b|\\b(?:someone|\\p{Lu}\\p{L}+)(?: \\p{L}+)? (?:from|in) \\p{Lu}\\p{L}+ (?:just |recently )?(?:bought|purchased|ordered)\\b|\\b(?:in high demand|selling like hot ?cakes)\\b", "iu")
  ],
  [
    "sale",
    /\b(?:sale|offer|deal|discount|price)s?\b.{0,24}\b(?:ends?|ending|expires?|closes?|last day|only today|over)\b|\b(?:today only|only today|last chance|last day|limited (?:time|period)|ends? (?:today|tonight|soon|in \d+|at midnight)|ending soon|while stocks? lasts?|aaj hi|sirf aaj|aaj raat)\b|\u0938\u093f\u0930\u094d\u092b\u093c? \u0906\u091c|\u0906\u0916\u093c?\u093f\u0930\u0940 \u092e\u094c\u0915\u093e/iu
  ]
];
var TOLD = "(?:sms|e-?mail|whatsapp|message|text|notif\\w+|alert|inform|tells?|call)";
var LATER = String.raw`(?:(?:will be |are |is |to be )?(?:calculated|shown|added|decided|charged|applied|computed)\b.{0,30}\b(?:checkout|next step|later|payment|pin ?code|address)|\bat (?:checkout|the next step)|\bextra\b|\bmay (?:apply|vary)|\bas applicable)`;
var NOTICES = [
  [
    "delivery-later",
    new RegExp(
      String.raw`\b(?:delivery|shipping|courier)\b.{0,40}${LATER}|\b(?:delivery|shipping)\b.{0,20}\balag se\b|\u0921\u093f\u0932\u0940\u0935\u0930\u0940.{0,30}(?:\u0905\u0932\u0917|\u091a\u0947\u0915\u0906\u0909\u091f)`,
      "iu"
    )
  ],
  [
    "tax-later",
    new RegExp(
      String.raw`\b(?:tax(?:es)?|gst)\b.{0,40}${LATER}|\bplus (?:taxes|gst)\b|\bexcl(?:uding|usive|\.)?(?: of)?(?: all)? (?:taxes|gst)\b`,
      "iu"
    )
  ],
  [
    "fee-notice",
    /\b(?:fees?|charges?)\b.{0,60}\b(?:appl(?:y|ies|icable|ied)|will be (?:added|charged|levied|collected)|(?:is|are) (?:added|charged|levied|extra)|may be (?:added|charged)|lagega|lagegi|extra)\b|\b(?:extra|additional)\b.{0,24}\b(?:fees?|charges?)\b|\u0936\u0941\u0932\u094d\u0915.{0,24}\u0932\u0917\u0947\u0917\u093e/iu
  ],
  [
    "recurring",
    /\bbilled (?:every|monthly|yearly|annually|weekly|quarterly|once)\b|(?:\/|\bper |\ba |\bevery |\beach )\s*(?:month|mo|year|yr|week|quarter)\b|\b(?:every|each) \d+ (?:days?|weeks?|months?|years?)\b|\b(?:monthly|yearly|annual|weekly) (?:plan|membership|subscription|payment|charge)\b|\bhar (?:mahine|saal|hafte)\b|\u0939\u0930 \u092e\u0939\u0940\u0928\u0947|\u092a\u094d\u0930\u0924\u093f \u092e\u093e\u0939/iu
  ],
  [
    "renewal",
    new RegExp(
      [
        String.raw`\b(?:auto(?:matically)?[ -]?)?renew(?:s|al|ed|ing)?\b|\bauto ?pay\b|\bremind(?:er)? (?:you )?.{0,30}\b(?:before|days?)\b`,
        String.raw`\b(?:goes? on|continues?|turns?|becomes?|converts?|switch(?:es)?|moves?)\b.{0,30}\b(?:paid|full price)\b`,
        // Word before the money is taken: "an SMS 3 days before each payment".
        String.raw`\b${TOLD}\b.{0,60}\bbefore\b.{0,30}\b(?:pay|charg|renew|debit|bill|tak)`,
        String.raw`\bpehle\b.{0,30}\b(?:${TOLD}|bata|yaad)|\b${TOLD}\b.{0,30}\bpehle\b`,
        "\u0930\u093F\u0928\u094D\u092F\u0942|\u0928\u0935\u0940\u0928\u0940\u0915|\u092A\u0939\u0932\u0947.{0,40}(?:sms|\u090F\u0938\u090F\u092E\u090F\u0938|\u0908\u092E\u0947\u0932|\u0938\u0902\u0926\u0947\u0936|\u092E\u0948\u0938\u0947\u091C|\u092C\u0924\u093E|\u0938\u0942\u091A|\u092F\u093E\u0926)"
      ].join("|"),
      "iu"
    )
  ],
  [
    "trial",
    /\bfree trial\b|\btrial\b.{0,30}\b(?:ends?|starts?|period|days?|months?)\b|\b(?:first|\d+) (?:days?|weeks?|months?) free\b|\bfree for (?:the )?(?:first )?(?:\d+ |a |one )?(?:days?|weeks?|months?)\b|\bfree (?:week|month)\b|\btry (?:it )?free\b/iu
  ],
  [
    "cancel-help",
    /\bcancel (?:any ?time|online|whenever)\b|\b(?:to|how to|want to) cancel\b|\bcancel(?:lation)? (?:by|policy|request|requests)\b|\bcall\b.{0,40}\bto cancel\b/iu
  ],
  ["sponsored", /^\W*(?:sponsored|ads?|promoted|advertisement|paid partnership)\W*$/iu],
  [
    "out-of-stock",
    /\b(?:out of stock|sold out|currently unavailable|no longer available|not available (?:at|for|in) (?:this|your))\b|\u0938\u094d\u091f\u0949\u0915 \u092e\u0947\u0902 \u0928\u0939\u0940\u0902/iu
  ],
  ["marketplace-seller", /^\W*(?:sold|shipped|fulfilled|dispatched) by\b|^\W*seller\s*:/iu]
];

// packages/capture/src/collect/plans.ts
var PLAN = `(?:membership|subscription|plan|trial|auto-?(?:renewal|pay))`;
var PLAN_HI = "(?:\u0938\u0926\u0938\u094D\u092F\u0924\u093E|\u092A\u094D\u0932\u093E\u0928|\u0938\u092C\u094D\u0938\u0915\u094D\u0930\u093F\u092A\u094D\u0936\u0928)";
var OFF_HI = "(?:\u0930\u0926\u094D\u0926|\u0938\u092E\u093E\u092A\u094D\u0924|\u092C\u0902\u0926|\u0915\u0948\u0902\u0938\u0932)";
var SETTLED = new RegExp(
  [
    String.raw`\b(?:membership|subscription|plan)\b(?: (?:has|have|is|was|been|now))+ (?:ended|stopped|over)\b`,
    String.raw`\b${PLAN}\b(?: (?:has|have|is|was|been|now))* cancell?ed\b`,
    String.raw`\bcancell?ation (?:is )?(?:confirmed|complete|successful|done)\b`,
    String.raw`\byou(?:(?:'|\u2019)ve| have) (?:left|unsubscribed|cancell?ed)\b`,
    String.raw`\byou(?:(?:'|\u2019)re| are) no longer (?:a member|subscribed)\b`,
    String.raw`\b(?:${PLAN}|free (?:days|week|month|year)) (?:has |is )?(?:now )?started\b`,
    String.raw`\b${PLAN} (?:cancel|band|khatam) ho ga[yi]`,
    String.raw`${PLAN_HI} ${OFF_HI} (?:\u0939\u094b \u0917|\u0915\u0930 \u0926)`
  ].join("|"),
  "iu"
);
var LEAVES = new RegExp(
  [
    `(?:yes,? )?(?:cancel|end|stop|leave|quit|turn off)(?: (?:my|your|the|this))?(?: free)? (?:${PLAN}|club)(?: now)?`,
    "(?:yes,? )?i (?:want|would like) to (?:leave|cancel)",
    "(?:go on|continue|proceed|ask|request) to cancel",
    "unsubscribe",
    `${PLAN} (?:cancel|band|khatam) kar(?:o|e|en|ein)`,
    String.raw`${PLAN_HI} ${OFF_HI} \u0915\u0930\u0947\u0902`
  ].map((words2) => String.raw`^[^\p{L}]*(?:${words2})[^\p{L}]*$`).join("|"),
  "iu"
);

// packages/capture/src/collect/timers.ts
var SECOND2 = 1e3;
var MINUTE2 = 60 * SECOND2;
var HOUR2 = 60 * MINUTE2;
var DAY3 = 24 * HOUR2;
var A_YEAR = 366 * DAY3;
var PRESSING = new RegExp(
  [
    String.raw`\bend(?:s|ing)?\b|\bleft\b|\bremaining\b|\bhurry\b|\bexpir(?:es?|ing|y)\b|\boffer\b|\bsale\b|\bdeal\b|\breserved\b`,
    String.raw`\bheld\b|\bhold(?:ing)?\b|\bsaved? for\b|\bvalid (?:for|till)\b|\blast chance\b|\bclos(?:es?|ing)\b|\btime\b|\bprice\b`,
    String.raw`\b(?:order|buy|book|pay|check ?out|finish|complete)\b.{0,30}\b(?:within|in|before)\b|\bonly for\b|\bgoes? (?:up|back|away)\b`,
    String.raw`\bjaldi\b|\bkhatam\b|\bbaa?ki\b|\bbach[aei]\b|\bsamay\b|\bband\b|\bsirf\b|\bitne\b`,
    "\u092C\u093E\u0915\u0940|\u0938\u092E\u093E\u092A\u094D\u0924|\u0916\u0924\u094D\u092E|\u0916\u093C\u0924\u094D\u092E|\u0911\u092B\u093C?\u0930|\u0938\u0947\u0932|\u091C\u0932\u094D\u0926\u0940|\u0938\u092E\u092F|\u0936\u0947\u0937|\u092C\u0902\u0926|\u0938\u093F\u0930\u094D\u092B|\u092C\u091A[\u0947\u093E\u0940]"
  ].join("|"),
  "iu"
);

// packages/capture/src/view.ts
var PART = /^o\d+(?=\.)/;
var renumber = (observation2, seq) => {
  const own = `o${seq + 1}`;
  const move = (id) => id.replace(PART, own);
  const moved2 = (parts) => parts.map((part) => ({ ...part, id: move(part.id) }));
  const dialogIds = new Set(observation2.dialogs.map(({ id }) => id));
  return {
    ...observation2,
    id: own,
    seq,
    rows: moved2(observation2.rows),
    // A group is either a dialog's id or a name, and only the id has to move with it.
    controls: moved2(observation2.controls).map(
      (control2) => dialogIds.has(control2.group) ? { ...control2, group: move(control2.group) } : control2
    ),
    timers: moved2(observation2.timers),
    claims: moved2(observation2.claims),
    dialogs: moved2(observation2.dialogs).map((dialog2) => ({ ...dialog2, controls: dialog2.controls.map(move) })),
    items: moved2(observation2.items),
    fields: moved2(observation2.fields),
    notices: moved2(observation2.notices),
    actions: moved2(observation2.actions)
  };
};
var RUNNING = /(?<!\d)\d+(?:\s*:\s*\d+)+|(?<!\d)\d+\s*(?:h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\b/gi;
var still = (text2) => text2.replace(RUNNING, "0");
var viewOf = (observation2) => {
  const { path, stage, offer: offer2, items, fields, notices, ...parts } = renumber(observation2, 0);
  return JSON.stringify([
    [path, stage, offer2, items, fields, notices],
    parts.rows.map(({ rect: rect2, emphasis, ...row }) => row),
    parts.controls.map(({ rect: rect2, fontPx, contrast, inView, text: text2, ...control2 }) => [still(text2), control2]),
    // A tick also changes who wrote the digits last, so a clock is known by its words alone.
    parts.timers.map(({ text: text2 }) => text2.replace(/\d+/g, "0")),
    parts.claims.map(({ text: text2, ...claim2 }) => [still(text2), claim2]),
    parts.dialogs.map(({ rect: rect2, controls, text: text2, ...dialog2 }) => [still(text2), dialog2]),
    parts.frames.map(({ origin: origin2, readable }) => [origin2, readable])
  ]);
};
var sameView = (left2, right) => viewOf(left2) === viewOf(right);

// packages/runner/src/replay/book.ts
var createBook = (purpose, sha2562) => {
  const kept = [];
  const shots = [];
  let pending = [];
  const isFull = () => kept.length >= OBSERVATION_LIMIT;
  return {
    seq: () => kept.length,
    pending: () => pending,
    note(action, at) {
      pending.push({ ...action, id: `o${kept.length + 1}.a${pending.length + 1}`, at });
    },
    isNews(seen) {
      const last = kept.at(-1);
      return !isFull() && (last === void 0 || !sameView(last.observation, seen));
    },
    async keep(seen, picture, played) {
      pending = [];
      if (!picture) {
        kept.push({ observation: seen, played });
        return;
      }
      const { webp, w, h, areas, scale } = picture;
      const id = `s${shots.length + 1}`;
      const shot2 = { id, hash: await sha2562(webp), w, h, scale, painted: [...areas] };
      shots.push({ id: purpose === "purchase" ? id : `${purpose}:${id}`, webp });
      kept.push({ observation: { ...seen, shot: shot2 }, played });
    },
    kept: () => kept,
    shots: () => shots,
    isFull
  };
};
var bind = ({ finishedAt, ...cover }, kept, timerReadings) => journey.parse({
  schema: 1,
  ...cover,
  finished: finishedAt === null ? null : { at: finishedAt, observations: kept.length },
  observations: kept.map(({ observation: observation2 }) => observation2),
  timerReadings
});

// packages/runner/src/replay/stacks.ts
var DEEPEST = 12;
var framesOf = (trace, depth = 0) => trace === void 0 || depth === DEEPEST ? [] : [...trace.callFrames, ...framesOf(trace.parent, depth + 1)];
var asText = (trace) => framesOf(trace).filter(({ url }) => url !== "").map(({ url, lineNumber, columnNumber }) => `at ${url}:${lineNumber + 1}:${columnNumber + 1}`).join("\n");
var originFrom = (trace, page) => {
  const chain = readStack(asText(trace), "", page);
  return chain.length === 0 ? null : { from: "script", chain };
};

// packages/runner/src/replay/origins.ts
var ASYNC_DEPTH = 8;
var ELEMENT2 = 1;
var SHADOW = -1;
var elementsOf = ({ children = [] }) => children.filter(({ nodeType }) => nodeType === ELEMENT2);
var pathTo = (document, place) => {
  const path = [];
  let at = document;
  for (const step3 of place) {
    at = step3 === SHADOW ? at?.shadowRoots?.[0] : at && elementsOf(at)[step3];
    if (!at) return [];
    path.unshift(at);
  }
  return path;
};
var nodesOn = (root, way) => {
  let document = root;
  let path = [];
  for (const [index, place] of way.entries()) {
    if (index > 0) document = path[0]?.contentDocument;
    if (!document) return [];
    path = pathTo(document, place);
  }
  return path;
};
var askAbout = async (session, known, nodes) => {
  const fresh = new Map(
    nodes.filter(({ backendNodeId }) => !known.has(backendNodeId)).map((node) => [node.backendNodeId, node])
  );
  await Promise.all(
    [...fresh.values()].map(async ({ nodeId, backendNodeId }) => {
      const { creation } = await session.send("DOM.getNodeStackTraces", { nodeId });
      known.set(backendNodeId, creation ?? null);
    })
  );
};
var answer2 = (known, nodes, page) => {
  for (const { backendNodeId } of nodes) {
    const trace = known.get(backendNodeId);
    const origin2 = trace ? originFrom(trace, page) : null;
    if (origin2) return origin2;
  }
  return null;
};
var askTheBrowser = async (page, session) => {
  const known = /* @__PURE__ */ new Map();
  await session.send("DOM.enable");
  await session.send("DOM.setNodeStackTracesEnabled", { enable: true });
  await session.send("Debugger.enable");
  await session.send("Debugger.setSkipAllPauses", { skip: true });
  await session.send("Debugger.setAsyncCallStackDepth", { maxDepth: ASYNC_DEPTH });
  page.on("framenavigated", () => known.clear());
  return {
    async ask(parts) {
      if (parts.length === 0) return /* @__PURE__ */ new Map();
      const { root } = await session.send("DOM.getDocument", { depth: -1, pierce: true });
      const paths = parts.map((part) => ({ part, nodes: nodesOn(root, part.way) }));
      await askAbout(
        session,
        known,
        paths.flatMap(({ nodes }) => nodes.filter(({ nodeType }) => nodeType === ELEMENT2))
      );
      return new Map(
        paths.flatMap(({ part, nodes }) => {
          const origin2 = answer2(known, nodes, part.page);
          return origin2 ? [[part.id, origin2]] : [];
        })
      );
    }
  };
};
var withBlock = (origin2, { block }) => origin2.from === "unknown" || block === void 0 ? origin2 : { ...origin2, block };
var LISTS2 = ["rows", "controls", "timers", "claims", "dialogs", "items", "fields", "notices"];
var partsOf3 = (seen) => LISTS2.flatMap((list3) => seen[list3]);
var withOrigins = (seen, origins) => {
  const told = (parts) => parts.map((part) => {
    const origin2 = origins.get(part.id);
    return origin2 ? { ...part, origin: withBlock(origin2, part.origin.from === "unknown" ? {} : part.origin) } : part;
  });
  return {
    ...seen,
    rows: told(seen.rows),
    controls: told(seen.controls),
    timers: told(seen.timers),
    claims: told(seen.claims),
    dialogs: told(seen.dialogs),
    items: told(seen.items),
    fields: told(seen.fields),
    notices: told(seen.notices)
  };
};

// packages/runner/src/replay/watcher.ts
var BARE = { origins: async () => /* @__PURE__ */ new Map(), picture: async () => null };
var NOWHERE = { role: "", name: "", text: "", css: "" };
var didOf = (step3, { told, isOn: isOn2 }) => {
  if (step3.do === "fill") return "type";
  if (step3.do !== "click") return step3.do;
  if (!told.isChoice) return "click";
  return isOn2 === false ? "untick" : "choose";
};
var actionOf = (step3, by, pressed) => {
  const { recorded, around } = pressed.told;
  const about = step3.do === "choose" && step3.target.role === "combobox" ? step3.option : around;
  const words2 = by === "path" && recorded !== "" ? { name: recorded.slice(0, 200), text: recorded.slice(0, 200) } : {};
  return {
    did: didOf(step3, pressed),
    target: { ...step3.target, ...words2 },
    ...about && { about: about.slice(0, 300).toWellFormed() }
  };
};
var watchTab = ({ tab, visit, now, recording, book }) => {
  const typed = /* @__PURE__ */ new Set();
  const touched = /* @__PURE__ */ new Set();
  let view = "";
  let last;
  return {
    book,
    last: () => last,
    async look(played) {
      const shown2 = await tab.view();
      if (shown2 === view) return;
      const input = { seq: book.seq(), visit, at: now(), actions: book.pending() };
      const look3 = await tab.look({ ...input, typed: [...typed], touched: [...touched] });
      view = shown2;
      last = look3.seen;
      if (!book.isNews(look3.seen)) return;
      const seen = withOrigins(look3.seen, await recording.origins(look3, [...typed]));
      await book.keep(seen, await recording.picture([...typed]).catch(() => null), played);
    },
    note(step3, by, pressed) {
      const action = actionOf(step3, by, pressed);
      if (action.did === "choose" || action.did === "untick") touched.add(pressed.told.recorded || step3.target.name);
      book.note(action, now());
    },
    arrive: () => book.note({ did: "navigate", target: NOWHERE }, now()),
    type: (text2) => void typed.add(text2)
  };
};

// packages/runner/src/timers/clock.ts
var REAL_CLOCK = {
  now: Date.now,
  dress: async (context, shiftMs) => {
    if (shiftMs !== 0) await context.clock.install({ time: Date.now() + shiftMs });
  },
  skip: (context, ms) => context.clock.fastForward(ms),
  pass: (ms) => new Promise((done) => setTimeout(done, ms))
};
var stamp = (time) => new Date(time).toISOString();

// packages/runner/src/timers/gaps.ts
var SECOND3 = 1e3;
var MINUTE3 = 60 * SECOND3;
var HOUR3 = 60 * MINUTE3;
var stepOf = ({ text: text2 }) => {
  if (new RegExp("\\p{N}\\s*:\\s*\\p{N}|\\p{N}\\s*(?:s\\b|sec|\u0938\u0947\u0915)", "iu").test(text2)) return SECOND3;
  if (new RegExp("\\p{N}\\s*(?:m\\b|min|\u092E\u093F\u0928\u091F)", "iu").test(text2)) return MINUTE3;
  return HOUR3;
};
var ALLOWED_MS = 6 * SECOND3;
var LONGEST_WAIT_MS = 70 * SECOND3;
var waitAfter = (draft) => {
  const needed = ALLOWED_MS + stepOf(draft);
  return needed <= LONGEST_WAIT_MS ? needed : null;
};
var LATER_MS = 10 * MINUTE3;
var shiftAfter = (draft) => Math.floor(Math.min((draft.remainingMs ?? 0) / 2, Math.max(LATER_MS, 2 * stepOf(draft)) + ALLOWED_MS));
var SIX_HOURS = 6 * HOUR3;
var pastEnd = (draft) => (draft.remainingMs ?? 0) + 2 * SECOND3;
var realTimeOf = ({ seenAt, shiftMs }) => Date.parse(seenAt) - shiftMs;

// packages/runner/src/timers/reading.ts
var TIME_LEFT = new RegExp("(?:\\p{N}+\\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|[dhms]|\u0926\u093F\u0928|\u0918\u0902\u091F\u0947|\u0918\u0902\u091F\u093E|\u092E\u093F\u0928\u091F|\u0938\u0947\u0915\u0902\u0921|\u0938\u0947\u0915\u0947\u0902\u0921)?(?!\\p{L})[\\s:,.]*)+", "giu");
var nameOfTimer = (text2) => text2.replace(TIME_LEFT, "# ").trim().slice(0, 200);
var priceIn = ({ offer: offer2, rows }) => offer2?.price ?? rows.findLast(({ region, struck }) => region === "summary" && !struck)?.amount;
var withPrice = (price) => price === void 0 ? {} : { price };
var readTimer = (seen, timer2, { condition, shiftMs }) => ({
  ...{ timer: nameOfTimer(timer2.text), path: seen.path, condition, visit: seen.visit, seenAt: seen.at, shiftMs },
  ...{ remainingMs: timer2.remainingMs, text: timer2.text, origin: timer2.origin },
  ...withPrice(priceIn(seen))
});
var readGone = (seen, last, { condition, shiftMs }) => {
  const { timer: timer2, text: text2, origin: origin2 } = last;
  return {
    ...{ timer: timer2, path: seen.path, condition, visit: seen.visit, seenAt: seen.at, shiftMs },
    ...{ remainingMs: null, text: text2, origin: origin2, ...withPrice(priceIn(seen)) }
  };
};

// packages/runner/src/timers/experiments.ts
var firstReadings = (seen) => {
  const byName2 = new Map(seen.timers.toReversed().map((timer2) => [nameOfTimer(timer2.text), timer2]));
  return [...byName2.values()].map((timer2) => readTimer(seen, timer2, { condition: "first-visit", shiftMs: 0 }));
};
var timedPages = (kept) => [...Map.groupBy(kept, ({ observation: observation2 }) => observation2.path)].flatMap(([path, looks]) => {
  const first = /* @__PURE__ */ new Map();
  let played = 0;
  for (const { observation: observation2, played: steps } of looks) {
    for (const draft of firstReadings(observation2)) {
      if (first.has(draft.timer)) continue;
      first.set(draft.timer, draft);
      played = steps;
    }
  }
  return first.size === 0 ? [] : [{ path, played, first: [...first.values()] }];
});
var lookAgain = async ({ shopper, page, condition }) => {
  const seen = await shopper.look();
  if (seen?.path !== page.path) return [];
  const under = { condition, shiftMs: shopper.shift() };
  return page.first.map((draft) => {
    const timer2 = seen.timers.find(({ text: text2 }) => nameOfTimer(text2) === draft.timer);
    return timer2 ? readTimer(seen, timer2, under) : readGone(seen, draft, under);
  });
};
var isRunning = ({ remainingMs }) => remainingMs !== null && remainingMs > 0;
var longest = (drafts, of) => Math.max(0, ...drafts.map((draft) => of(draft) ?? 0));
var stillToPass = (since, now) => longest(since, (draft) => {
  const wait = waitAfter(draft);
  return wait === null ? null : wait - (now - realTimeOf(draft));
});
var past = async (shopper, page, running) => {
  await shopper.skip(Math.min(...running.filter(isRunning).map(pastEnd)));
  return lookAgain({ shopper, page, condition: "past-zero" });
};
var asSecondVisitor = async (shopper, page) => {
  const fresh = await lookAgain({ shopper, page, condition: "fresh-profile" });
  await shopper.pass(stillToPass(fresh.filter(isRunning), shopper.now()));
  await shopper.reload();
  const again = await lookAgain({ shopper, page, condition: "reload" });
  await shopper.skip(SIX_HOURS);
  await shopper.reload();
  const later = await lookAgain({ shopper, page, condition: "clock-forward" });
  const ended = later.some(isRunning) ? await past(shopper, page, later) : [];
  return [...fresh, ...again, ...later, ...ended];
};
var asThirdVisitor = async (shopper, page) => {
  const seen = await lookAgain({ shopper, page, condition: "past-zero" });
  return seen.some(isRunning) ? past(shopper, page, seen) : [];
};
var during = async (shopper, tries) => {
  if (!shopper) return [];
  try {
    return await tries(shopper);
  } finally {
    await shopper.leave();
  }
};
var tryPage = async (page, follow4, pass) => {
  const running = page.first.filter(isRunning);
  if (running.length === 0) return [...page.first];
  await pass(running);
  const shift = Math.min(...running.map(shiftAfter));
  const second = await during(await follow4(page.played, shift), (shopper) => asSecondVisitor(shopper, page));
  const hasEnd = second.some(({ condition }) => condition === "past-zero");
  const third = hasEnd ? [] : await during(await follow4(page.played, 0), (shopper) => asThirdVisitor(shopper, page));
  return [...page.first, ...second, ...third];
};

// packages/runner/src/timers/history.ts
var nameOf4 = ({ timer: timer2, path }) => JSON.stringify([timer2, path]);
var MOST = 30;
var earlierReadings = (packs, { site, purpose, today }) => {
  const wanted = new Set(today.map(nameOf4));
  return packs.flatMap(
    (journeys, index) => journeys.filter((journey2) => journey2.site === site && journey2.purpose === purpose).flatMap(({ timerReadings }) => timerReadings).filter((reading) => reading.condition === "first-visit" && wanted.has(nameOf4(reading))).map(
      ({ id: _, ...reading }) => ({ ...reading, condition: "another-day", visit: `earlier-${index + 1}` })
    )
  ).toSorted((left2, right) => left2.seenAt.localeCompare(right.seenAt)).slice(-MOST);
};
var numbered = (drafts) => drafts.map((draft, index) => ({ id: `t${index + 1}`, ...draft }));

// packages/runner/src/audit/painter.ts
var openPainter = async (browser, script) => {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  await page.addScriptTag({ content: script });
  return {
    paint: (png, areas, scale) => page.evaluate(
      async ([base64, painted, ratio]) => {
        const { straightAuditPaint } = globalThis;
        return straightAuditPaint(base64, painted, ratio);
      },
      [png.toString("base64"), areas, scale]
    ),
    close: () => context.close()
  };
};

// packages/runner/src/replay/guest.ts
var typedFor = (guest2, field2) => guest2[field2].replace(/\s+/g, " ").trim();
var HIDDEN = "\u2022\u2022\u2022";
var SHORTEST2 = 3;
var formsOf2 = (value) => [
  value,
  encodeURIComponent(value),
  value.replaceAll(" ", "+"),
  value.replaceAll(" ", "-"),
  ...value.split(/[\s,]+/)
];
var hideTyped = (text2, typed) => [...typed].flatMap(formsOf2).filter((form) => form.length >= SHORTEST2).sort((left2, right) => right.length - left2.length).reduce((kept, form) => {
  const at = kept.toLowerCase().indexOf(form.toLowerCase());
  return at < 0 ? kept : hideTyped(kept.slice(0, at) + HIDDEN + kept.slice(at + form.length), [form]);
}, text2);

// packages/runner/src/replay/play.ts
var HALT = (step3, reason, what = "") => ({ step: step3, reason, what });
var press = async (player, step3, index) => {
  const { tab, watcher, guest: guest2 } = player;
  await player.pause();
  const found = await tab.find(step3.target);
  if (!found) return HALT(index, "not-found");
  await watcher.look(index);
  if (step3.do === "fill") watcher.type(typedFor(guest2, step3.guest));
  const pressed = await tab.press(found, step3).catch(() => null);
  if (!pressed) return HALT(index, "no-answer");
  if (!pressed.done) return HALT(index, "pays", pressed.refused);
  watcher.note(step3, found.by, pressed);
  return null;
};
var playStep = async (player, step3, index) => {
  const { tab, watcher, site } = player;
  if (step3.do === "open") {
    if (index > 0) await player.pause();
    watcher.arrive();
    await tab.open(new URL(step3.path, site).href);
  } else {
    const stop = await press(player, step3, index);
    if (stop) return stop;
  }
  await tab.settle();
  const host = tab.refusedHost();
  if (host !== null) return HALT(index, "host", host);
  await watcher.look(index + 1);
  return watcher.book.isFull() ? HALT(index, "too-long") : null;
};
var isAtCode = ({ watcher, atPhoneCode }) => atPhoneCode === "stop" && watcher.last()?.stage === "otp";
var play = async (player, steps) => {
  for (const [index, step3] of steps.entries()) {
    const stop = isAtCode(player) ? HALT(index, "phone-code") : await playStep(player, step3, index).catch(broken(index));
    if (stop) return stop;
  }
  await player.tab.linger();
  await player.watcher.look(steps.length).catch(() => void 0);
  return null;
};
var broken = (index) => (error) => HALT(index, "no-answer", error.name);

// packages/runner/src/replay/ask.ts
var ASK = {
  view: () => globalThis.straightAuditRunner.view(),
  look: (input) => globalThis.straightAuditRunner.look(input),
  still: ({ quietMs, longestMs }) => globalThis.straightAuditRunner.still(quietMs, longestMs),
  nextChange: (longest2) => globalThis.straightAuditRunner.nextChange(longest2),
  standingOf: (ids) => globalThis.straightAuditRunner.standingOf(ids),
  areas: (typed) => globalThis.straightAuditRunner.areas(typed)
};

// packages/runner/src/replay/find.ts
var ROLE = /^[a-z]+$/;
var waysTo = (frame, { role, name, text: text2, css }) => [
  ...ROLE.test(role) && name !== "" ? [["name", frame.getByRole(role, { name, exact: true })]] : [],
  ...text2 === "" ? [] : [["text", frame.getByText(text2, { exact: true })]],
  ...css === "" ? [] : [["path", frame.locator(`css=${css}`)]]
];
var theOnly = async (frame, all, { css }) => {
  const visible = all.filter({ visible: true });
  const count = await visible.count();
  if (count === 1) return visible;
  if (count === 0) return await all.count() === 1 && await all.evaluate(isLabelled) ? all : null;
  if (css === "") return null;
  const both = visible.and(frame.locator(`css=${css}`));
  return await both.count() === 1 ? both : null;
};
var isLabelled = (element) => element instanceof HTMLInputElement && (element.labels?.length ?? 0) > 0;
var findIn = async (frame, target2) => {
  for (const [by, all] of waysTo(frame, target2)) {
    const control2 = await theOnly(frame, all, target2).catch(() => null);
    if (control2) return { control: control2, frame, by };
  }
  return null;
};
var findControl = async (frames, target2) => {
  for (const frame of frames) {
    const found = await findIn(frame, target2);
    if (found) return found;
  }
  return null;
};

// packages/runner/src/replay/merge.ts
var LISTS3 = ["rows", "controls", "timers", "claims", "dialogs", "items", "fields", "notices"];
var numberOf2 = (id) => Number(/\d+$/.exec(id)?.[0] ?? 0);
var partsOf4 = (seen, list3) => seen[list3];
var renameFor = (outer, inner) => new Map(
  LISTS3.flatMap((list3) => {
    const used = Math.max(0, ...partsOf4(outer, list3).map(({ id }) => numberOf2(id)));
    return partsOf4(inner, list3).map(
      ({ id }) => [id, id.replace(/\d+$/, (number) => String(used + Number(number)))]
    );
  })
);
var moved = ({ x, y, w, h }, to) => ({ x: x + to.x, y: y + to.y, w, h });
var isSame = ({ rect: rect2 }, { rect: inside2 }) => inside2.x >= rect2.x && inside2.y >= rect2.y && inside2.x + inside2.w <= rect2.x + rect2.w + 1 && inside2.y + inside2.h <= rect2.y + rect2.h + 1 && inside2.w * inside2.h >= 0.8 * rect2.w * rect2.h;
var placed = (seen, room, names, mark) => {
  const own = (parts) => parts.map((part) => ({ ...part, id: names.get(part.id) ?? part.id }));
  const inRoom = (parts) => own(parts).map((part) => ({ ...part, rect: moved(part.rect, room.port ?? room.rect) }));
  const group2 = (name) => names.get(name) ?? `${mark}${name}`.slice(0, 40);
  return {
    rows: inRoom(seen.rows).map((row) => ({ ...row, group: group2(row.group) })),
    controls: inRoom(seen.controls).map((control2) => ({ ...control2, group: group2(control2.group) })),
    dialogs: inRoom(seen.dialogs).map((dialog2) => ({
      ...dialog2,
      controls: dialog2.controls.map((id) => names.get(id) ?? id)
    })),
    timers: own(seen.timers),
    claims: own(seen.claims),
    items: own(seen.items),
    fields: own(seen.fields),
    notices: own(seen.notices)
  };
};
var inFront = (outer, { over }) => {
  if (over === null) return outer;
  const { offer: _, ...rest } = outer;
  const kept = (parts) => parts.filter(({ id }) => over.includes(id));
  return {
    ...rest,
    rows: kept(outer.rows),
    controls: kept(outer.controls),
    timers: kept(outer.timers),
    claims: kept(outer.claims),
    // The window itself is where the shopper is, and not a request.
    dialogs: [],
    items: kept(outer.items),
    fields: kept(outer.fields),
    notices: kept(outer.notices)
  };
};
var putIn = (behind, { room, seen }, mark) => {
  const outer = inFront(behind, room);
  const names = renameFor(outer, seen);
  const inner = placed(seen, room, names, mark);
  const join2 = (left2, right) => [...left2, ...right].slice(0, LIST_LIMIT);
  const isHere = room.over !== null;
  const observation2 = {
    ...outer,
    ...isHere && { title: seen.title, stage: seen.stage },
    ...isHere && seen.offer && { offer: seen.offer },
    rows: join2(outer.rows, inner.rows),
    controls: join2(outer.controls, inner.controls),
    timers: join2(outer.timers, inner.timers),
    claims: join2(outer.claims, inner.claims),
    dialogs: join2(outer.dialogs, inner.dialogs),
    items: join2(outer.items, inner.items),
    fields: join2(outer.fields, inner.fields),
    notices: join2(outer.notices, inner.notices),
    frames: join2(
      outer.frames.map((note) => isSame(note, room) ? { ...note, readable: true } : note),
      seen.frames.map((note) => {
        const rect2 = moved(note.rect, room.port ?? room.rect);
        return { ...note, rect: rect2, covers: shareOfWindow(rect2, outer.viewport) };
      })
    ),
    // Something counts as looked for only when it was looked for everywhere.
    ran: COLLECTORS.filter((collector) => outer.ran.includes(collector) && seen.ran.includes(collector))
  };
  return { observation: observation2, names };
};
var mergeFrames = (outer, inner) => inner.reduce(
  ({ observation: observation2, renamed }, frame, index) => {
    const next = putIn(observation2, frame, `f${index + 1} `);
    return { observation: next.observation, renamed: [...renamed, next.names] };
  },
  { observation: outer, renamed: [] }
);

// packages/runner/src/replay/look.ts
var lookAt2 = async ({ frame }, input) => observation.parse(await frame.evaluate(ASK.look, input));
var readRooms = async ({ read: [main, ...inside2] }, input) => {
  if (!main) throw new Error("there is no page to read");
  const outer = await lookAt2(main, input);
  const frames = await Promise.all(
    inside2.map(async (room) => {
      const seen2 = await lookAt2(room, { ...input, actions: [] }).catch(() => null);
      return seen2 && room.room ? { seen: seen2, room: room.room, from: room } : null;
    })
  );
  const readable = frames.filter((frame) => frame !== null);
  const { observation: seen, renamed } = mergeFrames(outer, readable);
  const inFrames = renamed.flatMap((names, index) => {
    const from = readable[index]?.from;
    return from ? [...names].map(([inner, id]) => ({ id, inner, room: from })) : [];
  });
  const taken = new Set(inFrames.map(({ id }) => id));
  const own = partsOf3(seen).filter(({ id }) => !taken.has(id));
  return { seen, parts: [...own.map(({ id }) => ({ id, inner: id, room: main })), ...inFrames] };
};
var askRooms = async (look3, ask) => {
  const byRoom = [...Map.groupBy(look3.parts, ({ room }) => room)];
  const asked = await Promise.all(
    byRoom.map(async ([room, parts]) => {
      const standing2 = await room.frame.evaluate(
        ASK.standingOf,
        parts.map(({ inner }) => inner)
      );
      return parts.flatMap(({ id }, index) => {
        const own = standing2[index];
        return own ? [{ id, way: [...room.way, ...own.way], page: own.page }] : [];
      });
    })
  );
  return ask(asked.flat());
};
var hideIn = (origin2, typed) => origin2.from === "script" ? {
  ...origin2,
  chain: origin2.chain.map(({ url, name, library }) => ({
    url: hideTyped(url, typed),
    name: hideTyped(name, typed),
    library
  }))
} : origin2;
var MARGIN = 4;
var coverOf = ({ x, y, w, h }, view) => {
  const left2 = Math.max(0, x - MARGIN);
  const top = Math.max(0, y - MARGIN);
  const right = Math.min(view.w, x + w + MARGIN);
  const bottom = Math.min(view.h, y + h + MARGIN);
  return { x: left2, y: top, w: right - left2, h: bottom - top };
};
var isAt = (left2, right) => left2.x === right.x && left2.y === right.y && left2.w === right.w && left2.h === right.h;
var measureRooms = async (page, { read: read3 }, typed) => {
  const view = page.viewportSize() ?? { width: 0, height: 0 };
  const measured = await Promise.all(
    read3.map(async ({ frame, room }) => {
      const at = room ? room.port : { x: 0, y: 0 };
      if (at === null) return { cover: null, areas: [] };
      const areas = await frame.evaluate(ASK.areas, typed);
      return {
        cover: room && coverOf(room.rect, { w: view.width, h: view.height }),
        areas: areas.map((area2) => ({ ...area2, x: area2.x + at.x, y: area2.y + at.y }))
      };
    })
  );
  const covers2 = measured.flatMap(({ cover }) => cover ?? []);
  const [outer, ...inner] = measured.map(({ areas }) => areas);
  return [...(outer ?? []).filter((area2) => !covers2.some((cover) => isAt(cover, area2))), ...inner.flat()];
};
var originsIn = async (look3, typed, { ask }) => {
  const origins = await askRooms(look3, ask);
  return new Map([...origins].map(([id, origin2]) => [id, hideIn(origin2, typed)]));
};

// packages/runner/src/replay/net.ts
var MATTERS = /* @__PURE__ */ new Set(["document", "script", "stylesheet", "xhr", "fetch"]);
var watchNet = (context) => {
  const open = /* @__PURE__ */ new Set();
  const waiting = /* @__PURE__ */ new Set();
  const end = (request) => {
    open.delete(request);
    if (open.size > 0) return;
    for (const wake of waiting) wake();
    waiting.clear();
  };
  context.on("request", (request) => {
    if (MATTERS.has(request.resourceType())) open.add(request);
  });
  context.on("requestfinished", end);
  context.on("requestfailed", end);
  return {
    isQuiet: () => open.size === 0,
    quiet: (longest2) => new Promise((done) => {
      if (open.size === 0) return done();
      const late = setTimeout(() => {
        open.clear();
        done();
      }, longest2);
      waiting.add(() => {
        clearTimeout(late);
        done();
      });
    })
  };
};

// packages/runner/src/replay/picture.ts
var TRIES = 3;
var isSame2 = (left2, right) => JSON.stringify(left2) === JSON.stringify(right);
var takePicture = async (page, measure3, paint) => {
  for (let tried = 0; tried < TRIES; tried += 1) {
    const before = await measure3();
    const png = await page.screenshot({ type: "png", scale: "css" });
    const after = await measure3();
    if (isSame2(before, after)) return { ...await paint(png, before, 1), areas: before, scale: 1 };
  }
  return null;
};

// packages/runner/src/paying.ts
var MORE = new RegExp(
  [
    String.raw`\bpayment (?:karo|kare|karein|karen|kijiye|now)\b`,
    String.raw`\border (?:place|confirm|pakka|book)\b`,
    String.raw`\b(?:place|confirm|complete|submit|finish|book)\b.{0,20}\border\b`,
    String.raw`\b(?:authori[sz]e|approve|release|make|submit)\b.{0,12}\bpayment\b`,
    String.raw`\bpa(?:i|y)se (?:dein|do|chuka\w*|bhej\w*)\b`,
    String.raw`\b(?:authori[sz]e|send|transfer|pay full price)\b.{0,12}(?:₹|\brs\b|\binr\b)\.?\s*\d`,
    String.raw`\b(?:g ?pay|phone ?pe|paytm|buy with|swipe to (?:buy|order))\b`,
    "\u092A\u0947\u092E\u0947\u0902\u091F \u0915\u0930|\u0911\u0930\u094D\u0921\u0930 (?:\u0915\u0930|\u0926\u0947\u0902|\u0926\u094B|\u092A\u094D\u0932\u0947\u0938|\u0915\u0928\u094D\u092B\u0930\u094D\u092E|\u092A\u0915\u094D\u0915\u093E|\u092C\u0941\u0915)|\u092A\u0948\u0938\u0947 (?:\u0926\u0947\u0902|\u0926\u094B|\u091A\u0941\u0915\u093E|\u092D\u0947\u091C)|\u092D\u0941\u0917\u0924\u093E\u0928 (?:\u0915\u0930|\u0926\u0947\u0902)|\u091A\u0941\u0915\u093E\u090F\u0902"
  ].join("|"),
  "iu"
);
var asksForMoney = (words2) => paysWhenPressed(words2) || MORE.test(words2);
var NOW = new RegExp(
  [
    String.raw`\bpay\s*(?:now\b|(?:₹|rs\b|inr\b)?\s*\d)`,
    String.raw`\b(?:place|confirm|complete|submit|finish|book)\b.{0,20}\border\b`,
    String.raw`\border (?:now|place|confirm|karo|kare|karein|karen)\b`,
    "\u0911\u0930\u094D\u0921\u0930 (?:\u0915\u0930|\u0926\u0947\u0902|\u092A\u094D\u0932\u0947\u0938|\u0915\u0928\u094D\u092B\u0930\u094D\u092E)|\u0905\u092D\u0940 \u092D\u0941\u0917\u0924\u093E\u0928"
  ].join("|"),
  "iu"
);
var choiceAsksForMoney = (words2) => NOW.test(words2);
var NAMED_FOR_IT = /(?:^|[^a-z])(?:pay|place[-_ ]?order|submit[-_ ]?order|buy)(?:$|[^a-z]|now)/i;
var isNamedForPaying = (names) => names.some((name) => NAMED_FOR_IT.test(name));
var LETTER = new RegExp("\\p{L}", "u");
var READ = /[\p{Script=Latin}\p{Script=Devanagari}]/u;
var GOES_ON = /\b(?:proceed|continue|go|next)\b.*\bto pay(?:ment)?\b/iu;
var saysWhereItLeads = (words2) => words2.some((text2) => addsToBag(text2) || GOES_ON.test(text2));
var refusalOf = ({ kind, words: words2, names, isChoice: isChoice3, holds: holds2, isAtPayment }) => {
  const said = words2.find((text2) => LETTER.test(text2)) ?? names[0] ?? "a button without words";
  if (kind === "pay") return said;
  if (isChoice3) return words2.find(choiceAsksForMoney) ?? null;
  const asking = words2.find(asksForMoney);
  if (asking !== void 0) return asking;
  if (isNamedForPaying(names) && !saysWhereItLeads(words2)) return said;
  if (isAtPayment && kind !== "close" && !words2.some((text2) => READ.test(text2))) return said;
  return holds2[0] ?? null;
};

// packages/runner/src/replay/press.ts
var click = async (control2, { isBehindLabel }) => {
  if (!isBehindLabel) return control2.click();
  const label = await control2.evaluateHandle((element) => element.labels?.[0] ?? element);
  await label.asElement()?.click();
};
var write = async (control2, text2) => {
  await control2.click();
  await control2.press("ControlOrMeta+a");
  await control2.press("Delete");
  await control2.pressSequentially(text2);
};
var pick = (control2, option) => control2.selectOption({ label: option });
var isList = (control2) => control2.evaluate((element) => element instanceof HTMLSelectElement);
var GONE_MS = 500;
var isOn = (control2) => control2.evaluate(
  (element) => {
    if (element instanceof HTMLInputElement && /^(?:checkbox|radio)$/.test(element.type)) return element.checked;
    const said = element.getAttribute("aria-checked") ?? element.getAttribute("aria-selected");
    return said === null ? null : said === "true";
  },
  void 0,
  { timeout: GONE_MS }
).catch(() => null);
var act = async (step3, control2, told, guest2) => {
  if (step3.do === "fill") {
    const text2 = typedFor(guest2, step3.guest);
    return await isList(control2) ? void await pick(control2, text2) : write(control2, text2);
  }
  if (step3.do === "choose" && await isList(control2)) return void await pick(control2, step3.option);
  if (step3.do === "untick" && await isOn(control2) === false) return;
  return click(control2, told);
};
var describe2 = (control2) => control2.evaluate((element) => globalThis.straightAuditRunner.describe(element));
var stoppedIn = (found) => found.frame.evaluate(() => globalThis.straightAuditRunner.stopped()).catch(() => null);
var activate = async (found, step3, guest2) => {
  const { control: control2 } = found;
  const told = await describe2(control2);
  const refusal = refusalOf(told);
  if (refusal !== null) return { done: false, refused: refusal };
  const before = (await stoppedIn(found))?.length ?? 0;
  await act(step3, control2, told, guest2);
  const stopped = await stoppedIn(found);
  const late = stopped?.[before];
  if (late !== void 0) return { done: false, refused: late };
  return { done: true, told, isOn: told.isChoice ? await isOn(control2) : null };
};

// packages/runner/src/replay/rooms.ts
var roomOf = async (frame) => {
  try {
    const element = await frame.frameElement();
    return await element.evaluate(
      (own) => globalThis.straightAuditRunner.roomOf(own)
    );
  } catch {
    return null;
  }
};
var within = (room, around) => {
  if (around === null) return room;
  const { rect: rect2, port } = room;
  const by = around.port ?? around.rect;
  return {
    ...{ ...room, over: null },
    rect: { ...rect2, x: rect2.x + by.x, y: rect2.y + by.y },
    port: port && around.port && { x: port.x + by.x, y: port.y + by.y }
  };
};
var collect = async (parent, hosts) => {
  const found = await Promise.all(
    parent.frame.childFrames().map(async (frame) => {
      const own = await roomOf(frame);
      if (!own?.isShown || !(own.isOpen || isListed(hosts, frame.url()))) return [];
      const room = { frame, room: within(own, parent.room), way: [...parent.way, own.place] };
      return [room, ...await collect(room, hosts)];
    })
  );
  return found.flat();
};
var roomsIn = async (page, hosts) => {
  const main = { frame: page.mainFrame(), room: null, way: [] };
  if (page.mainFrame().childFrames().length === 0) return { read: [main], search: [main.frame] };
  const inside2 = await collect(main, hosts);
  const inFront2 = inside2.filter(({ room }) => room.over !== null);
  const beside2 = inside2.filter(({ room }) => room.over === null);
  return {
    read: [main, ...inside2.filter(({ room }) => !room.isOpen)],
    search: [...inFront2, main, ...beside2].map(({ frame }) => frame)
  };
};

// packages/runner/src/replay/settle.ts
var PATIENCE = { quietMs: 400, longestMs: 3e3, answerMs: 1e4, findMs: 8e3 };
var isStill2 = async ({ page, hosts, patience }, longestMs) => {
  await page.waitForLoadState("load").catch(() => void 0);
  const watched = page.frames().filter((frame) => frame === page.mainFrame() || mayStay(hosts, frame.url())).map(
    (frame) => frame.evaluate(ASK.still, { quietMs: patience.quietMs, longestMs }).then(
      () => true,
      () => false
    )
  );
  return (await Promise.all(watched)).every(Boolean);
};
var settle2 = async (parts) => {
  const { net, patience } = parts;
  const until = Date.now() + patience.longestMs;
  for (let left2 = patience.longestMs; left2 > 0; left2 = until - Date.now()) {
    if (await isStill2(parts, left2) && net.isQuiet()) return;
    await net.quiet(patience.answerMs);
  }
};

// packages/runner/src/replay/tab.ts
var prepare = async ({
  context,
  hosts,
  scripts
}) => {
  for (const content of scripts) await context.addInitScript({ content });
  const page = await context.newPage();
  context.on("page", (other) => {
    other.close().catch(() => void 0);
  });
  const session = await context.newCDPSession(page);
  return { page, session, gate: await guardHosts(page, session, hosts) };
};
var NEXT_LOOK_MS = 200;
var openTab = async (parts) => {
  const { hosts, guest: guest2, patience } = parts;
  const net = watchNet(parts.context);
  const { page, session, gate } = await prepare(parts);
  const witness = await askTheBrowser(page, session);
  const rooms = () => roomsIn(page, hosts);
  const find = async (target2) => {
    const until = Date.now() + patience.findMs;
    let found = await findControl((await rooms()).search, target2);
    while (!found && Date.now() < until) {
      await page.evaluate(ASK.nextChange, NEXT_LOOK_MS).catch(() => page.waitForLoadState("load"));
      found = await findControl((await rooms()).search, target2);
    }
    return found;
  };
  const rest = () => settle2({ page, net, hosts, patience });
  return {
    page,
    find,
    settle: rest,
    async linger() {
      await page.evaluate(ASK.nextChange, patience.quietMs).catch(() => void 0);
      await rest();
    },
    // A refused host makes the browser give up on the page. The gate says why.
    open: async (address) => void await page.goto(address, { waitUntil: "load" }).catch(() => null),
    reload: async () => void await page.reload({ waitUntil: "load" }).catch(() => null),
    press: (found, step3) => activate(found, step3, guest2),
    async view() {
      const { read: read3 } = await rooms();
      const views = await Promise.all(read3.map(({ frame }) => frame.evaluate(ASK.view).catch(() => "gone")));
      return views.join(" ");
    },
    look: async (input) => readRooms(await rooms(), input),
    origins: (look3, typed) => originsIn(look3, typed, witness),
    async picture(paint, typed) {
      const seen = await rooms();
      return takePicture(page, () => measureRooms(page, seen, typed), paint);
    },
    refusedHost: gate.refused
  };
};

// packages/runner/src/audit/visit.ts
var PROFILE = {
  viewport: { width: 1366, height: 768 },
  locale: "en-IN",
  timezoneId: "Asia/Kolkata",
  acceptDownloads: false,
  serviceWorkers: "block"
};
var ACTION_MS = 5e3;
var startVisit = async ({ browser, kit, clock, patience }, { hosts, guest: guest2 }, shiftMs = 0) => {
  const context = await browser.newContext(PROFILE);
  context.setDefaultTimeout(ACTION_MS);
  let shift = shiftMs;
  try {
    await clock.dress(context, shift);
    const tab = await openTab({ context, hosts, guest: guest2, scripts: [kit.collector, kit.helper], patience });
    return {
      tab,
      async skip(ms) {
        shift += ms;
        await clock.skip(context, ms);
      },
      pass: (ms) => clock.pass(ms, context),
      shift: () => shift,
      close: () => context.close()
    };
  } catch (error) {
    await context.close();
    throw error;
  }
};

// packages/runner/src/audit/record.ts
var PAUSE_MS = 800;
var recordScript = async (parts, script) => {
  const { visit, name, config, clock, atPhoneCode, wait, sha256: sha2562, recording } = parts;
  const now = () => stamp(clock.now() + visit.shift());
  const startedAt = now();
  const book = createBook(script.purpose, sha2562);
  const watcher = watchTab({ tab: visit.tab, visit: name, now, recording, book });
  const player = {
    ...{ tab: visit.tab, watcher, guest: config.guest, site: script.site, atPhoneCode },
    pause: () => wait(config.pauseMs ?? PAUSE_MS)
  };
  const stop = await play(player, script.steps);
  return {
    ...{ script, startedAt, stop, kept: book.kept(), shots: book.shots() },
    finishedAt: stop ? null : now()
  };
};
var fullRecording = ({ tab }, paint) => ({
  origins: tab.origins,
  picture: (typed) => tab.picture(paint, typed)
});

// packages/runner/src/audit/audit.ts
var shopperAt = ({
  run: run2,
  visit,
  name,
  guest: guest2
}) => {
  const now = () => run2.clock.now();
  return {
    async look() {
      await visit.tab.settle();
      const at = stamp(now() + visit.shift());
      const input = { seq: 0, visit: name, at, typed: Object.values(guest2), touched: [], actions: [] };
      return visit.tab.look(input).then(
        ({ seen }) => seen,
        () => null
      );
    },
    reload: visit.tab.reload,
    skip: visit.skip,
    pass: visit.pass,
    shift: visit.shift,
    now,
    leave: visit.close
  };
};
var followerOf = (run2, config, script, nextName) => async (played, shiftMs) => {
  const visit = await startVisit(run2, config, shiftMs);
  const name = nextName();
  const parts = { ...run2, visit, name, config, recording: BARE };
  const { stop } = await recordScript(parts, { ...script, steps: script.steps.slice(0, played) });
  if (stop === null) return shopperAt({ run: run2, visit, name, guest: config.guest });
  await visit.close();
  return null;
};
var readTimers2 = async (run2, { config, history }, recorded, nextName) => {
  const { script, kept } = recorded;
  const follow4 = followerOf(run2, config, script, nextName);
  const drafts = [];
  for (const page of timedPages(kept)) {
    const pass = (since) => run2.clock.pass(stillToPass(since, run2.clock.now()), null);
    drafts.push(...await tryPage(page, follow4, pass));
  }
  const earlier = earlierReadings(history, {
    site: config.name ?? script.site,
    purpose: script.purpose,
    today: drafts
  });
  return numbered([...drafts, ...earlier]);
};
var recordAll = async (run2, { config, scripts }) => {
  const [visit, painter] = await Promise.all([startVisit(run2, config), openPainter(run2.browser, run2.kit.painter)]);
  try {
    const recording = run2.recordingOf(visit, fullRecording(visit, painter.paint));
    const recorded = [];
    for (const script of scripts) {
      recorded.push(await recordScript({ ...run2, visit, name: "v1", config, recording }, script));
    }
    return recorded;
  } finally {
    await Promise.all([visit.close(), painter.close()]);
  }
};
var idOf = ({ script, startedAt }) => `j${startedAt.replace(/\D/g, "")}-${script.purpose}`;
var runAudit = async (run2, job) => {
  const recorded = await recordAll(run2, job);
  let visits = 1;
  const nextName = () => {
    visits += 1;
    return `v${visits}`;
  };
  const journeys = {};
  for (const one of recorded) {
    const { script, startedAt, finishedAt, kept } = one;
    const readings = await readTimers2(run2, job, one, nextName);
    const cover = {
      id: idOf(one),
      purpose: script.purpose,
      site: job.config.name ?? script.site,
      startedAt,
      finishedAt
    };
    journeys[script.purpose] = bind(cover, kept, readings);
  }
  return {
    dossier: { ...journeys, answers: [] },
    shots: recorded.flatMap(({ shots }) => shots),
    halts: recorded.flatMap(({ script, stop }) => stop ? [{ ...stop, purpose: script.purpose, script }] : [])
  };
};

// packages/runner/src/audit/seal.ts
var sealAudit = ({ dossier, shots }, version, sha2562) => buildPack({ dossier, shots: [...shots], version }, sha2562);
var asFile = (data, viewer, site) => packFile({ data, ...viewer, title: say("report.title", { site }) });

// packages/runner/src/outcome/lines.ts
var patternOf = ({ pattern }) => say(`pattern.${pattern}`);
var saysOf = (told) => `${patternOf(told)}: ${told.says} ${told.origin}`;
var sayStop = ({ step: step3, name, reason, what }) => {
  const at = name === "" ? say("replay.step", { step: step3 }) : say("replay.step.named", { step: step3, name });
  return say(`replay.stopped.${reason}`, { step: at, what });
};
var journeyLines = ({ journeys, stops }) => journeys.flatMap(({ purpose, steps, played, byHand }) => [
  say("replay.journey", { journey: say(`report.sheet.journey.${purpose}`), done: played, steps }),
  ...stops.filter((stop) => stop.purpose === purpose).map(sayStop),
  ...byHand.map(({ stage, day }) => say("replay.byHand", { stage: say(`stage.${stage}`), day }))
]);
var missingOf = ({ pattern, missing: missing2 }) => {
  const reasons = missing2.map((requirement) => `missing.${requirement}`).filter(isCopyKey);
  return [`${patternOf({ pattern })}:`, ...reasons.map((key) => say(key))].join(" ");
};
var sectionsWith = ({ sections }, wanted) => sections.filter(({ verdict }) => verdict === wanted);
var timerLines = ({ timers }) => {
  if (timers.tried === 0) return [];
  const earlier = timers.earlier > 0 ? [say("replay.timers.earlier", { count: timers.earlier })] : [];
  return [say("replay.timers"), say("replay.timers.server"), ...earlier];
};
var orNone = (lines) => lines.length > 0 ? lines : [say("replay.none")];
var groupsOf2 = (outcome) => {
  const { fresh, known, look: look3, changes } = outcome;
  const loose = sectionsWith(outcome, "loose-end").map(missingOf);
  const straight = sectionsWith(outcome, "straight").map(patternOf);
  const groups = [
    { title: say(changes ? "replay.new" : "replay.new.first"), lines: orNone(fresh.map(saysOf)) },
    { title: say("replay.known"), lines: known.map(saysOf) },
    { title: say("replay.look"), lines: look3.map(saysOf) },
    { title: say("replay.changes"), lines: (changes ?? []).map((change) => `${patternOf(change)}: ${change.says}`) },
    { title: say("replay.loose"), lines: loose },
    { title: say("replay.straight"), lines: straight }
  ];
  return groups.filter(({ lines }) => lines.length > 0);
};
var linesOf3 = (outcome, file) => [
  say("replay.title", { site: outcome.site }),
  ...journeyLines(outcome),
  ...groupsOf2(outcome).flatMap(({ title, lines }) => ["", title, ...lines.map((line) => `  ${line}`)]),
  "",
  ...timerLines(outcome),
  say("replay.saved", { file }),
  say("replay.seal", { seal: outcome.seal })
];

// packages/runner/src/outcome/outcome.ts
var tell = (finding2) => ({
  pattern: finding2.pattern,
  says: sayFinding(finding2),
  check: sayCheck(finding2),
  origin: sayOrigin(finding2.origin)
});
var nameOf5 = ({ script, step: step3 }) => {
  const at = script.steps[step3];
  if (!at) return "";
  return at.do === "open" ? at.path : at.target.name || at.target.text || at.target.css;
};
var exitOf = (isNew2, halts) => {
  if (isNew2) return EXIT.somethingNew;
  return halts.length > 0 ? EXIT.notFinished : EXIT.nothingNew;
};
var isFresh = ({ pattern, at, words: words2 }, changes) => changes === null || changes.some(
  (change) => change.breaks && change.pattern === pattern && change.afterRef === at && (words2.label === void 0 || words2.label === change.label)
);
var outcomeOf = ({ audit: audit2, plan, pack, before }) => {
  const { sections, findings } = assess(audit2.dossier);
  const changes = before && diffPacks(before, pack);
  const found = findings.filter(({ strength }) => strength === "found");
  const readings = plan.scripts.flatMap(({ purpose }) => audit2.dossier[purpose]?.timerReadings ?? []);
  const earlier = readings.filter(({ condition }) => condition === "another-day").length;
  return {
    exit: exitOf(changes ? changes.some(({ breaks }) => breaks) : found.length > 0, audit2.halts),
    site: plan.config.name ?? plan.scripts[0]?.site ?? "",
    seal: pack.seal,
    journeys: plan.scripts.map(({ purpose, steps, byHand = [] }) => ({
      ...{ purpose, steps: steps.length, byHand },
      played: audit2.halts.find((halt) => halt.purpose === purpose)?.step ?? steps.length
    })),
    stops: audit2.halts.map((halt) => ({
      ...{ purpose: halt.purpose, step: halt.step + 1, name: nameOf5(halt), reason: halt.reason, what: halt.what }
    })),
    sections: sections.map(({ pattern, verdict, missing: missing2 }) => ({ pattern, verdict, missing: missing2 })),
    fresh: found.filter((finding2) => isFresh(finding2, changes)).map(tell),
    known: found.filter((finding2) => !isFresh(finding2, changes)).map(tell),
    look: findings.filter(({ strength }) => strength === "needs-eyes").map(tell),
    changes: changes?.map((change) => ({ pattern: change.pattern, says: sayChange(change), breaks: change.breaks })) ?? null,
    timers: { tried: readings.length - earlier, earlier }
  };
};

// packages/runner/src/cli/replay.ts
var openBrowser = async ({ launch }) => {
  try {
    return await launch();
  } catch {
    throw new WrongUse(say("cli.noBrowser"));
  }
};
var audit = async (desk, plan, history) => {
  const packs = history === void 0 ? [] : await readHistory(history, desk.sha256);
  const kit = await readKit(desk.places);
  const browser = await openBrowser(desk);
  try {
    const { clock, wait, sha256: sha2562 } = desk;
    return await runAudit(
      {
        ...{ browser, kit, clock, wait, sha256: sha2562 },
        patience: PATIENCE,
        atPhoneCode: "stop",
        recordingOf: (_, full) => full
      },
      { ...plan, history: packs }
    );
  } finally {
    await browser.close();
  }
};
var earlierPack = async (path, { sha256: sha2562 }) => {
  if (path === void 0) return null;
  const pack = await readSealed(path, sha2562);
  if (pack === "changed") throw new WrongUse(say("cli.packChanged", { file: basename2(path) }));
  return pack;
};
var replayTo = async (desk, { options }) => {
  const { config = "", out = "pack.html", before, history } = options;
  const [plan, viewer, earlier] = await Promise.all([
    readPlan(config),
    readViewer(desk.places),
    earlierPack(before, desk)
  ]);
  const audited = await audit(desk, plan, history);
  const pack = await sealAudit(audited, desk.version, desk.sha256);
  const outcome = outcomeOf({ audit: audited, plan, pack, before: earlier });
  await writeFile(out, asFile(pack, viewer, outcome.site)).catch(() => {
    throw new WrongUse(say("cli.noFile.write", { file: basename2(out) }));
  });
  return { outcome, file: out };
};

// packages/runner/src/cli/main.ts
var explain2 = (error) => {
  if (error instanceof WrongUse) return error.message;
  return error instanceof MissingFile ? say("cli.missingPart", { file: error.file }) : null;
};

// packages/runner/src/action/escape.ts
var BREAK = "&#8203;";
var LINKS = /[@#:.]/;
var SIGNS = /[^\p{L}\p{M}\p{N} ]/gu;
var inSummary = (text2) => plainLine(text2).replace(SIGNS, (sign) => `&#${sign.codePointAt(0)};${LINKS.test(sign) ? BREAK : ""}`);
var inLog = (text2) => plainLine(text2).replace(/:(?=:)/g, ": ").replace(/##(?=\[)/g, "# #");

// packages/runner/src/action/seal.ts
import { execFile } from "node:child_process";
import { appendFile } from "node:fs/promises";
import { promisify } from "node:util";
var run = promisify(execFile);
var WRITER = [
  ...["-c", "user.name=github-actions[bot]"],
  ...["-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"]
];
var storeSeal = async ({ folder, file, branch, line }) => {
  if (branch === "") return false;
  const git = (...args) => run("git", args, { cwd: folder });
  try {
    await appendFile(`${folder}/${file}`, `${plainLine(line)}
`);
    await git("add", "--", file);
    await git(...WRITER, "commit", "--only", "-m", "chore: store the seal of the latest audit", "--", file);
    await git("push", "origin", `HEAD:refs/heads/${branch}`);
    return true;
  } catch {
    return false;
  }
};
var saySeal = (isStored, { file, branch }) => isStored ? say("action.seal.stored", { file, branch }) : say("action.seal.refused");

// packages/runner/src/action/summary.ts
var paragraph = (text2) => `<p>${inSummary(text2)}</p>`;
var list2 = (lines) => `<ul>${lines.map((line) => `<li>${inSummary(line)}</li>`).join("")}</ul>`;
var summaryOf = (outcome, notes) => `${[
  `<h2>${inSummary(say("replay.title", { site: outcome.site }))}</h2>`,
  list2(journeyLines(outcome)),
  ...groupsOf2(outcome).flatMap(({ title, lines }) => [`<h3>${inSummary(title)}</h3>`, list2(lines)]),
  ...timerLines(outcome).map(paragraph),
  paragraph(say("replay.seal", { seal: outcome.seal })),
  ...notes.map(paragraph),
  paragraph(say("app.footer"))
].join("\n")}
`;
var problemIn = (problem2) => `${[say("action.setup"), problem2].map(paragraph).join("\n")}
`;

// packages/runner/src/action/act.ts
var optional2 = (name, value) => value ? { [name]: value } : {};
var optionsFrom = (env) => ({
  config: env.AUDIT_CONFIG || "straight-audit.json",
  out: env.AUDIT_OUT || "straight-audit-pack.html",
  ...optional2("before", env.AUDIT_BEFORE),
  ...optional2("history", env.AUDIT_HISTORY)
});
var write2 = async (file, text2) => {
  if (file) await appendFile2(file, text2);
};
var writeOutputs = (env, values) => write2(
  env.GITHUB_OUTPUT,
  Object.entries(values).map(([name, value]) => `${name}=${plainLine(String(value))}
`).join("")
);
var branchOf = ({ GITHUB_REF = "" }) => GITHUB_REF.startsWith("refs/heads/") ? GITHUB_REF.slice(11) : "";
var sealNotes = async (env, desk, { outcome }) => {
  if (env.AUDIT_STORE_SEAL !== "true") return [say("action.seal.meaning")];
  const file = env.AUDIT_SEAL_FILE || "straight-audit-seals.txt";
  const branch = branchOf(env);
  const line = `${stamp(desk.clock.now())} ${outcome.seal}`;
  const isStored = await storeSeal({ folder: env.GITHUB_WORKSPACE || ".", file, branch, line });
  return [saySeal(isStored, { file, branch })];
};
var report = async (env, desk, replayed) => {
  const { outcome, file } = replayed;
  const unfinished = outcome.exit === EXIT.notFinished ? [say("action.unfinished")] : [];
  const notes = [...unfinished, ...await sealNotes(env, desk, replayed)];
  await write2(env.GITHUB_STEP_SUMMARY, summaryOf(outcome, notes));
  await writeOutputs(env, { pack: file, seal: outcome.seal, result: outcome.exit });
  desk.print(`${linesOf3(outcome, file).map(inLog).join("\n")}
`);
  return outcome.exit;
};
var act2 = async (env, desk) => {
  try {
    return await report(env, desk, await replayTo(desk, { options: optionsFrom(env) }));
  } catch (error) {
    const problem2 = explain2(error);
    if (problem2 === null) throw error;
    await write2(env.GITHUB_STEP_SUMMARY, problemIn(problem2));
    await writeOutputs(env, { result: EXIT.wrongUse });
    desk.print(`${[say("action.setup"), problem2].map(inLog).join("\n")}
`);
    return EXIT.wrongUse;
  }
};

// packages/runner/src/hash.ts
import { createHash } from "node:crypto";
var sha256 = async (text2) => createHash("sha256").update(text2, "utf8").digest("hex");

// packages/runner/src/action.ts
var beside = (name) => new URL(name, import.meta.url);
await act2(process.env, {
  print: (text2) => void process.stdout.write(text2),
  places: {
    collector: beside("page.js"),
    helper: beside("helper.js"),
    painter: beside("painter.js"),
    viewerScript: beside("viewer.js"),
    viewerStyle: beside("viewer.css"),
    viewerHashes: beside("viewer.json")
  },
  lab: beside("lab"),
  version: package_default.version,
  sha256,
  launch: () => chromium.launch(),
  clock: REAL_CLOCK,
  wait: (ms) => new Promise((done) => setTimeout(done, ms))
});
