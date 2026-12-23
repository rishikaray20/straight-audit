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

<!-- follow-one-rupee -->

<!-- setup -->

<!-- first-changes -->
