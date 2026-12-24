// A very small virtual DOM: h() describes, render() draws at the end of a parent.
{
  const SVG = 'http://www.w3.org/2000/svg';

  const h = (tag, attrs, ...kids) => ({ tag, attrs: attrs || {}, kids });

  const create = (node, space) => {
    if (typeof node === 'string') return document.createTextNode(node);
    const inside = node.tag === 'svg' ? SVG : space;
    const element = inside ? document.createElementNS(inside, node.tag) : document.createElement(node.tag);
    for (const [name, value] of Object.entries(node.attrs)) element.setAttribute(name, value);
    for (const kid of node.kids) element.appendChild(create(kid, inside));
    return element;
  };

  const render = (node, parent) => parent.appendChild(create(node));

  Object.assign(globalThis.Kapas, { h, render });
}
