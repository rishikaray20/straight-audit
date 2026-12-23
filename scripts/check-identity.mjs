// Fails when a personal address, a home directory path or a credit line reaches history,
// the tree or anything we build. Values that match are never printed.
import { execFileSync } from 'node:child_process';
import { allFiles, finish, git, readBytes } from './tree.mjs';

const ALLOWED = ['users.noreply.github.com', 'example.com', 'example.in'];
const ADDRESS = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
const ASSET = /\.(png|jpe?g|webp|svg|gif|js|mjs|ts|css|json)$/i;
const HOME = /(?:\/(?:home|Users)\/|[A-Z]:\\+Users\\+)[A-Za-z0-9._-]+/;
const CREDIT =
  /co-authored-by|generated with|\b(claude|anthropic|chatgpt|openai|copilot|gemini|codex|cursor|windsurf|devin)\b/i;

const isAllowed = (address, domain) =>
  address === 'noreply@github.com' || ALLOWED.includes(domain.toLowerCase()) || ASSET.test(address);

export const strayAddresses = (text) =>
  [...text.matchAll(ADDRESS)].filter(([address, domain]) => !isAllowed(address, domain)).length;

export const hasHomePath = (text) => HOME.test(text);
export const hasCredit = (message) => CREDIT.test(message);
export const isNoreply = (address) => address === 'noreply@github.com' || address.endsWith('@users.noreply.github.com');

const globalConfig = (key) => {
  try {
    return execFileSync('git', ['config', '--global', key], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};

const OWN_NAMES = /^(rishika|ray|rishikaray|rishika\.ray|rishikaray20)$/i;

// The machine may belong to someone else, so its global identity is a value to look for, not to use.
const foreignMarks = () => {
  const email = globalConfig('user.email');
  const name = globalConfig('user.name');
  const local = email.split('@')[0] ?? '';
  const marks = [];
  if (email && !isNoreply(email)) marks.push(email);
  if (local && !OWN_NAMES.test(local) && !isNoreply(email)) marks.push(local);
  if (name && name !== 'Rishika Ray') marks.push(name);
  return marks.map((mark) => mark.toLowerCase());
};

const historyProblems = (marks) => {
  const commits = git('log', '--all', '--format=%h%x1f%ae%x1f%ce%x1f%an%x1f%cn%x1f%B%x1e')
    .split('\x1e')
    .map((line) => line.trim());
  const problems = commits.filter(Boolean).flatMap((line) => {
    const [hash, author, committer, authorName, committerName, message] = line.split('\x1f');
    const all = [author, committer, authorName, committerName, message].join(' ').toLowerCase();
    return [
      (!isNoreply(author) || !isNoreply(committer)) &&
        `commit ${hash} has an address that is not a GitHub noreply address`,
      hasCredit(message) && `commit ${hash} has a credit line or tool name in its message`,
      strayAddresses(message) > 0 && `commit ${hash} has an address in its message`,
      marks.some((mark) => all.includes(mark)) && `commit ${hash} carries this machine's global identity`,
    ].filter(Boolean);
  });
  const taggers = git('for-each-ref', 'refs/tags', '--format=%(refname:short)%1f%(taggeremail:trim)')
    .split('\n')
    .filter(Boolean);
  for (const line of taggers) {
    const [tag, email] = line.split('\x1f');
    if (email && !isNoreply(email)) problems.push(`tag ${tag} has an address that is not a GitHub noreply address`);
  }
  return problems;
};

const fileProblems = (path, marks) => {
  const text = readBytes(path);
  const lower = marks.length > 0 ? text.toLowerCase() : '';
  return [
    strayAddresses(text) > 0 && `${path} contains an address outside the allowlist`,
    hasHomePath(text) && `${path} contains a home directory path`,
    marks.some((mark) => lower.includes(mark)) && `${path} contains this machine's global identity`,
  ].filter(Boolean);
};

if (import.meta.main) {
  const marks = foreignMarks();
  finish('identity', [...historyProblems(marks), ...allFiles().flatMap((path) => fileProblems(path, marks))]);
}
