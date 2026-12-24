// The preview images and the icons, drawn with the same code as the pages. `#home` and so on choose
// one. A script in the build opens each and takes its picture.
import { say } from '@straight-audit/core/copy';
import { type AcrossSpace, Amount, CordDrawing, lyingCord, overhand, StitchRow, ThreadView } from '@straight-audit/ui';
import { type ComponentChildren, render } from 'preact';
import { ApartScene } from '../src/apart/apart-scene.tsx';
import { tellStory } from '../src/journey/story.ts';
import { createView } from '../src/journey/view.ts';
import { LedgerPage } from '../src/ledger/ledger-page.tsx';
import { TiedBook } from '../src/ledger/tied-book.tsx';
import { SnappedCord } from '../src/missing/snapped-cord.tsx';
import '../src/styles/site.css';
import '../src/styles/home.css';
import '../src/styles/apart.css';
import '../src/styles/book.css';
import './cards.css';
import { assessMadeUp, journeyWith } from './journeys.ts';

const journey = journeyWith(2);
const assessment = assessMadeUp(journey.observations, 2);
const story = tellStory(journey, assessment);
const view = createView();
const nothing = () => undefined;

const Card = ({ name, share, children }: { name: string; share: string; children: ComponentChildren }) => (
  <div class={`card card-${name}`}>
    <p class="card-brand">{say('app.name')}</p>
    <StitchRow tested={9} total={13} label="" />
    <h1>{share}</h1>
    {children}
  </div>
);

const homeSpace = (): AcrossSpace => ({
  base: 282,
  stops: [40, 270, 420, 556],
  to: 768,
  reach: 48,
  weight: 9,
  knotRadius: 30,
  slipsFrom: 40,
  slipSize: 252,
});
const Home = () => (
  <Card name="home" share={say('site.home.share')}>
    <ThreadView
      axis="across"
      phase="tied"
      end="fixed"
      across={homeSpace}
      onPull={nothing}
      stops={story.stops.map(({ stage, total }, stop) => ({
        id: stage,
        name: stage,
        total,
        slips: story.additions.filter((addition) => addition.stop === stop),
      }))}
    >
      <Amount value={story.last} />
    </ThreadView>
    <span class="card-first">
      <Amount value={story.first} />
    </span>
  </Card>
);
const Sample = () => (
  <Card name="sample" share={say('site.sample.share')}>
    <LedgerPage assessment={assessment} view={view} onTie={nothing} />
  </Card>
);
const How = () => {
  view.room.value = { width: 390, height: 336 };
  return (
    <Card name="how" share={say('site.how.share')}>
      <ApartScene story={story} view={view} />
    </Card>
  );
};
const Privacy = () => (
  <Card name="privacy" share={say('site.privacy.share')}>
    <TiedBook story={story} tested={9} loose={4} total={13} onUntie={nothing} installAt="#" wide />
  </Card>
);
const Missing = () => (
  <Card name="missing" share={say('site.missing.share')}>
    <SnappedCord />
  </Card>
);

const SIDE = 512;
/** A cord with one knot. `share` is how much of the icon the knot takes: less where a launcher may cut
 *  the corners off. */
const Icon = ({ share, detail = 'twisted' }: { readonly share: number; readonly detail?: 'twisted' | 'plain' }) => {
  const [middle, radius, weight] = [SIDE / 2, SIDE * share, SIDE * share * 0.44];
  const line = middle + radius * 0.66;
  const reach = radius * 1.5;
  const end = (x: number) => ({ x, y: line, z: 0 });
  const knot = overhand(
    'across',
    { centre: { x: middle, y: middle - radius * 0.02 }, radius, turn: 0 },
    { left: end(middle - reach), right: end(middle + reach) },
  );
  return (
    <svg
      class="icon"
      data-detail={detail}
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      width={SIDE}
      height={SIDE}
      role="presentation"
    >
      <rect class="icon-cloth" width={SIDE} height={SIDE} />
      <CordDrawing path={[end(-40), ...knot, end(SIDE + 40)]} weight={weight} layers={lyingCord(weight)} />
    </svg>
  );
};

const CARDS: Readonly<Record<string, () => ComponentChildren>> = {
  home: Home,
  sample: Sample,
  how: How,
  privacy: Privacy,
  missing: Missing,
  // At 16 pixels the twist of the cord would only be noise.
  small: () => <Icon share={0.33} detail="plain" />,
  icon: () => <Icon share={0.29} />,
  maskable: () => <Icon share={0.2} />,
};

const chosen = CARDS[location.hash.slice(1)] ?? Home;
const Chosen = () => <>{chosen()}</>;
render(<Chosen />, document.body);
document.body.dataset.ready = '';
