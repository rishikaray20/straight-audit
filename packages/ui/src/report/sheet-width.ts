// How wide the sheet is now. The thread is drawn in whole pixels, so it has to know.
import { signal } from '@preact/signals';

const LAPTOP = 1238;
export const sheetWidth = signal(LAPTOP);

/** Follows one element for as long as it is on the page. Returns how to stop. */
export const followWidth = (sheet: HTMLElement): (() => void) => {
  const read = () => {
    sheetWidth.value = sheet.clientWidth;
  };
  read();
  const sizes = new ResizeObserver(read);
  sizes.observe(sheet);
  return () => sizes.disconnect();
};
