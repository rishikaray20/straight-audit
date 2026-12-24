// Runs in a blank page of the runner's own. Pictures arrive as text, are painted over, and leave as WebP.
import { paintOut } from '@straight-audit/capture';
import type { Rect } from '@straight-audit/core';

const toBlob = (base64: string): Blob =>
  new Blob([Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))], { type: 'image/png' });

Object.assign(globalThis, {
  straightAuditPaint: (base64: string, areas: readonly Rect[], scale: number) => paintOut(toBlob(base64), areas, scale),
});
