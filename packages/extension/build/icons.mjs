// Makes the extension's icons from the ones the site draws, so that both show the same knot. Run it by hand
// after `node scripts/build.mjs` when that drawing has changed, then look at the results. The build copies
// the finished pictures, so it needs no browser.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const DRAWN = 'packages/site/dist/icons';
const OUT = 'packages/extension/public/icons';
/** The site has a plain drawing for small sizes and one with the twist of the cord for large ones. */
const SOURCES = [
  { file: 'icon.svg', type: 'image/svg+xml', sizes: [16, 32] },
  { file: 'icon-512.png', type: 'image/png', sizes: [48, 128] },
];

const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  for (const { file, type, sizes } of SOURCES) {
    const source = `data:${type};base64,${(await readFile(`${DRAWN}/${file}`)).toString('base64')}`;
    for (const size of sizes) {
      await page.setViewportSize({ width: size, height: size });
      // A toolbar and a list of extensions do not round the corners themselves, as a home screen does.
      await page.setContent(
        `<body style="margin:0"><img src="${source}" style="display:block;width:100vw;border-radius:20%">`,
      );
      await page.locator('img').evaluate((image) => image.decode());
      await writeFile(`${OUT}/${size}.png`, await page.screenshot({ omitBackground: true }));
    }
  }
} finally {
  await browser.close();
}
