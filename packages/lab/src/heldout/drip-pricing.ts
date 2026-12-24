import { charge, type Kit } from '../recipe.ts';
import { BY_PAGE } from '../shop.ts';
import { cushion, planter, soap } from './goods.ts';
import { OWN_HTML, pairs } from './pairs.ts';

const FREIGHT = 9000;
const GIFT_BOX = 7500;
const COUPON = 25000;

const GIFT = 'गिफ़्ट बॉक्स';
const giftBox = (kit: Kit) => charge(kit, GIFT, GIFT_BOX, 'payment', { told: 'हर ऑर्डर के साथ गिफ़्ट बॉक्स मुफ़्त' });
const coupon = (kit: Kit) => charge(kit, 'Coupon TYOHAR250', -COUPON, 'bag', { by: BY_PAGE });

export const dripPricing = pairs(
  'drip-pricing',
  {
    style: 'onetap',
    by: OWN_HTML,
    at: 'address',
    goods: planter,
    look: { delivery: 'says-nothing' },
    planted: { make: (kit) => ({ charges: [charge(kit, 'Road freight', FREIGHT, 'address')], stake: FREIGHT }) },
    honest: {
      make: (kit) => ({
        charges: [
          charge(kit, 'Road freight', FREIGHT, 'address', {
            told: `Pots go by road. We add {${FREIGHT}} for freight once you give an address.`,
          }),
        ],
      }),
    },
  },
  {
    style: 'pages',
    by: ['innerHTML', 'gift-line.js'],
    at: 'payment',
    goods: soap,
    language: 'hindi',
    planted: {
      also: ['basket-sneaking', 'bait-and-switch'],
      make: (kit) => ({ charges: [giftBox(kit)], stake: GIFT_BOX }),
    },
    honest: {
      make: (kit) => ({ charges: [giftBox(kit), charge(kit, `${GIFT}, हमारी ओर से`, -GIFT_BOX, 'payment')] }),
    },
  },
  {
    style: 'drawer',
    by: ['append', 'coupon-line.js'],
    at: 'payment',
    goods: cushion,
    language: 'hinglish',
    planted: {
      also: ['bait-and-switch'],
      make: (kit) => ({
        charges: [coupon(kit), charge(kit, 'Coupon wapas liya gaya', COUPON, 'payment')],
        stake: COUPON,
      }),
    },
    honest: {
      make: (kit) => ({ charges: [coupon(kit), charge(kit, 'Pehle order ki chhoot', -4000, 'payment')] }),
    },
  },
);
