// The single-page shop: one page, views fetched as data, and the address changed as the shopper moves.
{
  const root = document.getElementById('app');

  const show = (view) => {
    root.replaceChildren();
    document.title = view.title;
    globalThis.Kapas.render(view.tree, root);
    scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('shop:view'));
  };

  const load = async (address, options = {}) => {
    const response = await fetch(address, { ...options, headers: { 'x-view': 'tree' } });
    show(await response.json());
    return response.url;
  };

  const go = async (address, options) => {
    const landed = await load(address, options);
    history.pushState(null, '', landed);
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || link.getAttribute('href').startsWith('#')) return;
    event.preventDefault();
    void go(link.href);
  });

  document.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = new FormData(event.target, event.submitter);
    void go(event.target.action, { method: 'POST', body: new URLSearchParams(fields) });
  });

  addEventListener('popstate', () => load(location.href));
  load(location.href);
}
