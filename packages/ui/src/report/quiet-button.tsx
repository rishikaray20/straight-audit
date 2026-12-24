import './quiet-button.css';

interface QuietButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  /** Tells apart buttons that say the same thing about different things. */
  readonly name?: string;
}

/** Any action that is not the one the screen is for. */
export const QuietButton = ({ label, onPress, name }: QuietButtonProps) => (
  <button type="button" class="quiet" aria-label={name} onClick={onPress}>
    {label}
  </button>
);

interface EvenPairProps {
  readonly first: Omit<QuietButtonProps, 'name'>;
  readonly second: Omit<QuietButtonProps, 'name'>;
}

/** Two answers of the same size, colour and weight, so that neither is the easy one. */
export const EvenPair = ({ first, second }: EvenPairProps) => (
  <div class="even">
    {[first, second].map(({ label, onPress }) => (
      <button key={label} type="button" onClick={onPress}>
        {label}
      </button>
    ))}
  </div>
);
