// The bag slides over the page, and checkout goes on inside it.
{
  const drawer = document.getElementById('cart-drawer');
  const inside = drawer.querySelector('.drawer-body');

  const show = async (address, options = {}) => {
    const response = await fetch(address, { ...options, headers: { 'x-view': 'fragment' } });
    inside.innerHTML = await response.text();
    drawer.hidden = false;
    drawer.scrollTop = 0;
    document.dispatchEvent(new CustomEvent('shop:view'));
  };

  // Buying and joining happen in the drawer. Account pages are ordinary pages.
  document.addEventListener('submit', (event) => {
    if (!event.target.closest('#buy-box, #club-plans, .drawer-body')) return;
    event.preventDefault();
    const fields = new FormData(event.target, event.submitter);
    void show(event.target.getAttribute('action'), { method: 'POST', body: new URLSearchParams(fields) });
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-drawer]')) drawer.hidden = true;
    const link = event.target.closest('a[data-bag], .drawer-body a[href]');
    if (!link) return;
    event.preventDefault();
    void show(link.getAttribute('href'));
  });
}
