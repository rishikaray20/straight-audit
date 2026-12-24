// A script of the page can draw a field in a part that the page itself may not look into. The browser lets an
// extension in, so what is typed there is found and covered like anywhere else.

/** Asking takes some microseconds, and one press leads to several looks at thousands of elements. */
const FRESH_MS = 500;

/** Nothing inside to see, so something else must draw whatever is on the screen there. */
const isBare = (element: Element): boolean =>
  element.localName.includes('-') || (element.childElementCount === 0 && !element.textContent?.trim());

/** Nothing when the browser gives no answer. Then a part that seems empty is covered whole. */
const ask = (element: Element): ShadowRoot | null | undefined => {
  try {
    return chrome.dom.openOrClosedShadowRoot(element as HTMLElement);
  } catch {
    return undefined;
  }
};

export const createShadowOf = (now: () => number) => {
  const without = new WeakMap<Element, number>();
  return (element: Element): ShadowRoot | null | undefined => {
    const bare = isBare(element);
    if (!bare && now() - (without.get(element) ?? Number.NEGATIVE_INFINITY) < FRESH_MS) return null;
    const root = ask(element);
    if (!bare && root === null) without.set(element, now());
    return root;
  };
};
