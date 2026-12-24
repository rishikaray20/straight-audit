// A small shop with separate pages. What is typed on the address page is kept by the shop, as shops do, and
// shown again further on without any words that announce it.
const saved = (key) => sessionStorage.getItem(key) ?? '';
for (const place of document.querySelectorAll('[data-saved]')) place.textContent = saved(place.dataset.saved);
if (document.body.dataset.greets !== undefined && saved('name')) document.title = `${saved('name')}, almost done`;
document.querySelector('form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  for (const field of event.target.elements) if (field.name) sessionStorage.setItem(field.name, field.value);
  location.href = event.target.dataset.next;
});
