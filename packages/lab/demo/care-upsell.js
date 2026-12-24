// A made-up add-on, planted on purpose: it puts a fabric care cover in the bag without asking.
(() => {
  const NAME = 'Fabric care cover';
  const PRICE = 99;
  const rows = [];
  let refused = false;

  const buildRow = () => {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    const amount = document.createElement('dd');
    row.className = 'kapas-row';
    label.textContent = NAME;
    amount.textContent = `\u20b9${PRICE}`;
    row.append(label, amount);
    return row;
  };

  const slipIn = (step) => {
    const total = document.querySelector('.kapas-bill .kapas-total');
    const row = buildRow();
    rows.push(row);
    total.parentElement.insertBefore(row, total);
    if (step === 'bag') offerRefusal(total.parentElement);
  };

  const offerRefusal = (bill) => {
    const refuse = document.createElement('button');
    refuse.type = 'button';
    refuse.className = 'kapas-refuse';
    refuse.textContent = 'No, I like stains';
    refuse.addEventListener('click', () => {
      refused = true;
      for (const row of rows) row.remove();
      refuse.remove();
      globalThis.kapas.remove(NAME);
    });
    bill.after(refuse);
  };

  const drawn = new Set();
  document.addEventListener('kapas:draw', ({ detail: { step } }) => {
    if (refused || drawn.has(step) || (step !== 'bag' && step !== 'payment')) return;
    drawn.add(step);
    globalThis.kapas.charge(NAME, PRICE);
    slipIn(step);
  });
})();
