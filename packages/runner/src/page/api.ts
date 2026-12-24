// What the runner finds in each page: capture's collector, and a helper of its own. Both are put there before
// any script of the page. A page can still tamper with them, so what they say is checked before it is used.
import type { ShopperAction } from '@straight-audit/core';
import type { Told } from '../paying.ts';

export interface LookInput {
  readonly seq: number;
  readonly visit: string;
  readonly at: string;
  readonly typed: readonly string[];
  readonly touched: readonly string[];
  readonly actions: readonly ShopperAction[];
}

/** The way from the document to an element, as places among element siblings. -1 steps into a shadow root. */
export type Place = readonly number[];

export interface Standing {
  /** One place for each document on the way: frames of the same site first, then the element itself. */
  readonly way: readonly Place[];
  /** The address of the document it is in, by which its inline scripts are known. */
  readonly page: string;
}

/** What a control is and what surrounds it, read just before it is used. */
export interface Described extends Told {
  /** Its words as the last look recorded them. */
  readonly recorded: string;
  /** The words of the request or the line it belongs to, when there is one. */
  readonly around: string | null;
  /** True for a box the shopper cannot see, because its label is drawn in its place. */
  readonly isBehindLabel: boolean;
}

export interface FrameRoom {
  readonly place: Place;
  /** The frame within its border, in the window of the page around it. */
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** Where the page inside it begins. Null for a frame that is scaled or turned, where no place inside is known. */
  readonly port: { readonly x: number; readonly y: number } | null;
  readonly isShown: boolean;
  /** True when the page around it can read it, so its content is in that page's own look. */
  readonly isOpen: boolean;
  /** Set when it stands in a window that covers the page: the parts of the last look that are in that window. */
  readonly over: readonly string[] | null;
}

interface Area {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Helper {
  /** Resolves when nothing has changed for `quiet` milliseconds, or after `longest`. */
  readonly still: (quiet: number, longest: number) => Promise<void>;
  /** Resolves at the next change, or after `longest`. */
  readonly nextChange: (longest: number) => Promise<void>;
  /** Another text whenever something has changed since it was last asked for. */
  readonly view: () => string;
  readonly look: (input: LookInput) => unknown;
  readonly describe: (element: Element) => Described;
  readonly standingOf: (ids: readonly string[]) => (Standing | null)[];
  readonly roomOf: (frame: Element) => FrameRoom;
  /** What a picture of this page must not show, also in the parts the page keeps closed. */
  readonly areas: (typed: readonly string[]) => Area[];
  /** The words of everything that would have paid and was stopped at the last moment. */
  readonly stopped: () => string[];
}

export interface Collector {
  readonly snapshot: (input: LookInput & { readonly host: 'runner' }) => {
    readonly stage: string;
    readonly controls: readonly { readonly id: string; readonly text: string; readonly kind: string }[];
    readonly dialogs: readonly { readonly id: string; readonly text: string }[];
    readonly items: readonly { readonly id: string; readonly title: string }[];
    readonly rows: readonly { readonly id: string; readonly label: string }[];
  };
  readonly elementOf: (id: string) => Element | null;
  readonly privateAreas: (typed: readonly string[], shadowOf: (element: Element) => ShadowRoot | undefined) => Area[];
}

/** The globals of a prepared page. Code sent to a page has to name them through `globalThis`. */
export interface Prepared {
  readonly straightAudit: Collector;
  readonly straightAuditRunner: Helper;
}
