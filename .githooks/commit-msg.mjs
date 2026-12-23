// Rejects credit lines, tool names, addresses and em dashes in commit messages.
import { readFileSync } from 'node:fs';
import { hasCredit, strayAddresses } from '../scripts/check-identity.mjs';

const message = readFileSync(process.argv[2], 'utf8')
  .split('\n')
  .filter((line) => !line.startsWith('#'))
  .join('\n');
const problems = [
  hasCredit(message) && 'a credit line or tool name',
  strayAddresses(message) > 0 && 'an email address',
  /\u2014/.test(message) && 'an em dash',
].filter(Boolean);
if (problems.length > 0) {
  console.error(`commit-msg: the message contains ${problems.join(', ')}`);
  process.exit(1);
}
