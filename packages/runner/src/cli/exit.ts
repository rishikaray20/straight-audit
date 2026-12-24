// What a script or a pull request can rely on. These numbers are documented and do not change.
export const EXIT = { nothingNew: 0, somethingNew: 1, wrongUse: 2, notFinished: 3 } as const;
export type Exit = (typeof EXIT)[keyof typeof EXIT];

/** The command was used wrongly, or a file it needs is not there. The message is a finished sentence. */
export class WrongUse extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WrongUse';
  }
}
