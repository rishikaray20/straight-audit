// Scripts that open pop-ups: once until answered, or again and again.
import { type Place, type Popup, reached, type Shop } from '../shop.ts';
import { popupTree } from '../views/popup.ts';
import { insertion } from './code.ts';
import { screenId } from './screens.ts';

const countsOf = (at: readonly Place[]) =>
  Object.fromEntries([...new Set(at)].map((place) => [screenId(place), at.filter((other) => other === place).length]));

const OPENED = (statements: string) => `    if (added && added.isConnected) return;
    var place;
${statements}`;

const byShopper = (popup: Popup, statements: string) => `(function () {
  var added;
  document.addEventListener('click', function (event) {
    if (!event.target.closest('#${popup.name}-link')) return;
${OPENED(statements)}
  });
})();
`;

const byItself = (popup: Popup, statements: string) => `(function () {
  var opens = ${JSON.stringify(countsOf(popup.at))};
  var shown = 0;
  var added;
  function open() {
    var screen = Kapas.screen();
    if (shown >= (opens[screen] || 0)) return;
${popup.after === 'remembers' ? `    if (Kapas.recall('${popup.name}')) return;\n` : ''}${OPENED(statements)}
    shown += 1;
  }
  document.addEventListener('shop:view', function () {
    shown = 0;
    open();
  });
  document.addEventListener('shop:closed', function () { setTimeout(open, 300); });
  open();
})();
`;

export const popupCode = (shop: Shop, popup: Popup): string => {
  const statements = insertion(popup.by.how, popup.into ?? 'popups', popupTree(shop, popup))
    .map((line) => `    ${line}`)
    .join('\n');
  return popup.opener === undefined ? byItself(popup, statements) : byShopper(popup, statements);
};

/** Places from `from` on, for things that stay in the bill once they are in it. */
export const onwards = (from: Place): Place[] =>
  (['bag', 'address', 'payment'] as const).filter((place) => reached(from, place));
