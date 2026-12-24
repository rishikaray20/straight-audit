// Takes the place of src/journey/live.ts in the scenes build. `?scripts=3` chooses the journey.
import type { Observation } from '@straight-audit/core';
import type { Assess } from '../src/journey/demo.ts';
import type { AuditedWindow, LookInput } from '../src/journey/live.ts';
import { assessMadeUp, observe } from './journeys.ts';

export type { AuditedWindow, LookInput };

const scripts = Number(new URLSearchParams(location.search).get('scripts') ?? 2);

export const look = (_: AuditedWindow, { seq, visit }: LookInput): Observation => observe(seq, scripts, visit);
export const loadAudit =
  async (): Promise<Assess> =>
  ({ purchase }) =>
    assessMadeUp(purchase?.observations ?? [], scripts);
