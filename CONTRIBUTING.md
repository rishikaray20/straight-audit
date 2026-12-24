# Working on Straight Audit

Read `docs/ARCHITECTURE.md` for the map and `docs/THREAT_MODEL.md` before touching capture, messages or the pack.

## Set up

```
make setup
make check-fast
```

`make check-fast` is for before each commit. `make check` adds coverage, duplication, the bundle, a walk through every lab shop and the browser tests. `make full` adds the layout seeds, the results, the benchmark and the site audit.

## Standards

- **Coverage** is at least 80% of lines and branches in each package and 95% in `core`. **Duplication** stays under 3%. Only generated files are left out.
- **Small modules, pure functions, composition.** Dependencies are passed in. No base classes, no drawer of odds and ends called `utils`, no flag parameters that switch behaviour, no commented-out code. A TODO needs an entry in `docs/STATUS.md`.
- **Functions** stay under 40 lines and a cognitive complexity of 15, unless a decision record says why not.
- **State** lives in plain modules with signals. Components read and draw. Use a hook only where the screen cannot work without one. Expect fewer than five hook calls in the whole repository.
- **Fast by design.** One walk of the page for each observation. Read, then write. No polling, nothing on the main thread that can wait, nothing worked out twice. No network requests in the extension. The site fetches only its own files.
- **Text from a page is hostile.** Validate it, limit it, and render it as text. No `innerHTML` in product code.
- **Money is whole paise** in the `Paise` type. No fractions.
- **Comments** say why, never what.
- **Tests are never weakened to pass.** If a test is wrong, say so in the commit and fix the test and its reason together.
- **Numbers** in public text come from a file that a command produced.

## Words

Plain and factual. No em dashes, no emoji, no marketing. The product gives evidence. It never says a shop meets or breaks the law, and it never makes a certificate. No real shop is named anywhere.

## Commits

Conventional subjects, such as `feat: read prices in lakh`. One short paragraph when the reason is not obvious. Use a GitHub noreply address: a hook and CI reject any other.

## Reporting a security problem

Use private vulnerability reporting on the repository's Security tab.
