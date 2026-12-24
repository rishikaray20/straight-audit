// The held-out shops. They were written from the text of the guidelines by someone who had not read the
// product's rules, and are measured apart from the other cases. Do not tune a rule while looking at them.
import type { Recipe } from '../recipe.ts';
import { baitAndSwitch } from './bait-and-switch.ts';
import { basketSneaking } from './basket-sneaking.ts';
import { confirmShaming } from './confirm-shaming.ts';
import { dripPricing } from './drip-pricing.ts';
import { falseUrgency } from './false-urgency.ts';
import { forcedAction } from './forced-action.ts';
import { interfaceInterference } from './interface-interference.ts';
import { nagging } from './nagging.ts';
import { saasBilling } from './saas-billing.ts';
import { subscriptionTrap } from './subscription-trap.ts';
import { trickQuestion } from './trick-question.ts';

export const HELD_RECIPES: readonly Recipe[] = [
  ...falseUrgency,
  ...basketSneaking,
  ...confirmShaming,
  ...forcedAction,
  ...subscriptionTrap,
  ...interfaceInterference,
  ...baitAndSwitch,
  ...dripPricing,
  ...nagging,
  ...trickQuestion,
  ...saasBilling,
];
