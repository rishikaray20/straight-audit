// Speaks to the practice shop in its frame. The frame is on this site, so its window can be reached.
import type { Shop, Step } from './demo.ts';
import { type AuditedWindow, look } from './live.ts';

/** What the practice shop offers on its own window, and the notices it gives on its document. */
interface ShopWindow extends AuditedWindow {
  readonly kapas?: { readonly show: (step: Step) => void; readonly step: () => Step };
  readonly document: Pick<Document, 'addEventListener' | 'getElementById'>;
  readonly location: Pick<Location, 'replace'>;
}
export interface ShopFrame {
  readonly contentWindow: unknown;
  readonly addEventListener: (name: 'load', listener: () => void) => void;
}
export interface ShopNotices {
  readonly opened: (shop: Shop) => void;
  readonly stepped: () => void;
  /** The shopper pressed the pay button. Nothing is ever paid for. */
  readonly paid: () => void;
}

const NEXT_BUTTON = 'next';

const toShop = (shop: ShopWindow, address: string): Shop => ({
  look: (input) => look(shop, input),
  press: () => shop.document.getElementById(NEXT_BUTTON)?.click(),
  show: (step) => shop.kapas?.show(step),
  step: () => shop.kapas?.step() ?? 'product',
  restart: () => shop.location.replace(address),
});

/** Follows the shop, now if it is ready and each time it opens again. */
export const followShop = (frame: ShopFrame, address: string, { opened, stepped, paid }: ShopNotices) => {
  let last: Pick<Document, 'addEventListener' | 'getElementById'> | null = null;
  const open = () => {
    const shop = frame.contentWindow as ShopWindow | null;
    if (!shop?.kapas || shop.document === last) return;
    last = shop.document;
    last.addEventListener('kapas:step', stepped);
    last.addEventListener('kapas:pay', paid);
    opened(toShop(shop, address));
  };
  frame.addEventListener('load', open);
  open();
};
