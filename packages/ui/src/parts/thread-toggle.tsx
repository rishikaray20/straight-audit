import { wantsLessMotion } from './motion.ts';
import './thread-toggle.css';

interface ThreadToggleProps {
  readonly on: boolean;
  /** What the switch keeps or takes away, in words. */
  readonly label: string;
  readonly onChange: (on: boolean) => void;
}

const SQUASH: Keyframe[] = [
  { scale: '1 1' },
  { scale: '1.4 0.7', offset: 0.3 },
  { scale: '0.88 1.14', offset: 0.62 },
  { scale: '1 1' },
];

/** The bead flattens as it slides along its thread, then springs round again. */
const squash = (bead: Element | null | undefined) => {
  if (!wantsLessMotion()) bead?.animate(SQUASH, { duration: 460, easing: 'ease-out' });
};

export const ThreadToggle = ({ on, label, onChange }: ThreadToggleProps) => (
  <button
    type="button"
    class="toggle"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={({ currentTarget }) => {
      squash(currentTarget.querySelector('.toggle-bead'));
      onChange(!on);
    }}
  >
    <span class="toggle-thread" />
    <span class="toggle-bead" />
  </button>
);
