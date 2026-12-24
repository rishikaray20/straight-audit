export interface ZippedFile {
  readonly name: string;
  readonly data: Buffer;
}
export const zip: (files: readonly ZippedFile[]) => Buffer;
