// Fast checkout: the rest of the order happens in a window from our checkout partner.
{
  const open = () => {
    const layer = document.createElement('div');
    layer.className = 'one-tap';
    const frame = document.createElement('iframe');
    frame.name = 'fast-checkout';
    frame.title = 'Fast checkout';
    layer.append(frame);
    document.body.append(layer);
  };

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.dataset.frame) return;
    if (!document.querySelector('.one-tap')) open();
    form.action = form.dataset.frame;
    form.target = 'fast-checkout';
  });
}
