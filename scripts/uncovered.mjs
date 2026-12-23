// Lists the lines no test reaches, from the last coverage run. Give a package name to narrow it.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const wanted = process.argv[2] ?? '';
const report = JSON.parse(readFileSync('coverage/coverage-final.json', 'utf8'));

const missedBranches = ({ b, branchMap }) =>
  Object.entries(b).flatMap(([id, counts]) =>
    counts.flatMap((count, index) => {
      const { loc, locations, type } = branchMap[id];
      const line = locations[index].start.line ?? loc.start.line;
      return count === 0 ? [`${type}:${line}`] : [];
    }),
  );
const missedLines = ({ s, statementMap }) =>
  Object.entries(s).flatMap(([id, count]) => (count === 0 ? [`line:${statementMap[id].start.line}`] : []));

for (const [path, file] of Object.entries(report)) {
  const name = relative(process.cwd(), path);
  const missed = [...new Set([...missedLines(file), ...missedBranches(file)])];
  if (missed.length > 0 && name.includes(wanted)) console.log(name, missed.join(' '));
}
