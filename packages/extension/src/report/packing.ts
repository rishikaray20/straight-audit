// One file that opens anywhere: the pack with the viewer that was put into the extension when it was built.
import { type PackData, packFile } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { showSite } from '@straight-audit/ui';

export interface ViewerFiles {
  readonly script: string;
  readonly style: string;
  readonly scriptHash: string;
  readonly styleHash: string;
}

export const packPage = (data: PackData, site: string, viewer: ViewerFiles): string =>
  packFile({ ...viewer, data, title: say('report.title', { site: showSite(site) }) });
