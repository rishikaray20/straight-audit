// Turns what was recorded into the one file the merchant keeps.
import { buildPack, type PackData, packFile, type Sha256 } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { Audit } from './audit.ts';
import type { Viewer } from './kit.ts';

export const sealAudit = ({ dossier, shots }: Audit, version: string, sha256: Sha256): Promise<PackData> =>
  buildPack({ dossier, shots: [...shots], version }, sha256);

export const asFile = (data: PackData, viewer: Viewer, site: string): string =>
  packFile({ data, ...viewer, title: say('report.title', { site }) });
