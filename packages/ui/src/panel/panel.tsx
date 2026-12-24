import type { Paise } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { ComponentChildren } from 'preact';
import { PrimaryButton } from '../parts/primary-button.tsx';
import { QuietButton } from '../parts/quiet-button.tsx';
import { EvenPair } from '../report/even-pair.tsx';
import { FittedAmount } from '../report/fitted-amount.tsx';
import type { JourneyStop } from '../report/journey-thread.ts';
import { showSite } from '../report/show.ts';
import { HangingThread } from './hanging-thread.tsx';
import type { PanelActions, PanelState } from './state.ts';
import { type Pose, StillCord } from './still-cord.tsx';
import '../report/ground.css';
import './panel.css';

interface FrameProps {
  readonly title: string;
  readonly line?: string;
  readonly thread: Pose | readonly JourneyStop[];
  /** Shown between the words and the thread. */
  readonly price?: ComponentChildren;
  readonly children?: ComponentChildren;
}

const isPose = (thread: FrameProps['thread']): thread is Pose => typeof thread === 'string';

/** What every state has: the cord, what is happening, and what can be done about it. */
const Frame = ({ title, line, thread, price, children }: FrameProps) => (
  <main class="ground panel" data-thread={isPose(thread) ? 'still' : 'journey'}>
    <div class="panel-top">
      {isPose(thread) && <StillCord pose={thread} />}
      <div class="panel-words" role="status">
        <h1>{title}</h1>
        {line && <p>{line}</p>}
      </div>
      {price}
    </div>
    {!isPose(thread) && <HangingThread stops={thread} />}
    {children && <div class="panel-actions">{children}</div>}
  </main>
);

const lastTotal = (stops: readonly JourneyStop[]): Paise | null =>
  stops.findLast(({ total }) => total !== null)?.total ?? null;

interface PriceProps {
  readonly stops: readonly JourneyStop[];
  readonly says: 'thread.soFar' | 'thread.wouldPay';
}
/** What the narrowest panel leaves between its margins. */
const PRICE_ROOM = { largest: 52, room: 320 };

const Price = ({ stops, says }: PriceProps) => {
  const total = lastTotal(stops);
  return total === null ? null : (
    <p class="panel-price">
      <span class="panel-amount">
        <FittedAmount value={total} as="price" {...PRICE_ROOM} />
      </span>
      {say(says)}
    </p>
  );
};

const sayKept = (count: number) => {
  if (count === 0) return say('panel.recording.none');
  return count === 1 ? say('panel.recording.one') : say('panel.recording.line', { count });
};

type In<At extends PanelState['at']> = {
  readonly state: Extract<PanelState, { at: At }>;
  readonly actions: PanelActions;
};

const First = ({ actions }: In<'first'>) => (
  <Frame title={say('panel.first.title')} line={say('panel.first.line')} thread="hanging">
    <PrimaryButton label={say('panel.record')} onPress={actions.onRecord} feel="still" />
    <QuietButton label={say('panel.library')} onPress={actions.onLibrary} />
  </Frame>
);

/** Used for the shop and for a frame inside it. The two answers weigh the same. */
const Permission = ({ state, actions }: In<'ask' | 'frame'>) => {
  const site = showSite(state.site);
  const words = state.at === 'ask' ? 'panel.ask' : 'panel.frame';
  return (
    <Frame title={say(`${words}.title`, { site })} line={say(`${words}.line`)} thread="asking">
      <EvenPair
        first={{ label: say('panel.ask.allow', { site }), onPress: actions.onAllow }}
        second={{ label: say('panel.ask.notNow'), onPress: actions.onNotNow }}
      />
    </Frame>
  );
};

const Recording = ({ state, actions }: In<'recording'>) => (
  <Frame
    title={say('panel.recording', { site: showSite(state.site) })}
    line={sayKept(state.count)}
    price={<Price stops={state.stops} says="thread.soFar" />}
    thread={state.stops}
  >
    <PrimaryButton label={say('panel.finish')} onPress={actions.onFinish} feel="still" />
    <QuietButton label={say('panel.discard')} onPress={actions.onDiscard} />
  </Frame>
);

const Stop = ({ state, actions }: In<'stop'>) => (
  <Frame
    title={say('panel.stop.title')}
    line={say('panel.stop.line')}
    price={<Price stops={state.stops} says="thread.wouldPay" />}
    thread={state.stops}
  >
    <PrimaryButton label={say('panel.finish')} onPress={actions.onFinish} feel="still" />
  </Frame>
);

const Done = ({ state, actions }: In<'finished' | 'nothing'>) => {
  const { loose } = state;
  const words =
    state.at === 'finished'
      ? { title: say('panel.finished', { found: state.found, loose }) }
      : { title: say('panel.nothing.title'), line: say('panel.nothing.line', { tested: state.tested, loose }) };
  return (
    <Frame {...words} price={<Price stops={state.stops} says="thread.wouldPay" />} thread={state.stops}>
      <PrimaryButton label={say('panel.open')} onPress={actions.onOpenReport} feel="still" />
      <QuietButton label={say('panel.library')} onPress={actions.onLibrary} />
    </Frame>
  );
};

const Short = ({ actions }: In<'short'>) => (
  <Frame title={say('panel.short.title')} line={say('panel.short.line')} thread="short">
    <PrimaryButton label={say('panel.record')} onPress={actions.onRecord} feel="still" />
  </Frame>
);

const Full = ({ actions }: In<'full'>) => (
  <Frame title={say('panel.full.title')} line={say('panel.full.line')} thread="snapped">
    <PrimaryButton label={say('panel.library')} onPress={actions.onLibrary} feel="still" />
  </Frame>
);

const Broken = ({ actions }: In<'error'>) => (
  <Frame title={say('panel.error.title')} line={say('panel.error.line')} thread="snapped">
    <EvenPair
      first={{ label: say('panel.finish'), onPress: actions.onFinish }}
      second={{ label: say('panel.goOn'), onPress: actions.onGoOn }}
    />
  </Frame>
);

interface PanelProps {
  readonly state: PanelState;
  readonly actions: PanelActions;
}

/** One view for each state, and no state without one. */
export const Panel = ({ state, actions }: PanelProps) => {
  switch (state.at) {
    case 'first':
      return <First state={state} actions={actions} />;
    case 'ask':
    case 'frame':
      return <Permission state={state} actions={actions} />;
    case 'recording':
      return <Recording state={state} actions={actions} />;
    case 'toolbar':
      return <Frame title={say('panel.toolbar.title')} line={say('panel.toolbar.line')} thread="asking" />;
    case 'stop':
      return <Stop state={state} actions={actions} />;
    case 'finishing':
      return (
        <Frame
          title={say('panel.finishing')}
          thread={state.stops}
          price={<Price stops={state.stops} says="thread.wouldPay" />}
        />
      );
    case 'finished':
    case 'nothing':
      return <Done state={state} actions={actions} />;
    case 'short':
      return <Short state={state} actions={actions} />;
    case 'full':
      return <Full state={state} actions={actions} />;
    case 'unsupported':
      return <Frame title={say('panel.unsupported.title')} line={say('panel.unsupported.line')} thread="unsewn" />;
    case 'error':
      return <Broken state={state} actions={actions} />;
  }
};
