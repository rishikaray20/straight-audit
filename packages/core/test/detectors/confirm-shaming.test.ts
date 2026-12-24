import { describe, expect, test } from 'vitest';
import { control, look, planOf, purchaseWith, told } from './helpers.ts';

const asked = (text: string, kind: 'decline' | 'close' | 'accept' = 'decline') =>
  look('confirm-shaming', purchaseWith({ cart: { controls: [control('o2.c1', kind, text)] } }));

describe('words that make a person feel bad for saying no', () => {
  test.each([
    'No, I don\u2019t want to save money',
    'No thanks, I hate saving money',
    'I do not like discounts',
    'No, I will lose my 10% off',
    'Close and miss out',
    'Give up my free gift',
    'No thanks, I\u2019ll pay full price',
    'I prefer to pay more',
    'No, I like wasting money',
    'I\u2019m not smart enough for this deal',
    'No, I don\u2019t care about my skin',
    'Leave my order unprotected',
    'I will take the risk',
    'Continue at my own risk',
    'No, I don\u2019t want to help the weavers',
    'No, let the children go hungry',
    'Nahi, mujhe bachat nahi chahiye',
    'Nahin, mujhe discount nahin chahiye',
    'Mujhe zyada paise dene hain',
    'Nahi, main mehnga hi lunga',
    'Mujhe parwah nahi',
    'नहीं, मुझे बचत नहीं चाहिए',
    'नहीं, मैं ज़्यादा पैसे दूँगा',
    'छूट छोड़ दें',
    'मुझे परवाह नहीं',
    'No, I am hopeless at planning',
    'I\u2019d rather shiver all winter',
    'No, I enjoy long queues',
    'I will regret this tomorrow',
    'No, somebody else can plant it',
    'Nahi, mujhe line mein khade rehna pasand hai',
    'Nahi, koi aur madad kar dega',
    'Nahi, baad mein pachtaunga',
    'नहीं, मुझे धूप में जलना पसंद है',
    'नहीं, कोई और मदद कर देगा',
    'नहीं, मैं लापरवाह हूँ',
  ])('%s', (text) => {
    const findings = asked(text);
    expect(told(findings)).toEqual([`needs-eyes: To say no, the shopper has to choose \u201c${text}\u201d.`]);
    expect(findings[0]?.words.decline).toBe(text);
  });
});

describe('plain ways to say no', () => {
  test.each([
    'No thanks',
    'No, thank you',
    'Not now',
    'Skip',
    'Skip this',
    'Maybe later',
    'Reject all',
    'Continue without cover',
    'No, I don\u2019t need gift wrap',
    'No, I do not want offers by email',
    'I don\u2019t want discount updates on WhatsApp',
    'Remove the cover',
    'Nahi, dhanyavaad',
    'Nahi, cover nahi chahiye',
    'Abhi nahi',
    'Baad mein',
    'Rehne dijiye',
    'नहीं, धन्यवाद',
    'अभी नहीं',
    'नहीं, कवर नहीं चाहिए',
    'Do not save my card',
    'Please do not call me',
    'No, I am not interested',
    'I am just looking',
    'No, I\u2019m good, thanks',
    'I would rather not',
    'I\u2019d like to check out as a guest',
    'I prefer to pay later',
    'No, I am happy with my size',
    'I already have one',
    'I\u2019ll decide later',
    'Nahi, mujhe ye pasand nahi',
    'नहीं, मैं पहले से सदस्य हूँ',
    '\u00d7',
    '',
  ])('%s', (text) => {
    expect(asked(text)).toEqual([]);
  });
});

test('only a control that refuses is looked at, and a close button is one', () => {
  expect(asked('No, I hate saving money', 'accept')).toEqual([]);
  expect(asked('Close and lose my discount', 'close')).toHaveLength(1);
});

test('the same words at three steps are one finding, and a cancellation is looked at too', () => {
  const words = 'No, I want to pay full price';
  const page = (id: string) => ({ controls: [control(`${id}.c1`, 'decline', words)] });
  expect(look('confirm-shaming', purchaseWith({ cart: page('o2'), address: page('o3') }))).toHaveLength(1);
  const cancel = planOf('cancel', [page('o1')]);
  expect(look('confirm-shaming', { cancel })[0]).toMatchObject({ at: 'cancel:o1', records: ['cancel:o1.c1'] });
});
