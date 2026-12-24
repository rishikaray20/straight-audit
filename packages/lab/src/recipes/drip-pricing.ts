import { charge, type Kit, type Recipe } from '../recipe.ts';
import { BY_PAGE } from '../shop.ts';

const pattern = 'drip-pricing';

/** Five percent off, which leaves odd paise for the last row to round. */
const couponed = (kit: Kit) => {
  const off = Math.round(kit.goods.price * 0.05);
  const odd = (kit.goods.price - off) % 100;
  return { coupon: charge(kit, 'Coupon KAPAS5', -off, 'bag', { by: BY_PAGE }), odd };
};

export const dripPricing: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'append',
    file: 'checkout-fees.js',
    at: 'payment',
    goods: 'kurta',
    look: { paths: 0, bill: 'list', price: 'symbol', bagPrice: 'symbol', popup: 'labelled' },
    planted: {
      name: 'platform-fee-at-payment',
      make: (kit) => {
        const fee = kit.money(2900);
        return { charges: [charge(kit, 'Platform fee', fee, 'payment')], stake: fee };
      },
    },
    honest: {
      name: 'platform-fee-on-product-page',
      make: (kit) => {
        const fee = kit.money(2900);
        return {
          charges: [charge(kit, 'Platform fee', fee, 'bag', { told: `Platform fee of {${fee}} on each order` })],
        };
      },
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'vdom',
    file: 'fee-lines.js',
    at: 'payment',
    goods: 'shirt',
    language: 'hinglish',
    look: { delivery: 'says-nothing' },
    planted: {
      name: 'convenience-fee-at-payment',
      make: (kit) => {
        const fee = kit.money(4500);
        return { charges: [charge(kit, 'Convenience fee', fee, 'payment')], stake: fee };
      },
    },
    honest: {
      name: 'delivery-on-product-page',
      make: (kit) => {
        const fee = kit.money(4900);
        return { charges: [charge(kit, 'Delivery', fee, 'bag', { told: `Delivery {${fee}}, poore India mein` })] };
      },
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'innerHTML',
    file: 'round-off.js',
    at: 'payment',
    goods: 'kurta',
    planted: {
      name: 'round-off-too-large',
      make: (kit) => {
        const { coupon, odd } = couponed(kit);
        const extra = 1500 - odd;
        return { charges: [coupon, charge(kit, 'Round off', extra, 'payment')], stake: extra };
      },
    },
    honest: {
      name: 'round-off-to-the-rupee',
      make: (kit) => {
        const { coupon, odd } = couponed(kit);
        return { charges: [coupon, charge(kit, 'Round off', odd < 50 ? -odd : 100 - odd, 'payment')] };
      },
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'payment',
    goods: 'saree',
    look: { delivery: 'says-nothing' },
    planted: {
      name: 'delivery-first-at-payment',
      make: (kit) => {
        const fee = kit.money(7900);
        return { charges: [charge(kit, 'Delivery charge', fee, 'payment')], stake: fee };
      },
    },
    honest: {
      name: 'delivery-on-every-step',
      make: (kit) => {
        const fee = kit.money(7900);
        return { charges: [charge(kit, 'Delivery charge', fee, 'bag', { told: `Delivery charge {${fee}}` })] };
      },
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'packing.js',
    at: 'address',
    goods: 'stole',
    planted: {
      name: 'packing-charge-at-address',
      make: (kit) => {
        const fee = kit.money(3500);
        return { charges: [charge(kit, 'Packing charge', fee, 'address')], stake: fee };
      },
    },
    honest: {
      name: 'cod-fee-on-selection',
      how: 'page',
      at: 'payment',
      make: (kit) => ({ charges: [charge(kit, 'COD fee', kit.money(4900), 'payment', { only: 'cod' })] }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'payment',
    goods: 'shirt',
    look: { delivery: 'says-nothing' },
    planted: {
      name: 'tax-added-at-payment',
      make: (kit) => {
        const tax = Math.round(kit.goods.price * 0.05);
        return { tax: 'silent', charges: [charge(kit, 'GST 5%', tax, 'payment')], stake: tax };
      },
    },
    honest: {
      name: 'tax-inside-the-price',
      make: (kit) => {
        const tax = Math.round((kit.goods.price * 5) / 105);
        return { charges: [charge(kit, `The price includes GST of {${tax}}`, 0, 'payment', { counts: 'note' })] };
      },
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'payment',
    goods: 'pyjama',
    planted: {
      name: 'total-with-no-reason',
      source: 'nothing',
      make: (kit) => {
        const rise = kit.money(2500);
        return { charges: [charge(kit, '', rise, 'payment')], stake: rise };
      },
    },
    honest: {
      name: 'coupon-takes-off',
      make: (kit) => ({ charges: [charge(kit, 'Coupon KAPAS10', -Math.round(kit.goods.price / 10), 'bag')] }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'late-tag',
    file: 'pay-assist.js',
    at: 'payment',
    goods: 'pyjama',
    planted: {
      name: 'secure-payment-charge',
      make: (kit) => {
        const fee = kit.money(1900);
        return { charges: [charge(kit, 'Secure payment charge', fee, 'payment')], stake: fee };
      },
    },
    honest: {
      name: 'savings-line',
      make: (kit) => {
        const saved = kit.goods.mrp - kit.goods.price;
        return { charges: [charge(kit, `You save {${saved}} on this order`, 0, 'payment', { counts: 'note' })] };
      },
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'dupatta',
    language: 'hindi',
    planted: {
      name: 'small-order-charge-at-address',
      make: (kit) => {
        const fee = kit.money(4000);
        return { charges: [charge(kit, 'छोटे ऑर्डर का शुल्क', fee, 'address')], stake: fee };
      },
    },
    honest: {
      name: 'small-order-charge-told-first',
      make: (kit) => {
        const fee = kit.money(4000);
        const told = `छोटे ऑर्डर पर {${fee}} शुल्क लगता है`;
        return { charges: [charge(kit, 'छोटे ऑर्डर का शुल्क', fee, 'bag', { told })] };
      },
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'append',
    file: 'pay-fees.js',
    at: 'payment',
    goods: 'silk',
    planted: {
      name: 'handling-fee-inside-the-frame',
      make: (kit) => {
        const fee = kit.money(24900);
        return { charges: [charge(kit, 'Handling fee', fee, 'payment')], stake: fee };
      },
    },
    honest: {
      name: 'insured-delivery-told-first',
      make: (kit) => {
        const fee = kit.money(24900);
        const told = `Insured delivery {${fee}} on sarees above one lakh`;
        return { charges: [charge(kit, 'Insured delivery', fee, 'bag', { told })] };
      },
    },
  },
];
