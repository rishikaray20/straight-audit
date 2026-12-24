import { VERDICTS } from '@straight-audit/core';
import { Mark } from '@straight-audit/ui';
import { render } from 'preact';
import '../pages.ts';

for (const verdict of VERDICTS) {
  const place = document.querySelector(`[data-mark="${verdict}"]`);
  if (place) render(<Mark verdict={verdict} />, place);
}
