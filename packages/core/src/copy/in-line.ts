// Text from a page can carry characters that turn the reading direction around. In the middle of a sentence
// they would also turn the amount after them, and 1,299 would be read as 992,1. The records keep these
// characters. Sentences, and names shown beside an amount, do without.
const TURNS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

export const inLine = (text: string): string => text.replace(TURNS, '');
