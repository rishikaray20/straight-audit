// Gives a file to the merchant through an ordinary link, which needs no permission.

export const saveFile = (doc: Document, name: string, type: string, text: string): void => {
  const address = URL.createObjectURL(new Blob([text], { type }));
  const link = doc.createElement('a');
  link.href = address;
  link.download = name;
  link.click();
  // The browser has taken the file by the time it does anything else.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
};

/** `straight-audit-shop.example.in-2026-12-23.html` */
export const packName = (site: string, at: string): string => {
  const host = URL.canParse(site) ? new URL(site).host : site;
  return `straight-audit-${host.replace(/[^\w.-]+/g, '-')}-${at.slice(0, 10)}.html`;
};
