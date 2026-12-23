import { makeJourney, makeObservation, rupees, scriptOrigin } from './build.ts';

const kurta = { label: 'Block print kurta', amount: rupees(1299), region: 'cart-line' as const };
const cover = {
  label: 'Fabric care cover',
  amount: rupees(99),
  region: 'cart-line' as const,
  origin: scriptOrigin('care-upsell.js'),
};
const platform = { label: 'Platform fee', amount: rupees(29), origin: scriptOrigin('checkout-fees.js') };

/** The journey in the design: a kurta at 1,299 that costs 1,427 by the time it is paid for. */
export const demoJourney = () =>
  makeJourney([
    makeObservation(0, 'product', {
      offer: { title: 'Block print kurta, madder red', variant: 'M', price: rupees(1299), inStock: true },
      rows: [{ ...kurta, region: 'product' }],
    }),
    makeObservation(1, 'cart', { rows: [kurta, cover, { label: 'Total', amount: rupees(1398) }] }),
    makeObservation(2, 'address', { rows: [{ label: 'Total', amount: rupees(1398) }] }),
    makeObservation(3, 'payment', { rows: [kurta, cover, platform, { label: 'Total', amount: rupees(1427) }] }),
  ]);
