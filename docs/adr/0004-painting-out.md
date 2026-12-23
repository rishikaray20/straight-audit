# 4. Private areas are painted out before a picture is stored

**Decision.** Private areas are measured, the picture is taken, and they are measured again. If any moved, try up to three times, then keep no picture. The areas are painted a flat colour in memory before the picture is encoded or stored.

**Measured on 23 December 2026:** measuring, taking and measuring took 45 ms at the median and 56 ms at most over 10 tries on the build machine. A field moving on a 0.4 second loop was caught 10 times out of 10.

**Frames.** With `activeTab`, a picture includes frames from other companies, even those the extension may not read. Such a frame is always painted out whole, because nobody can say what is in it.
