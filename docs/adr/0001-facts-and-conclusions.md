# 1. Observations hold facts, conclusions are worked out

**Decision.** An observation stores what was on the page: words, amounts, sizes, times, who added what. It does not store that a row is a fee or that a bill balances. The ledger and the detectors work that out, and `verify` works it out again.

**Why.** If a pack stored conclusions as facts, a changed conclusion could not be told from a true one.

**Cost.** The ledger is computed again when a pack is opened. It is small.

Types and validators come from one definition in `packages/core/src/contract`, so a type cannot say one thing and its check another.
