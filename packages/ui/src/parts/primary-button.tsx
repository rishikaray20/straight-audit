import { magnetise } from './magnet.ts';
import './primary-button.css';

interface PrimaryButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  /** `still` is for the side panel, where a button that moves is only in the way. */
  readonly feel?: 'magnetic' | 'still';
}
interface PrimaryLinkProps {
  readonly label: string;
  readonly href: string;
}

const attach = (element: HTMLElement | null) => (element ? magnetise(element) : undefined);

/** The one turmeric action on a screen. */
export const PrimaryButton = ({ label, onPress, feel = 'magnetic' }: PrimaryButtonProps) => (
  <button type="button" class="primary" onClick={onPress} ref={feel === 'magnetic' ? attach : null}>
    <span class="primary-face">{label}</span>
  </button>
);

/** The same action when it leads to another page. */
export const PrimaryLink = ({ label, href }: PrimaryLinkProps) => (
  <a class="primary" href={href} ref={attach}>
    <span class="primary-face">{label}</span>
  </a>
);
