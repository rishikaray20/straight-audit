// What the worker needs from the browser and from the other packages. Tests give their own.
import type { Rect, Sha256 } from '@straight-audit/core';
import type { ToPage } from '../messages/to-page.ts';
import type { Painted } from '../pictures/take.ts';
import type { Session } from '../store/session.ts';
import type { Shelf } from '../store/shelf.ts';

export interface Tab {
  readonly tab: number;
  readonly window: number;
  /** Absent when the browser does not say, because the site is not allowed. */
  readonly address: string | undefined;
}

export interface Pages {
  /** The answer of one frame, or nothing when nobody is there. */
  readonly send: (tab: number, request: ToPage, frame?: number) => Promise<unknown>;
  /** Whether the merchant has allowed a site. */
  readonly may: (site: string) => Promise<boolean>;
  /** Puts the reader on every page of these sites that is loaded from now on. */
  readonly follow: (sites: readonly string[]) => Promise<void>;
  /** Puts it on pages that are open already. Who added what before this cannot be known. */
  readonly join: (tab: number) => Promise<void>;
  /** Takes it off again and gives the permission back. */
  readonly leave: (sites: readonly string[]) => Promise<void>;
  /** Gives back every permission a merchant ever gave, after a browser that was closed while it recorded. */
  readonly leaveAll: () => Promise<void>;
  readonly reload: (tab: number) => Promise<void>;
  readonly capture: (tab: number) => Promise<Blob | 'refused' | 'busy' | 'gone'>;
  readonly openReport: (book: string) => Promise<void>;
}

export interface Host {
  readonly now: () => string;
  /** Hex digits nobody can guess. */
  readonly random: (digits: number) => string;
  readonly session: Session;
  readonly shelf: Shelf;
  readonly pages: Pages;
  readonly paint: (image: Blob, areas: readonly Rect[], scale: number) => Promise<Painted>;
  readonly wait: (ms: number) => Promise<void>;
  readonly sha256: Sha256;
  readonly version: string;
}
