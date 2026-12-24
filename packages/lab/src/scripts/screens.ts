// The id by which a script knows which screen it is on.
import type { Place } from '../shop.ts';

const IDS: Readonly<Record<Place, string>> = {
  product: 'buy-box',
  bag: 'bag-items',
  phone: 'phone-box',
  otp: 'otp-box',
  gate: 'gate-form',
  address: 'address-fields',
  payment: 'pay-methods',
  club: 'club-plans',
  join: 'join-form',
  account: 'account-menu',
  leave: 'leave-form',
};
export const screenId = (place: Place) => IDS[place];
