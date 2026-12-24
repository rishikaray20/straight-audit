// An address writes a name with codes for its spaces and for every letter that is not a plain one, and an
// address inside another one is written that way twice.

const decodeCodes = (codes: string): string =>
  new TextDecoder().decode(Uint8Array.from(codes.slice(1).split('%'), (code) => Number.parseInt(code, 16)));

const MOST_ROUNDS = 3;

/** As a person reads it. What is not a code, or not the code of any letter, never makes this fail. */
export const readAddress = (address: string): string => {
  let text = address;
  for (let round = 0; round < MOST_ROUNDS; round += 1) text = text.replace(/(?:%[\da-f]{2})+/gi, decodeCodes);
  return text;
};
