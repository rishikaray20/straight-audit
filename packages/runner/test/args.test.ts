import { describe, expect, test } from 'vitest';
import { readArgs, USAGE } from '../src/cli/args.ts';
import { WrongUse } from '../src/cli/exit.ts';

const read = (line: string) => readArgs(line.split(' ').filter(Boolean));

describe('what is typed becomes one command', () => {
  test('a replay with every option', () => {
    expect(read('replay --config shop.json --out a.html --before=b.html --history old --json')).toEqual({
      name: 'replay',
      files: [],
      options: { config: 'shop.json', out: 'a.html', before: 'b.html', history: 'old' },
      isJson: true,
    });
  });
  test('files keep their order', () => expect(read('diff one.html two.html').files).toEqual(['one.html', 'two.html']));
  test('the port is optional', () => expect(read('lab').options).toEqual({}));
});

describe('anything unclear is refused with a sentence', () => {
  test.each([
    ['', 'Say what to do.'],
    ['play', 'There is no command called play.'],
    ['replay', '--config is missing.'],
    ['replay --config', 'This command does not know --config, or a value is missing after it.'],
    ['replay --config a.json --go-on', 'This command does not know --go-on, or a value is missing after it.'],
    ['replay --config a.json extra', 'This command takes no file.'],
    ['verify', 'This command takes one pack file.'],
    ['diff one.html', 'This command takes two pack files, the earlier one first.'],
    ['lab --config a.json', 'This command does not know --config, or a value is missing after it.'],
  ])('%s', (line, sentence) => {
    expect(() => read(line)).toThrow(new WrongUse(sentence));
  });
});

test('nothing in the usage offers a way past a phone code', () => {
  expect(USAGE.join(' ')).not.toMatch(/otp|code|unattended|force/i);
});
