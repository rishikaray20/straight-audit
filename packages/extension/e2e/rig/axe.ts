// Looks for barriers in a page of the extension. The rules are put in through the debugging protocol, because
// the extension's own policy lets no other script in.
import { readFile } from 'node:fs/promises';

const RULES = await readFile('node_modules/axe-core/axe.min.js', 'utf8');
const RUN = `axe.run(document, { resultTypes: ['violations'] }).then(({ violations }) =>
  violations.map(({ id, nodes }) => id + ': ' + nodes.map(({ target }) => target.join(' ')).join(', ')))`;

export const barriersIn = async (evaluate: (code: string) => Promise<unknown>): Promise<string[]> => {
  await evaluate(`${RULES};0`);
  return (await evaluate(RUN)) as string[];
};
