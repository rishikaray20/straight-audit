// Times the analysis of a 60-observation journey, and the check of its pack, against parsing and hashing the same
// text. Prints JSON. Run it from the root of the repository.
import { measurePackCost } from './results/pack-cost.ts';

const { analysis, check, ...about } = await measurePackCost(25);
console.log(JSON.stringify({ unit: 'ms', target: 5, ...about, wall: { analysis, check } }, null, 2));
