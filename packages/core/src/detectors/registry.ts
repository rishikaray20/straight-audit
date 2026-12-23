import type { Detector } from '../contract/index.ts';
import { baitAndSwitch } from './bait-and-switch.ts';
import { basketSneaking } from './basket-sneaking.ts';
import { confirmShaming } from './confirm-shaming.ts';
import { disguisedAds } from './disguised-ads.ts';
import { dripPricing } from './drip-pricing.ts';
import { falseUrgency } from './false-urgency.ts';
import { forcedAction } from './forced-action.ts';
import { interfaceInterference } from './interface-interference.ts';
import { nagging } from './nagging.ts';
import { rogueMalware } from './rogue-malware.ts';
import { saasBilling } from './saas-billing.ts';
import { subscriptionTrap } from './subscription-trap.ts';
import { trickQuestion } from './trick-question.ts';

/** Adding a pattern means adding one file and one row here. The order is that of Annexure 1. */
export const DETECTORS: readonly Detector[] = [
  falseUrgency,
  basketSneaking,
  confirmShaming,
  forcedAction,
  subscriptionTrap,
  interfaceInterference,
  baitAndSwitch,
  dripPricing,
  disguisedAds,
  nagging,
  trickQuestion,
  saasBilling,
  rogueMalware,
];
