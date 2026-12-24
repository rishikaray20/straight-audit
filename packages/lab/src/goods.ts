// What Kapas Lane sells. All of it is made up.

export interface Product {
  readonly slug: string;
  readonly title: string;
  readonly hindi: string;
  readonly about: string;
  readonly price: number;
  readonly mrp: number;
  readonly colours: readonly [string, ...string[]];
  readonly sizes: readonly [string, ...string[]];
}

const goods = (
  slug: string,
  names: readonly [string, string],
  about: string,
  rupees: readonly [number, number],
  colours: readonly [string, ...string[]],
  sizes: readonly [string, ...string[]],
): Product => ({
  slug,
  title: names[0],
  hindi: names[1],
  about,
  price: rupees[0] * 100,
  mrp: rupees[1] * 100,
  colours,
  sizes,
});

export const GOODS = {
  kurta: goods(
    'block-print-kurta',
    ['Block print kurta', 'ब्लॉक प्रिंट कुर्ता'],
    'Hand printed on soft cotton. Straight cut, side pockets.',
    [1299, 1999],
    ['Indigo', 'Rust'],
    ['S', 'M', 'L', 'XL'],
  ),
  saree: goods(
    'handloom-cotton-saree',
    ['Handloom cotton saree', 'हथकरघा सूती साड़ी'],
    'Woven in Maheshwar with a narrow zari border. Blouse piece in the pack.',
    [2499, 3499],
    ['Marigold', 'Teal'],
    ['5.5 m', '6.3 m'],
  ),
  dupatta: goods(
    'mulmul-dupatta',
    ['Mulmul dupatta', 'मलमल दुपट्टा'],
    'Light as air and easy to wash. Tassels at both ends.',
    [549, 799],
    ['Rose', 'Mint'],
    ['2.2 m', '2.5 m'],
  ),
  shirt: goods(
    'linen-shirt',
    ['Linen shirt', 'लिनन शर्ट'],
    'Pre-washed linen that gets better with age.',
    [1799, 2299],
    ['Sand', 'Navy'],
    ['38', '40', '42', '44'],
  ),
  stole: goods(
    'khadi-stole',
    ['Khadi stole', 'खादी स्टोल'],
    'Hand spun and hand woven. Each one is a little different.',
    [749, 999],
    ['Natural', 'Charcoal'],
    ['Standard', 'Long'],
  ),
  pyjama: goods(
    'kids-pyjama-set',
    ["Kids' pyjama set", 'बच्चों का पायजामा सेट'],
    'Elephants on the shirt, stripes on the pyjama.',
    [899, 1199],
    ['Sky', 'Mango'],
    ['2 to 3 years', '4 to 5 years', '6 to 7 years'],
  ),
  quilt: goods(
    'ajrakh-quilt',
    ['Ajrakh quilt', 'अजरख रजाई'],
    'Two layers of ajrakh print with a cotton fill, stitched by hand.',
    [3250, 4500],
    ['Deep blue', 'Madder'],
    ['Single', 'Double'],
  ),
  silk: goods(
    'banarasi-wedding-saree',
    ['Banarasi wedding saree', 'बनारसी विवाह साड़ी'],
    'Pure silk with real zari. Takes a weaver five weeks.',
    [124999, 149999],
    ['Crimson', 'Peacock'],
    ['5.5 m', '6.3 m'],
  ),
} as const;
export type GoodsId = keyof typeof GOODS;
export const GOODS_IDS = Object.keys(GOODS) as [GoodsId, ...GoodsId[]];
