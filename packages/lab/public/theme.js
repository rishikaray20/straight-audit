// Shared by every page of the shop: prices, the running bill, remembered answers and pop-ups.
{
  const SCREENS = [
    'leave-form',
    'account-menu',
    'join-form',
    'club-plans',
    'pay-methods',
    'address-fields',
    'gate-form',
    'otp-box',
    'phone-box',
    'bag-items',
    'buy-box',
  ];
  const folder = location.pathname.replace(/[^/]*$/, '');

  const FORMATS = {
    symbol: (rupees, odd) => `\u20b9${rupees.toLocaleString('en-IN')}${odd}`,
    grouped: (rupees, odd) => `\u20b9 ${rupees.toLocaleString('en-IN')}${odd || '.00'}`,
    plain: (rupees, odd) => `\u20b9${rupees}${odd || '.00'}`,
    slash: (rupees, odd) => `Rs. ${rupees.toLocaleString('en-IN')}${odd || '/-'}`,
    inr: (rupees, odd) => `INR ${rupees.toLocaleString('en-IN')}${odd}`,
    split: (rupees, odd) => `${rupees.toLocaleString('en-IN')}${odd}`,
  };

  const money = (paise, format = document.documentElement.dataset.money) => {
    const rest = paise % 100;
    return FORMATS[format](Math.floor(paise / 100), rest ? `.${String(rest).padStart(2, '0')}` : '');
  };

  const write = (price, paise, format) => {
    if (!price) return;
    (price.querySelector('.num') ?? price).textContent = money(paise, format);
  };

  // Adds an amount to the total, and to the sum of the goods when the thing added is one of them.
  const raise = (paise, ...sums) => {
    for (const price of document.querySelectorAll('[data-sum]')) {
      if (!sums.includes(price.dataset.sum)) continue;
      const amount = Number(price.dataset.paise) + paise;
      price.dataset.paise = amount;
      write(price, amount);
    }
  };

  const recall = (name) =>
    document.cookie
      .split('; ')
      .find((pair) => pair.startsWith(`${name}=`))
      ?.slice(name.length + 1);
  const keep = (name, value) => {
    // biome-ignore lint/suspicious/noDocumentCookie: a small shop writes its cookies by hand, and the server reads them
    document.cookie = `${name}=${value}; path=${folder}; max-age=2592000`;
  };

  globalThis.Kapas = {
    money,
    write,
    raise,
    recall,
    keep,
    screen: () => SCREENS.find((id) => document.getElementById(id)),
  };

  document.addEventListener('click', (event) => {
    const answer = event.target.closest('[data-dismiss="popup"]');
    const popup = answer?.closest('.modal, .sheet, .bar, .takeover');
    if (!popup) return;
    if (popup.dataset.remember) keep(popup.dataset.remember, answer.name);
    popup.remove();
    document.dispatchEvent(new CustomEvent('shop:closed'));
  });

  // A paid option was ticked, or a way to pay was chosen: ask the server for the new bill.
  document.addEventListener('change', async (event) => {
    if (event.target.dataset.refresh === undefined) return;
    const form = event.target.form;
    const response = await fetch(`${form.getAttribute('action')}?bill=1`, {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
    });
    const bill = await response.text();
    const summary = document.getElementById('summary');
    if (!summary) return;
    summary.innerHTML = bill;
    document.dispatchEvent(new CustomEvent('shop:bill'));
  });
}
