import './stitch-row.css';

interface StitchRowProps {
  /** How many of the patterns were really tested. Only those get a stitch. */
  readonly tested: number;
  readonly total: number;
  /** The same fact in words. */
  readonly label: string;
}

/** The binding of the book: one stitch for each tested pattern, two open holes for each that was not. */
export const StitchRow = ({ tested, total, label }: StitchRowProps) => (
  <div class="stitches" role="img" aria-label={label}>
    {Array.from({ length: total }, (_, index) => (
      <span
        key={index}
        class="stitch"
        data-sewn={index < tested ? '' : undefined}
        data-tight={index >= total - 3 ? '' : undefined}
        style={{ '--turn': index }}
      />
    ))}
  </div>
);
