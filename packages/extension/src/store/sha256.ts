import type { Sha256 } from '@straight-audit/core';

const hex = (byte: number) => byte.toString(16).padStart(2, '0');

export const sha256: Sha256 = async (text) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), hex).join('');
