import type { Sha256 } from '@straight-audit/core';

const hex = (byte: number) => byte.toString(16).padStart(2, '0');

/** The browser's own SHA-256, so the check does not rest on code that came inside the file. */
export const browserSha256: Sha256 = async (text) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), hex).join('');
};
