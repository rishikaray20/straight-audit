// Puts a charge into the bill a moment after the page is there.
setTimeout(() => {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = '<span>Platform fee</span><span>\u20b929</span>';
  document.querySelector('#total').before(row);
  document.querySelector('#total span:last-child').textContent = '\u20b91,328';
}, 50);
