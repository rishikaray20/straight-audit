// The script behind a countdown. Where the end time comes from is the whole difference between a real
// deadline and one that is made up for each visitor.
import type { Countdown, Shop } from '../shop.ts';
import { countdownTree, noteSlot } from '../views/note.ts';
import type { Scene } from '../visit.ts';
import { insertion } from './code.ts';
import { screenId } from './screens.ts';

const SERVER = "return Number(clock.getAttribute('data-ends'));";
const ENDS: Readonly<Record<Extract<Countdown['ends'], string>, string>> = {
  fixed: SERVER,
  session: SERVER,
  load: 'return started + lasts;',
  visitor: `var saved = Number(Kapas.recall('sale_end'));
    if (!saved) {
      saved = Date.now() + lasts;
      Kapas.keep('sale_end', saved);
    }
    return saved;`,
  midnight: 'return new Date().setHours(24, 0, 0, 0);',
};

const FACES: Readonly<Record<Extract<Countdown['clock'], string>, string>> = {
  colon: "clock.textContent = (hours ? two(hours) + ':' : '') + two(minutes) + ':' + two(seconds);",
  words: "clock.textContent = hours + 'h ' + two(minutes) + 'm ' + two(seconds) + 's';",
  hindi: "clock.textContent = hours + ' घंटे ' + two(minutes) + ' मिनट ' + two(seconds) + ' सेकंड';",
  boxes: `[hours, minutes, seconds].forEach(function (count, index) {
      clock.querySelectorAll('b')[index].textContent = two(count);
    });`,
};

const atZero = (shop: Shop, { zero }: Countdown): string => {
  if (zero.does === 'nothing') return '';
  if (!('text' in zero)) {
    return `if (left <= 0) {
      started = Date.now();
      Kapas.keep('sale_end', started + lasts);
      left = lasts;
    }`;
  }
  const raise =
    zero.does === 'raises'
      ? `\n      Kapas.write(document.querySelector('.price-now'), ${shop.product.mrp}, '${shop.look.price}');`
      : '';
  return `if (left <= 0) {
      clock.parentElement.textContent = ${JSON.stringify(zero.text)};${raise}
      return;
    }`;
};

const inserted = (scene: Scene, countdown: Countdown) =>
  countdown.by.how === 'page'
    ? ''
    : `
  function draw() {
    if (Kapas.screen() !== '${screenId(countdown.at)}' || (added && added.isConnected)) return;
    ${insertion(countdown.by.how, noteSlot(countdown.at), countdownTree(scene, countdown)).join('\n    ')}
    tick();
  }
  document.addEventListener('shop:view', draw);
  draw();`;

export const timerCode = (scene: Scene, countdown: Countdown): string => `(function () {
  var lasts = ${countdown.lasts};
  var started = Date.now();
  var added, place;
  function two(count) { return String(count).padStart(2, '0'); }
  function endsAt(clock) {
    ${typeof countdown.ends === 'string' ? ENDS[countdown.ends] : SERVER}
  }
  function tick() {
    var clock = document.getElementById('${countdown.at}-clock');
    if (!clock) return;
    var left = endsAt(clock) - Date.now();
    ${atZero(scene.shop, countdown)}
    left = Math.max(0, Math.floor(left / 1000));
    var hours = Math.floor(left / 3600), minutes = Math.floor(left / 60) % 60, seconds = left % 60;
    ${typeof countdown.clock === 'string' ? FACES[countdown.clock] : countdown.clock.script}
  }${inserted(scene, countdown)}
  document.addEventListener('shop:view', tick);
  tick();
  setInterval(tick, 1000);
})();
`;
