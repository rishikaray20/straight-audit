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

export const RECIPES: readonly Recipe[] = [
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
