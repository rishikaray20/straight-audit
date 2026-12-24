import { assess, openPack, type PackData, packData, verifyPack } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { Report } from '../report/index.ts';
import { Sheet } from '../report/sheet.tsx';
import { browserSha256 } from './sha256.ts';

const parsePack = (text: string): PackData | null => {
  try {
    return packData.parse(JSON.parse(text));
  } catch {
    return null;
  }
};

const Unreadable = () => (
  <Sheet tested={0} total={13}>
    <div class="leaf">
      <h1 class="leaf-title">{say('viewer.unreadable.title')}</h1>
      <p class="report-when">{say('viewer.unreadable.line')}</p>
    </div>
  </Sheet>
);

/** A pack file as a report. The data is checked against the contract before any of it is drawn. */
export const Viewer = ({ text }: { readonly text: string }) => {
  const pack = parsePack(text);
  if (!pack) return <Unreadable />;
  const { dossier, assessment } = openPack(pack);
  return (
    <Report
      pack={pack}
      dossier={dossier}
      assessment={assessment ?? assess(dossier)}
      shots={pack.shots}
      onCheck={() => verifyPack(text, browserSha256)}
    />
  );
};
