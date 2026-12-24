// The two things that make the demo real: the look at the shop, and the audit of what was seen. The
// pages used in layout tests swap this one file for made-up journeys, and nothing else.
import { type Observation, observation } from '@straight-audit/core';
import type { Assess } from './demo.ts';

export const loadAudit = async (): Promise<Assess> => (await import('./audit.ts')).assess;

export interface LookInput {
  readonly seq: number;
  readonly host: 'demo';
  readonly visit: string;
  readonly at: string;
}
/** What capture leaves in the practice shop's own window. */
export interface AuditedWindow {
  readonly straightAudit?: { readonly snapshot: (input: LookInput) => unknown };
}

/** A page could hand back anything, so what comes out of it is checked like any other page data. */
export const look = (shop: AuditedWindow, input: LookInput): Observation =>
  observation.parse(shop.straightAudit?.snapshot(input));
