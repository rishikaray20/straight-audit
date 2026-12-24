// A blank page of the runner's own, where pictures are painted over. It never opens an address.
import type { Browser } from 'playwright';
import type { Paint, Painted } from '../replay/picture.ts';

interface PainterPage {
  readonly straightAuditPaint: (base64: string, areas: Parameters<Paint>[1], scale: number) => Promise<Painted>;
}

export interface Painter {
  readonly paint: Paint;
  readonly close: () => Promise<void>;
}

export const openPainter = async (browser: Browser, script: string): Promise<Painter> => {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  await page.addScriptTag({ content: script });
  return {
    paint: (png, areas, scale) =>
      page.evaluate(
        async ([base64, painted, ratio]) => {
          const { straightAuditPaint } = globalThis as unknown as PainterPage;
          return straightAuditPaint(base64, painted, ratio);
        },
        [png.toString('base64'), areas, scale] as const,
      ),
    close: () => context.close(),
  };
};
