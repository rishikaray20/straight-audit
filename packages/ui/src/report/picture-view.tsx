import type { Dossier, Finding, Shot, ShotRef } from '@straight-audit/core';
import { say, showMeasure } from '@straight-audit/core/copy';
import { type Outline, type Picture, placedFor, planPicture, type SizeTag } from './picture.ts';
import { observationAt, type Placed, placeRef } from './refs.ts';
import './picture-view.css';

/** The pictures of a second or third journey carry its name, as their records do. */
const shotFor = (at: string, { id }: ShotRef, shots: readonly Shot[]) => {
  const { purpose } = placeRef(at);
  const wanted = purpose === 'purchase' ? id : `${purpose}:${id}`;
  return shots.find((shot) => shot.id === wanted);
};

const Tag = ({ tag, letter }: { readonly tag: SizeTag; readonly letter: number }) => (
  <g class="picture-tag">
    <rect x={tag.x} y={tag.y} width={tag.w} height={tag.h} />
    <text x={tag.x + tag.w / 2} y={tag.y + tag.h * 0.72} font-size={letter} text-anchor="middle">
      {tag.text}
    </text>
  </g>
);

/** A line around the part in question, and one with two ends that shows where its width was measured. */
const Drawn = ({ outline, letter }: { readonly outline: Outline; readonly letter: number }) => {
  const { rect, tag, tagSide } = outline;
  const end = letter * 0.35;
  const y = tag ? tag.y + tag.h / 2 : 0;
  const edge = tagSide === 'under' ? rect.y + rect.h : rect.y;
  return (
    <g>
      <rect class="picture-outline" x={rect.x} y={rect.y} width={rect.w} height={rect.h} />
      {tag && (
        <path
          class="picture-measure"
          d={`M${rect.x} ${edge}V${y + (tagSide === 'under' ? end : -end)}M${rect.x} ${y}H${rect.x + rect.w}M${rect.x + rect.w} ${edge}V${y + (tagSide === 'under' ? end : -end)}`}
        />
      )}
      {tag && <Tag tag={tag} letter={letter} />}
    </g>
  );
};

const sayButton = ({ rect, button }: Placed) => {
  if (!button) return null;
  const { text, fontPx: letters, contrast } = button;
  const sizes = { text, w: rect.w, h: rect.h, letters };
  return contrast === null
    ? say('report.picture.size.unmeasured', sizes)
    : say('report.picture.size', { ...sizes, contrast: showMeasure({ unit: 'ratio', value: contrast }) });
};

interface Noted {
  readonly placed: Placed;
  readonly note: string;
}

const notesOn = ({ outlines, outside }: Picture): Noted[] => [
  ...outlines.map((placed) => ({ placed, note: '' })),
  ...outside.map((placed) => ({ placed, note: say('report.picture.outside') })),
];

const Sizes = ({ of }: { readonly of: readonly Noted[] }) => {
  const buttons = of.filter(({ placed }) => placed.button);
  if (buttons.length === 0) return null;
  return (
    <ul class="picture-sizes">
      {buttons.map(({ placed, note }, index) => (
        <li key={index}>
          {sayButton(placed)} {note}
        </li>
      ))}
    </ul>
  );
};

interface PictureViewProps {
  readonly dossier: Dossier;
  readonly finding: Finding;
  readonly shots: readonly Shot[];
}

export const PictureView = ({ dossier, finding, shots }: PictureViewProps) => {
  const seen = observationAt(dossier, finding.at);
  if (!seen) return <p class="picture-none">{say('report.picture.apart')}</p>;
  const shot = seen.shot && shotFor(finding.at, seen.shot, shots);
  if (!seen.shot || !shot) {
    const measured = placedFor(seen, finding.at, finding.records);
    return (
      <div>
        <p class="picture-none">{say(seen.shot ? 'report.pictureMissing' : 'report.noPicture')}</p>
        <Sizes of={measured.map((placed) => ({ placed, note: '' }))} />
      </div>
    );
  }
  const plan = planPicture(seen, seen.shot, finding.at, finding.records);
  const { crop, whole, outlines, letter, widest } = plan;
  return (
    <figure class="picture">
      <svg
        class="picture-cut"
        role="img"
        aria-label={say('report.picture', { step: say(`stage.${seen.stage}`) })}
        viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`}
        style={{ maxWidth: `${Math.round(widest)}px` }}
      >
        <image
          href={`data:image/webp;base64,${shot.webp}`}
          width={whole.w}
          height={whole.h}
          preserveAspectRatio="none"
        />
        {outlines.map((outline, index) => (
          <Drawn key={index} outline={outline} letter={letter} />
        ))}
      </svg>
      <figcaption>
        <Sizes of={notesOn(plan)} />
      </figcaption>
    </figure>
  );
};
