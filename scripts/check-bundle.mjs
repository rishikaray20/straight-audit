// Fails when the committed Action bundle differs from the one the sources produce now.
import { finish, git } from './tree.mjs';

const changed = git('status', '--porcelain', '--', 'action/dist').split('\n').filter(Boolean);
finish(
  'bundle',
  changed.map((line) => `${line.slice(3)} is out of date; run make build and commit it`),
);
