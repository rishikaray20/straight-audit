// A journey as steps to repeat. It is data, not code, and it never holds anything the shopper typed.
import { PURPOSES, STAGES, target } from './journey.ts';
import { exactly, type Infer, integer, list, object, oneOf, optional, tagged, text } from './schema.ts';

const guest = oneOf('name', 'phone', 'email', 'address', 'city', 'state', 'pincode');
export type GuestField = Infer<typeof guest>;

const step = tagged('do', {
  open: object({ do: exactly('open'), path: text(400) }),
  click: object({ do: exactly('click'), target, reach: optional(oneOf(...STAGES)) }),
  choose: object({ do: exactly('choose'), target, option: text(200) }),
  untick: object({ do: exactly('untick'), target }),
  /** Filled from the made-up guest in the merchant's own config. */
  fill: object({ do: exactly('fill'), target, guest }),
  dismiss: object({ do: exactly('dismiss'), target }),
});
export type ReplayStep = Infer<typeof step>;

export const replayScript = object({
  schema: exactly(1),
  site: text(200),
  purpose: oneOf(...PURPOSES),
  steps: list(step, 80),
  /** The day each stage was last recorded by hand, for stages a robot cannot reach. */
  byHand: optional(list(object({ stage: oneOf(...STAGES), day: text(10) }), 10)),
});
export type ReplayScript = Infer<typeof replayScript>;

export const auditConfig = object({
  schema: exactly(1),
  /** Hosts the runner may open. Anything else is refused, whatever the journey says. */
  hosts: list(text(200), 10),
  journeys: list(text(300), 3),
  /** What the report calls the shop. Without it, the report shows the address. */
  name: optional(text(80)),
  pauseMs: optional(integer()),
  guest: object({
    name: text(80),
    phone: text(20),
    email: text(120),
    address: text(200),
    city: text(80),
    state: text(80),
    pincode: text(10),
  }),
});
export type AuditConfig = Infer<typeof auditConfig>;
