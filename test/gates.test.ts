import { describe, expect, test } from 'vitest';
// @ts-expect-error the gate scripts are plain JavaScript
import { importProblem } from '../scripts/check-deps.mjs';
// @ts-expect-error the gate scripts are plain JavaScript
import { hasCredit, hasHomePath, isNoreply, strayAddresses } from '../scripts/check-identity.mjs';
// @ts-expect-error the gate scripts are plain JavaScript
import { lineProblems } from '../scripts/check-text.mjs';

const at = '@';

describe('identity gate', () => {
  test('finds an address outside the allowlist and lets the allowed ones pass', () => {
    expect(strayAddresses(`write to someone${at}mail.test.org`)).toBe(1);
    expect(strayAddresses(`1+name${at}users.noreply.github.com asha${at}example.in icon${at}2x.png`)).toBe(0);
  });
  test('finds home directories on each system', () => {
    expect(hasHomePath(['', 'home', 'someone', 'file'].join('/'))).toBe(true);
    expect(hasHomePath(['C:', 'Users', 'someone'].join('\\'))).toBe(true);
    expect(hasHomePath('packages/core/src')).toBe(false);
  });
  test('finds credit lines and accepts only noreply addresses', () => {
    expect(hasCredit(['Co-authored', 'by: someone'].join('-'))).toBe(true);
    expect(hasCredit('feat: read prices in lakh')).toBe(false);
    expect(isNoreply(`1+name${at}users.noreply.github.com`)).toBe(true);
    expect(isNoreply(`someone${at}mail.test.org`)).toBe(false);
  });
});

describe('text gate', () => {
  test('rejects em dashes, emoji, legal claims in product text and pure black in drawings', () => {
    expect(lineProblems('README.md', 'one \u2014 two')).toEqual(['em dash']);
    expect(lineProblems('README.md', 'done \u{1F389}')).toEqual(['emoji']);
    expect(lineProblems('packages/core/src/copy/en.ts', "'x': 'You are compliant'")).toHaveLength(1);
    expect(lineProblems('packages/ui/src/tokens.css', 'color: #000;')).toHaveLength(1);
    expect(lineProblems('docs/LIMITS.md', 'It never says compliant.')).toEqual([]);
  });
});

describe('dependency gate', () => {
  test('keeps the direction between packages', () => {
    expect(importProblem('packages/core/src/a.ts', '@straight-audit/ui')).toContain('may not depend on ui');
    expect(importProblem('packages/runner/src/a.ts', '@straight-audit/lab')).toContain('may not depend on lab');
    expect(importProblem('packages/ui/src/a.ts', '@straight-audit/core/copy')).toBeNull();
    expect(importProblem('packages/ui/src/a.ts', '../../core/src/index.ts')).toContain('reaches outside');
    expect(importProblem('packages/core/src/a.ts', 'node:fs')).toContain('may not use');
    expect(importProblem('packages/site/src/a.ts', 'left-pad')).toContain('no decision record');
  });
});
