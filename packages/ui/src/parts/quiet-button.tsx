import './quiet-button.css';

interface QuietButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  /** Set while what it started is still going on. */
  readonly busy?: boolean;
  /** For a button that opens and closes something. */
  readonly expanded?: boolean;
  /** Tells apart buttons that say the same thing about different things. */
  readonly name?: string;
}

/** Everything that is not the one main action. */
export const QuietButton = ({ label, onPress, busy, expanded, name }: QuietButtonProps) => (
  <button type="button" class="quiet" aria-label={name} onClick={onPress} aria-disabled={busy} aria-expanded={expanded}>
    {label}
  </button>
);
