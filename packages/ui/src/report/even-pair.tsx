import './even-pair.css';

interface Answer {
  readonly label: string;
  readonly onPress: () => void;
}

interface EvenPairProps {
  readonly first: Answer;
  readonly second: Answer;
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
