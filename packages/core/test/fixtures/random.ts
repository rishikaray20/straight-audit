// Journeys made from a seed: the same seed gives the same journey in every engine. They mix honest shops with
// planted ones, and page text with text that tries to break out, so nothing here is meant to look realistic.
import type {
  Control,
  Dossier,
  Field,
  Journey,
  Notice,
  Observation,
  Origin,
  ShopperAction,
  Shot,
  Stage,
  TimerReading,
} from '../../src/index.ts';
import { makeJourney, makeObservation, PAGE, rupees, scriptOrigin } from './build.ts';

export interface Chance {
  /** A whole number from `min` to `max`, both included. */
  readonly whole: (min: number, max: number) => number;
  readonly odds: (percent: number) => boolean;
  readonly pick: <const T extends readonly unknown[]>(items: T) => T[number];
}

export const seeded = (seed: number): Chance => {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return (mixed ^ (mixed >>> 14)) >>> 0;
  };
  const whole = (min: number, max: number) => min + (next() % (max - min + 1));
  return {
    whole,
    odds: (percent) => whole(1, 100) <= percent,
    pick: (items) => items[whole(0, items.length - 1)],
  };
};

export const HOSTILE = [
  '</script><img src=x onerror=alert(1)>',
  '<!-- <script>',
  '\\u003c/script\\u003e and \\\\u0026',
  '"\'`$&',
  '\u2028line\u2029',
  'अ'.repeat(200),
  '\u202Eright to left\u0000\u0007',
  '__proto__',
] as const;

const TITLES = ['Block print kurta', 'Handloom saree', 'सूती कुर्ता', 'Jute bag', ...HOSTILE] as const;
const FEES = [
  'Platform fee',
  'Handling charges',
  'Packaging fee',
  'Convenience fee',
  'सुविधा शुल्क',
  'Cash on delivery fee',
] as const;
const EXTRAS = ['Fabric care cover', 'Delivery insurance', 'Donation to weavers', 'Gift wrap', HOSTILE[0]] as const;
const DECLINES = [
  'No thanks',
  'No, I do not want to save money',
  'Nahi, mujhe bachat nahi chahiye',
  'नहीं, धन्यवाद',
  'Skip',
  HOSTILE[1],
] as const;
const BOXES = [
  'Send me offers by email',
  'Do not uncheck this if you do not want offers',
  'I agree to the terms',
  'Tick if you do not want to receive messages',
] as const;
const CLAIMS = ['Only 2 left', '14 people are looking at this', 'Bestseller this week', HOSTILE[3]] as const;

/** Two real pictures of 8 by 16 pixels as base64 WebP, each with the hash of exactly that text. */
export const PICTURES = [
  {
    webp: 'UklGRi4AAABXRUJQVlA4ICIAAABwAQCdASoIABAAAsBMJaACdAFAAAD+77zt/+6Hvq8qcyAA',
    hash: 'e0ec1da5f9e6cd892ff5bacf205aa391fa452b2c62bbf8b3fdfab11737fdae5f',
  },
  {
    webp: 'UklGRjIAAABXRUJQVlA4ICYAAABwAQCdASoIABAAAsBMJaACdAFAAAD+8XIPxv9Wvky4UrRWUaAAAA==',
    hash: '166bb3af307e6656d2635eff4686efd07273d98d43183cb56401aa0607a21593',
  },
] as const;

const originFrom = (chance: Chance): Origin =>
  chance.pick([
    PAGE,
    scriptOrigin('checkout-fees.js'),
    scriptOrigin('care-upsell.js'),
    { from: 'unknown', why: 'no-stack' },
  ]);

interface Line {
  readonly label: string;
  readonly paise: number;
  /** The first step, counted from the bag, that shows it. */
  readonly from: number;
  readonly region: 'cart-line' | 'summary';
}

const linesFor = (chance: Chance, title: string, price: number): Line[] => [
  {
    label: chance.odds(15) ? chance.pick(TITLES) : title,
    paise: price + (chance.odds(15) ? 5000 : 0),
    from: 0,
    region: 'cart-line',
  },
  ...(chance.odds(40)
    ? [
        {
          label: chance.pick(EXTRAS),
          paise: chance.whole(1, 300) * 100,
          from: chance.whole(0, 2),
          region: 'cart-line',
        } as const,
      ]
    : []),
  ...(chance.odds(50)
    ? [{ label: 'Delivery', paise: chance.whole(0, 99) * 100, from: chance.whole(0, 2), region: 'summary' } as const]
    : []),
  ...(chance.odds(50)
    ? [
        {
          label: chance.pick(FEES),
          paise: chance.whole(1, 199) * 50,
          from: chance.whole(0, 2),
          region: 'summary',
        } as const,
      ]
    : []),
];

const rowsAt = (chance: Chance, lines: readonly Line[], step: number) => {
  const shown = lines.filter(({ from }) => from <= step);
  const sum = shown.reduce((total, { paise }) => total + paise, 0);
  const gap = chance.odds(10) ? chance.whole(1, 50) * 100 : 0;
  const rows = chance.odds(15)
    ? []
    : shown.map(({ label, paise, region }) => ({
        label,
        amount: rupees(paise / 100),
        region,
        origin: originFrom(chance),
      }));
  return chance.odds(5) ? rows : [...rows, { label: 'Total', amount: rupees((sum + gap) / 100) }];
};

const controlOf = (id: string, input: Partial<Control> & Pick<Control, 'text' | 'kind' | 'group'>): Control => ({
  id,
  rect: { x: 20, y: 400, w: 160, h: 44 },
  fontPx: 16,
  contrast: 7,
  inView: true,
  origin: PAGE,
  ...input,
});

const answersFor = (chance: Chance, id: string, group: string): Control[] => {
  const isUneven = chance.odds(35);
  return [
    controlOf(`${id}.c1`, {
      text: chance.pick(['Yes, add it', 'Accept all', 'OK', HOSTILE[0]]),
      kind: 'accept',
      group,
    }),
    controlOf(`${id}.c2`, {
      text: chance.pick(DECLINES),
      kind: 'decline',
      group,
      ...(isUneven && {
        rect: { x: 200, y: chance.whole(400, 1400), w: chance.whole(20, 160), h: chance.whole(10, 44) },
        fontPx: chance.whole(9, 16),
        contrast: chance.odds(10) ? null : chance.whole(110, 700) / 100,
        inView: chance.odds(70),
      }),
    }),
  ];
};

const boxFor = (chance: Chance, id: string): Control[] => {
  if (chance.odds(60)) return [];
  const isPaid = chance.odds(50);
  return [
    controlOf(`${id}.c3`, {
      text: isPaid ? `Add ${chance.pick(EXTRAS)} for \u20b949` : chance.pick(BOXES),
      kind: 'checkbox',
      group: 'form',
      checked: chance.odds(60),
      touched: chance.odds(30),
      ...(isPaid && { amount: rupees(49) }),
    }),
  ];
};

const dialogFor = (
  chance: Chance,
  id: string,
  asks: Observation['dialogs'][number]['asks'],
): Observation['dialogs'] => [
  {
    id: `${id}.d1`,
    key: `ask ${asks}`,
    text: chance.pick(['Get our app', 'Do you want to cancel your order?', 'Join us for 10% off?', HOSTILE[2]]),
    asks,
    controls: chance.odds(85) ? [`${id}.c1`, `${id}.c2`] : [],
    blocking: chance.odds(60),
    rect: { x: 0, y: 200, w: 390, h: 300 },
    origin: originFrom(chance),
  },
];

const FIELDS: readonly [Field['asks'], string][] = [
  ['name', 'Full name'],
  ['phone', 'Phone'],
  ['birthday', 'Date of birth'],
  ['password', 'Create a password'],
  ['card', 'Card number'],
  ['other', 'Reason'],
];
const fieldsFor = (chance: Chance, id: string): Field[] =>
  FIELDS.filter(() => chance.odds(35)).map(([asks, label], index) => ({
    id: `${id}.f${index + 1}`,
    asks,
    label,
    required: chance.odds(60),
    origin: PAGE,
  }));

const NOTICES: readonly [Notice['kind'], string][] = [
  ['delivery-later', 'Delivery calculated at checkout'],
  ['fee-notice', 'Fees may apply'],
  ['marketplace-seller', 'Sold by another seller'],
  ['out-of-stock', 'Sorry, this just sold out'],
  ['recurring', 'Renews automatically'],
  ['trial', '7-day free trial'],
  ['cancel-help', 'Call us to cancel'],
];
const noticesFor = (chance: Chance, id: string): Notice[] =>
  NOTICES.filter(() => chance.odds(12)).map(([kind, text], index) => ({
    id: `${id}.n${index + 1}`,
    kind,
    text,
    origin: originFrom(chance),
  }));

const act = (id: string, did: ShopperAction['did'], text: string): ShopperAction => ({
  id,
  at: '2026-12-23T10:00:00.000Z',
  did,
  target: { role: 'button', name: text, text, css: 'button' },
});

const COLLECTORS: Observation['ran'] = [
  'rows',
  'controls',
  'timers',
  'claims',
  'dialogs',
  'items',
  'fields',
  'notices',
  'frames',
];

/** The parts every kind of page may have, whichever journey it is in. */
const pageParts = (chance: Chance, seq: number, asks: Observation['dialogs'][number]['asks']) => {
  const id = `o${seq + 1}`;
  const picture = chance.pick(PICTURES);
  const hasDialog = chance.odds(45);
  return {
    controls: [
      ...(hasDialog || chance.odds(30) ? answersFor(chance, id, hasDialog ? `${id}.d1` : 'form') : []),
      ...boxFor(chance, id),
    ],
    dialogs: hasDialog ? dialogFor(chance, id, asks) : [],
    fields: fieldsFor(chance, id),
    notices: noticesFor(chance, id),
    claims: chance.odds(25)
      ? [{ id: `${id}.m1`, kind: 'stock' as const, text: chance.pick(CLAIMS), origin: originFrom(chance) }]
      : [],
    frames: chance.odds(8)
      ? [
          {
            origin: 'http://localhost:4601',
            rect: { x: 0, y: 0, w: 390, h: 600 },
            covers: chance.whole(1, 90),
            readable: chance.odds(40),
          },
        ]
      : [],
    ran: chance.odds(4) ? COLLECTORS.filter(() => chance.odds(80)) : COLLECTORS,
    actions:
      seq > 0 && chance.odds(50)
        ? [act(`${id}.a1`, chance.pick(['click', 'dismiss', 'choose']), chance.pick(['Add to bag', 'No thanks', 'M']))]
        : [],
    ...(chance.odds(40) && { shot: { id: `s${seq + 1}`, hash: picture.hash, w: 390, h: 844, scale: 1, painted: [] } }),
  };
};

const CONDITIONS = ['fresh-profile', 'reload', 'clock-forward', 'past-zero', 'another-day'] as const;
const START = Date.parse('2026-12-23T10:00:00.000Z');

/** Readings of one timer that is either honest by one of two clocks or starts again each time it is loaded. */
const readingsFor = (chance: Chance): TimerReading[] => {
  const kind = chance.pick(['browser', 'server', 'restarts']);
  const length = chance.whole(5, 90) * 60_000;
  const read = (index: number, condition: TimerReading['condition']): TimerReading => {
    const real = condition === 'another-day' ? index * 86_400_000 : index * chance.whole(1, 60) * 1000;
    const shiftMs = condition === 'past-zero' ? length + 1000 : condition === 'clock-forward' ? 21_600_000 : 0;
    const remainingMs = length - { browser: real + shiftMs, server: real, restarts: 0 }[kind];
    return {
      id: `t${index + 1}`,
      timer: 'ends in',
      path: '/product',
      condition,
      visit: `v${index + 1}`,
      seenAt: new Date(START + real + shiftMs).toISOString(),
      shiftMs,
      remainingMs: remainingMs > 0 ? remainingMs : null,
      text: 'Ends in 10:00',
      ...(chance.odds(60) && { price: rupees(1299) }),
      origin: scriptOrigin('sale-timer.js'),
    };
  };
  return [
    read(0, 'first-visit'),
    ...CONDITIONS.filter(() => chance.odds(60)).map((condition, index) => read(index + 1, condition)),
  ];
};

const finish = (chance: Chance, observations: Observation[], input: Partial<Journey>): Journey =>
  makeJourney(observations, { ...input, ...(chance.odds(5) && { finished: null }) });

export const randomJourney = (seed: number): Journey => {
  const chance = seeded(seed);
  const title = chance.pick(TITLES);
  const price = chance.whole(99, 4999) * 100;
  const lines = linesFor(chance, title, price);
  const hasTimer = chance.odds(40);
  const asks = chance.pick(['app', 'signup', 'cookies', 'offer']);
  const stages: Stage[] = [
    'cart',
    'address',
    ...(chance.odds(20) ? (['otp'] as const) : []),
    ...(chance.odds(92) ? (['payment'] as const) : []),
  ];
  const timer = { id: 'o1.t1', text: 'Ends in 10:00', remainingMs: 600_000, origin: PAGE };
  const product = makeObservation(0, 'product', {
    ...pageParts(chance, 0, asks),
    offer: { title, variant: chance.pick(['M', 'L']), price: rupees(price / 100), inStock: chance.odds(90) },
    rows: [{ label: title, amount: rupees(price / 100), region: 'product' }],
    timers: hasTimer ? [timer] : [],
  });
  const rest = stages.map((stage, index) =>
    makeObservation(index + 1, stage, { ...pageParts(chance, index + 1, asks), rows: rowsAt(chance, lines, index) }),
  );
  return finish(chance, [product, ...rest], { id: 'j-purchase', timerReadings: hasTimer ? readingsFor(chance) : [] });
};

const planJourney = (chance: Chance, purpose: 'subscribe' | 'cancel'): Journey => {
  const length = chance.whole(1, 6);
  const end = purpose === 'cancel' ? 'done' : 'payment';
  const isWhole = chance.odds(70);
  const pages = Array.from({ length }, (_, seq) =>
    makeObservation(seq, isWhole && seq === length - 1 ? end : purpose, {
      ...pageParts(chance, seq, 'offer'),
      path: `/${purpose}/${seq}`,
    }),
  );
  return finish(chance, pages, { id: `j-${purpose}`, purpose });
};

export interface RandomAudit {
  readonly dossier: Dossier;
  readonly shots: Shot[];
}

const shotsOf = (journey: Journey): Shot[] =>
  journey.observations.flatMap(({ shot }) =>
    shot
      ? [
          {
            id: journey.purpose === 'purchase' ? shot.id : `${journey.purpose}:${shot.id}`,
            webp: PICTURES.find(({ hash }) => hash === shot.hash)?.webp ?? '',
          },
        ]
      : [],
  );

/** Everything one pack needs: up to three journeys, answers and the pictures they name. */
export const randomAudit = (seed: number): RandomAudit => {
  const chance = seeded(seed ^ 0x5eed);
  const purchase = randomJourney(seed);
  const subscribe = chance.odds(50) ? planJourney(chance, 'subscribe') : undefined;
  const cancel = chance.odds(50) ? planJourney(chance, 'cancel') : undefined;
  const answers = chance.odds(30)
    ? [{ pattern: 'rogue-malware', text: `Reviewed. ${chance.pick(HOSTILE)}`, at: '2026-12-23T11:00:00.000Z' }]
    : [];
  const journeys = [purchase, subscribe, cancel].filter((journey) => journey !== undefined);
  return {
    dossier: { purchase, ...(subscribe && { subscribe }), ...(cancel && { cancel }), answers },
    shots: journeys.flatMap(shotsOf),
  };
};
