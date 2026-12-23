# 5. Outside packages

Each one has to earn its place. All are pinned by the lockfile and installed with scripts off.

| Package | Where | Why |
|---|---|---|
| preact, @preact/signals | Report, panel, site | Rendering text safely, with little code |
| playwright | Runner | Drives the browser for replays |
| typescript, vitest, @vitest/*, @playwright/test, @biomejs/biome, jscpd | Development | Types, tests, lint, duplication |
| fast-check | Tests | Property tests |
| esbuild, vite | Build | Bundles and the site |
| @axe-core/playwright, lighthouse | Tests | Accessibility and site audit |
| tesseract.js, @tesseract.js-data/eng | Tests | Reads text in pictures, to show that private text is not there |
| subset-font, @fontsource/* | Development | Cuts the two font families to size. The results are committed |

Package tests that need layout run in Chromium, because a simulated DOM has no sizes.
