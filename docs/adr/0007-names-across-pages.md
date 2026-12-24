# 7. A typed name is known again on the next page by keyed digests

**The gap.** Capture hides what a shopper typed wherever the shop shows it again. It keeps the typed words in the memory of the page, and that memory ends with the page. On a shop with separate pages, a name typed on the address page could stay readable on the payment page, unless an announcement such as "Deliver to" stood before it.

**Decision.** Typed words never leave the page they were typed on. The content script gives the worker a keyed digest (SipHash-2-4, 64 bits) of each word and each group of digits of three characters or more, and of the whole value. The key is random and made for one recording. The next page gets the key and the digests. It makes the digest of each of its own words, and of two and three words in a row, and covers those that match, in text and in pictures.

**Where they are kept.** Key and digests are only in `chrome.storage.session`, which is memory and is never written to disk. Both are removed when the recording stops.

**What this protects and what it does not.** Without the key a digest says nothing. Somebody who can read the browser's memory during a recording has both and could try out names one by one, but could also read the page itself. So the digests keep typed words out of messages, files and packs. They are no defence against a program that already controls the computer.

**Ordinary words.** An address has words such as "road", "street" or "delivery". Covering them on every page would hide the words a finding is about. They are covered only as part of a whole value that was typed.

**What stays readable.** Words and numbers of one or two characters, and a name that the shop writes differently from how it was typed. Phone numbers, cards, email addresses and PIN codes are found by their shape as well, whoever typed them.
