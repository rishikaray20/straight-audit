// Shopify themes wrap each section and app block in an element that carries its id.
import { attributeOf, closest, isElement, parentOf } from '../page/dom.ts';
import { clean, cut } from '../page/text.ts';

const MARKED =
  '[id^="shopify-block-"], [id^="shopify-section-"], [data-shopify-editor-block], [data-shopify-editor-section]';

/** The theme editor writes these as JSON: { "id": "...", "type": "shopify://apps/..." }. */
const fromEditor = (json: string): string => {
  const named = /"type"\s*:\s*"([^"]+)"/.exec(json) ?? /"id"\s*:\s*"([^"]+)"/.exec(json);
  return (named?.[1] ?? '').replaceAll('\\/', '/');
};

/** Most pages have none, and one question for the whole page saves one for each finding. */
export const hasBlocks = (doc: Document): boolean => doc.querySelector(MARKED) !== null;

export const blockOf = (node: Node): string | undefined => {
  const element = isElement(node) ? node : parentOf(node);
  const marked = element && closest(element, MARKED);
  if (!marked) return undefined;
  const editor =
    attributeOf(marked, 'data-shopify-editor-block') ?? attributeOf(marked, 'data-shopify-editor-section') ?? '';
  const id = (attributeOf(marked, 'id') ?? '').replace(/^shopify-(?:block|section)-/, '');
  return cut(clean(fromEditor(editor) || id), 200) || undefined;
};
