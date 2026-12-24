import { formatRupees } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { Amount, GlidingTabs, PrimaryButton, QuietButton, ThreadView } from '@straight-audit/ui';
import { type Demo, LAST, STEPS, type Step } from './demo.ts';
import { JourneyTable } from './journey-table.tsx';
import { homeSpace } from './space.ts';
import { type Story, sayWhatHappened } from './story.ts';
import type { View } from './view.ts';

interface SceneProps {
  readonly demo: Demo;
  readonly view: View;
  /** Pulls the thread, and brings it into view first where it is out of sight. */
  readonly onPull: () => void;
}

const STEP_NAMES: Readonly<Record<Step, string>> = {
  product: say('stage.product'),
  bag: say('stage.cart'),
  address: say('stage.address'),
  payment: say('stage.payment'),
};

export const StepTabs = ({ demo }: Pick<SceneProps, 'demo'>) => (
  <GlidingTabs
    label={say('thread.steps')}
    options={STEPS.map((id) => ({ id, label: STEP_NAMES[id] }))}
    chosen={demo.step.value}
    onChoose={demo.goTo}
    look="tag"
  />
);

const priceLabel = (pulled: boolean, ready: boolean) => {
  if (pulled) return say('thread.shownFirst');
  return ready ? say('thread.wouldPay') : say('thread.soFar');
};

const toStops = (story: Story | null) =>
  STEPS.map((id, index) => ({
    id,
    name: STEP_NAMES[id],
    total: story?.stops[index]?.total ?? null,
    slips: (story?.additions ?? [])
      .filter(({ stop }) => stop === index)
      .map((addition) => ({ id: addition.id, amount: addition.amount, says: addition.says, by: addition.by })),
  }));

const Note = ({ story }: { readonly story: Story }) => (
  <div class="note">
    <p class="note-says">{sayWhatHappened(story, formatRupees)}</p>
    <p class="note-next">{say('site.demo.scroll')}</p>
  </div>
);

const isReady = ({ furthest }: Demo) => furthest.value === STEPS.indexOf(LAST);

const Price = ({ demo }: Pick<SceneProps, 'demo'>) => {
  const story = demo.story.value;
  const pulled = demo.pulled.value;
  return (
    <div class="price" aria-live="polite">
      {story && <Amount value={pulled ? story.first : story.last} />}
      <span>{priceLabel(pulled, isReady(demo))}</span>
    </div>
  );
};

const Pull = ({ demo, onPull }: Pick<SceneProps, 'demo' | 'onPull'>) =>
  isReady(demo) && !demo.pulled.value ? <PrimaryButton label={say('thread.pull')} onPress={onPull} /> : null;

const Auto = ({ demo }: Pick<SceneProps, 'demo'>) => (
  <QuietButton label={say('site.demo.auto')} onPress={demo.shopForMe} busy={demo.running.value} />
);

/** On a narrow screen the price and the action stay at the foot of the window while the shop is used. */
export const PriceStrip = ({ demo, view, onPull }: SceneProps) =>
  view.wide.value ? null : (
    <div class="strip">
      <Price demo={demo} />
      {isReady(demo) ? <Pull demo={demo} onPull={onPull} /> : <Auto demo={demo} />}
    </div>
  );

const Help = ({ demo, view }: Pick<SceneProps, 'demo' | 'view'>) => {
  const shown = view.table.value;
  const wide = view.wide.value;
  const turn = () => {
    view.table.value = !shown;
  };
  return (
    <div class="help">
      {/* Two buttons, never one that changes its meaning under a finger that is already on its way. */}
      {!isReady(demo) && wide && <Auto key="auto" demo={demo} />}
      {isReady(demo) && <QuietButton key="again" label={say('site.demo.again')} onPress={demo.again} />}
      <QuietButton label={shown ? say('thread.asThread') : say('thread.asTable')} onPress={turn} expanded={shown} />
    </div>
  );
};

/** The thread, its slips, what they came to, and the same facts as a table. */
export const ThreadScene = ({ demo, view, onPull }: SceneProps) => {
  const story = demo.story.value;
  const pulled = demo.pulled.value;
  const wide = view.wide.value;
  return (
    <>
      <ThreadView
        axis={wide ? 'across' : 'down'}
        phase={pulled ? 'pulled' : 'tied'}
        end={isReady(demo) ? 'can-be-pulled' : 'fixed'}
        across={homeSpace}
        stops={toStops(story)}
        onPull={demo.pull}
      >
        {wide && <Price demo={demo} />}
      </ThreadView>
      {pulled && story && <Note story={story} />}
      {wide && (
        <div class="go">
          <Pull demo={demo} onPull={onPull} />
        </div>
      )}
      <Help demo={demo} view={view} />
      <JourneyTable names={STEPS.map((step) => STEP_NAMES[step])} story={story} shown={view.table.value} />
    </>
  );
};
