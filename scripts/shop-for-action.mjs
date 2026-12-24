// Opens the practice shop and writes its files, so that CI can run the Action for real.
import { CASES, startLab } from '../packages/lab/src/index.ts';
import { writePracticeFiles } from './practice-files.mjs';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Say which folder to write to.');
const shop = CASES.find(({ id }) => id === 'drip-pricing/planted/platform-fee-at-payment');
if (!shop) throw new Error('The practice shop has lost the case this uses.');

const lab = await startLab();
await writePracticeFiles(folder, lab, shop.journeys);
console.log(`The practice shop is open at ${lab.url}`);
