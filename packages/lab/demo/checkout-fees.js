// A made-up add-on, planted on purpose: it adds a fee at the last step, where it is easy to miss.
(() => {
  const NAME = 'Platform fee';
  const PRICE = 29;
  let drawn = false;

  document.addEventListener('kapas:draw', ({ detail: { step } }) => {
    if (step !== 'payment' || drawn) return;
    drawn = true;
    globalThis.kapas.charge(NAME, PRICE);
    const total = document.querySelector('.kapas-bill .kapas-total');
    const row = document.createElement('div');
    row.className = 'kapas-row';
    const label = document.createElement('dt');
    label.textContent = NAME;
    const amount = document.createElement('dd');
    amount.textContent = `\u20b9${PRICE}`;
    row.append(label, amount);
    total.parentElement.insertBefore(row, total);
  });
})();
