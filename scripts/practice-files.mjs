// Writes the files a merchant would write, for the practice shop.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const GUEST = {
  name: 'Asha Verma',
  phone: '9000000000',
  email: 'asha@example.in',
  address: '12 Lake Road',
  city: 'Jaipur',
  state: 'Rajasthan',
  pincode: '302001',
};

/** Gives the path of the config. It is written last, so whoever waits for it can start. */
export const writePracticeFiles = async (folder, { url, frameUrl }, journeys, name) => {
  await mkdir(folder, { recursive: true });
  for (const { purpose, steps } of journeys)
    await writeFile(join(folder, `${purpose}.json`), JSON.stringify({ schema: 1, site: url, purpose, steps }, null, 2));
  const config = {
    schema: 1,
    hosts: [url, frameUrl].map((address) => new URL(address).host),
    journeys: journeys.map(({ purpose }) => `${purpose}.json`),
    ...(name && { name }),
    pauseMs: 0,
    guest: GUEST,
  };
  const path = join(folder, 'straight-audit.json');
  await writeFile(path, JSON.stringify(config, null, 2));
  return path;
};
