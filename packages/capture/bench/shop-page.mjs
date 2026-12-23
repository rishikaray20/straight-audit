// A listing page of a made-up shop with a bag summary, built to a wanted number of elements.
const card = (
  index,
) => `<li class="card"><a href="/products/${index}"><span class="photo"><img alt="" width="160" height="120"></span>
<h3>Hand block print kurta ${index}</h3></a><p class="by"><span>Sold by</span> <span>Kapas Lane</span></p>
<p class="price"><span>\u20b91,${100 + (index % 800)}</span> <del>\u20b92,${100 + (index % 700)}</del> <span class="off">35% off</span></p>
<p class="stars"><span>4.${index % 9}</span> <span>(${index} reviews)</span></p>
<ul class="sizes"><li>S</li><li>M</li><li>L</li></ul><button type="button">Add to bag</button></li>`;
const row = (label, amount) => `<div class="row"><span>${label}</span><span>${amount}</span></div>`;
const link = (index) => `<li><a href="/c/${index}">Category ${index}</a></li>`;
const list = (count, make) => Array.from({ length: count }, (_, index) => make(index)).join('');

const STYLE = `body{font:16px sans-serif;margin:0}ul{list-style:none;padding:0;margin:0}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.sizes{display:flex;gap:8px}
.row{display:flex;justify-content:space-between}.by{color:#666}button{background:#064;color:#fff;padding:8px}`;

const CARD_ELEMENTS = card(1).match(/<[a-z]/g).length;
const OTHER_ELEMENTS = 260;

export const shopPage = (
  elements,
) => `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>Kurtas</title><style>${STYLE}</style></head>
<body><header><nav><ul>${list(50, link)}</ul></nav></header><main><h1>Kurtas</h1>
<ul class="cards">${list(Math.round((elements - OTHER_ELEMENTS) / CARD_ELEMENTS), card)}</ul>
<aside><h2>Your bag</h2>${row('Block print kurta', '\u20b91,299')}${row('Delivery', '\u20b949')}${row('Total', '\u20b91,348')}</aside>
</main><footer><ul>${list(60, link)}</ul></footer></body></html>`;
