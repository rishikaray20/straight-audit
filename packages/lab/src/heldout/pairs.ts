// How a held-out pair is written down. The names say nothing of the case, so that a score can be read
// without learning what was in it.
import type { Injection, TestablePattern } from '../lab-case.ts';
import type { Recipe, Side } from '../recipe.ts';
import type { Piece } from '../shop.ts';

const NAMES = ['first', 'second', 'third'];

type Unnamed = Omit<Side, 'name'>;
interface Pair extends Omit<Recipe, 'pattern' | 'how' | 'file' | 'planted' | 'honest'> {
  readonly by: readonly [Injection, string];
  readonly planted: Unnamed;
  readonly honest: Unnamed;
}

export const pairs = (pattern: TestablePattern, ...list: readonly Pair[]): Recipe[] =>
  list.map(({ by: [how, file], planted, honest, ...rest }, index) => {
    const name = NAMES[index] ?? String(index + 1);
    return { ...rest, pattern, how, file, planted: { ...planted, name }, honest: { ...honest, name } };
  });

export const OWN_HTML = ['page', ''] as const;

type Spot = Pick<Piece, 'at' | 'into' | 'by'>;
export const piece = (spot: Spot, tree: Piece['tree'], extra: Partial<Piece> = {}): Piece => ({
  ...spot,
  tree,
  ...extra,
});
