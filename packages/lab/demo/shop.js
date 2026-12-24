// The shop's own script. It shows one step at a time, keeps the bill, and tells other scripts when a
// step has been drawn, as shop themes do. The rows it is built with come from the page itself.
const PRICE = 1299;
const STEPS = [
  { name: 'product', next: 'Add to bag' },
  { name: 'bag', next: 'Continue to address' },
  { name: 'address', next: 'Continue to payment' },
  { name: 'payment', next: 'Pay (we stop here)' },
];
const home = new URL('.', location.href);
const next = document.getElementById('next');
const sections = new Map(
  [...document.querySelectorAll('[data-step]')].map((section) => [section.dataset.step, section]),
);
const extras = new Map();
let current = 0;

// Only the step in view stays in the page, as in any shop with one page a step.
for (const section of [...sections.values()].slice(1)) {
  section.hidden = false;
  section.remove();
}

const showRupees = (amount) => `\u20b9${amount.toLocaleString('en-IN')}`;
const addUp = () => {
  const total = [...extras.values()].reduce((sum, amount) => sum + amount, PRICE);
  for (const cell of sections.get(STEPS[current].name).querySelectorAll('[data-total]'))
    cell.textContent = showRupees(total);
};
const tell = (name) => document.dispatchEvent(new CustomEvent(name, { detail: { step: STEPS[current].name } }));

const show = (index) => {
  const from = sections.get(STEPS[current].name);
  const to = sections.get(STEPS[index].name);
  current = index;
  if (from !== to) from.replaceWith(to);
  next.textContent = STEPS[index].next;
  document.getElementById('bag-count').textContent = index === 0 ? '0' : '1';
  history.replaceState(null, '', new URL(STEPS[index].name, home));
  tell('kapas:draw');
  addUp();
  tell('kapas:step');
};

next.addEventListener('click', () => {
  if (current === STEPS.length - 1) tell('kapas:pay');
  else show(current + 1);
});

globalThis.kapas = {
  /** Adds an amount to the bill under a name, or takes it away again. */
  charge: (name, amount) => extras.set(name, amount),
  remove: (name) => {
    extras.delete(name);
    addUp();
    tell('kapas:step');
  },
  show: (name) => show(STEPS.findIndex((step) => step.name === name)),
  step: () => STEPS[current].name,
};
