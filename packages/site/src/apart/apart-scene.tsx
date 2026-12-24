import type { Paise, PriceRow } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { Amount, ThreadToggle } from '@straight-audit/ui';
import { isFrom, type Layer, type Story } from '../journey/story.ts';
import { switchLayer, type View } from '../journey/view.ts';
import { Cords } from './cords.tsx';
import { labelLeft, labelTops } from './labels.ts';
import { measureTops, PayPage, rowKey } from './pay-page.tsx';
import { stackRoom } from './room.ts';
import { PAGE, planStack, type SheetPlan, type StackPlan } from './stack-plan.ts';

const px = (value: number) => `${value.toFixed(1)}px`;

type PlacedRow = PriceRow & { readonly top: number };

const sheetStyle = (plan: SheetPlan | undefined) => ({
  '--lift': px(plan?.lift ?? 0),
  '--reach': px(plan?.reach ?? PAGE.height),
});

/** Long file names are set smaller, so that each stays on its own sheet and on one line. */
const nameSize = (name: string) => px(Math.min(30, 480 / name.length));

interface SheetProps {
  readonly layer: Layer;
  readonly rows: readonly PlacedRow[];
  readonly plan: SheetPlan | undefined;
  readonly off: boolean;
}
const Sheet = ({ layer, rows, plan, off }: SheetProps) => (
  <div class="sheet" data-off={off ? '' : undefined} style={sheetStyle(plan)}>
    <div class="sheet-in">
      <div class="sheet-paper" data-on="page">
        <span style={{ fontSize: nameSize(layer.name) }}>{layer.name}</span>
      </div>
      {rows.map((row) => (
        <div key={rowKey(row)} class="kapas sheet-row" style={{ top: px(row.top) }}>
          <div class="kapas-row">
            <span>{row.label}</span>
            <b>{row.shown}</b>
          </div>
        </div>
      ))}
    </div>
  </div>
);

interface LabelProps {
  readonly amount: Paise;
  readonly as: 'price' | 'added';
  readonly name: string;
  readonly says: string;
  readonly toggle?: { readonly on: boolean; readonly change: (on: boolean) => void };
}
const Label = ({ amount, as, name, says, toggle }: LabelProps) => (
  <li class="label" data-off={toggle && !toggle.on ? '' : undefined}>
    <div>
      <span class="label-amount">
        <Amount value={amount} as={as} />
      </span>
      <p>
        <b>{name}</b> {says}
      </p>
    </div>
    {toggle && <ThreadToggle on={toggle.on} label={say('apart.toggle', { script: name })} onChange={toggle.change} />}
  </li>
);

const billWithout = ({ last, layers }: Story, off: ReadonlySet<string>) =>
  layers.reduce((left, { id, amount }) => (off.has(id) ? left - amount : left), last as number) as Paise;

const Bill = ({ bill, first }: { readonly bill: Paise; readonly first: Paise }) => (
  <div class="bill" aria-live="polite">
    <Amount value={bill} />
    <span>{bill === first ? say('apart.straight') : say('apart.pays')}</span>
  </div>
);

interface ApartProps {
  readonly story: Story;
  readonly view: View;
}

const ownRow = ({ bill, layers }: Story) => bill.find((row) => !layers.some((layer) => isFrom(row, layer)));

/** Finds each sheet's rows and where they were drawn, then lays the stack around them. */
const planScene = (story: Story, { room, wide, tops }: View) => {
  const place = (row: PriceRow): PlacedRow => ({ ...row, top: tops.value.get(rowKey(row)) ?? 0 });
  const sheets = story.layers.map((layer) => story.bill.filter((row) => isFrom(row, layer)).map(place));
  const own = ownRow(story);
  const { box, centre } = stackRoom(room.value, wide.value ? 'across' : 'down');
  const rows = sheets.map((sheet) => ({ tops: sheet.map(({ top }) => top) }));
  return { sheets, plan: planStack(box, centre, own ? place(own).top : 0, rows) };
};

interface StackProps extends ApartProps {
  readonly sheets: readonly (readonly PlacedRow[])[];
  readonly plan: StackPlan;
  readonly total: Paise;
}
const Stack = ({ story, view, sheets, plan, total }: StackProps) => {
  const { scale, move, eye } = plan.pose;
  const [, ...lifted] = plan.sheets;
  return (
    <div class="world" style={{ perspectiveOrigin: `${px(eye.x)} ${px(eye.y)}` }} aria-hidden="true">
      <div class="stack" style={{ '--move-x': px(move.x), '--move-y': px(move.y), '--scale': scale.toFixed(4) }}>
        <div class="sheet" style={{ '--lift': '0px' }}>
          <PayPage rows={story.bill} layers={story.layers} total={total} onDrawn={measureTops(view.tops)} />
        </div>
        {story.layers.map((layer, index) => (
          <Sheet
            key={layer.id}
            layer={layer}
            rows={sheets[index] ?? []}
            plan={lifted[index]}
            off={view.off.value.has(layer.id)}
          />
        ))}
      </div>
    </div>
  );
};

/** One label a layer, the highest sheet first, and the shop's own price under them. */
const Labels = ({ story, view }: ApartProps) => {
  const own = ownRow(story);
  const off = view.off.value;
  const change = (id: string) => (on: boolean) => {
    view.off.value = switchLayer(off, id, on);
  };
  return (
    <ul class="labels" data-dense={story.layers.length > 3 ? '' : undefined}>
      {story.layers.toReversed().map(({ id, name, amount, additions }) => (
        <Label
          key={id}
          amount={amount}
          as="added"
          name={name}
          says={say('apart.added', { labels: additions.map(({ label }) => label).join(', ') })}
          toggle={{ on: !off.has(id), change: change(id) }}
        />
      ))}
      {own && (
        <Label
          amount={own.amount}
          as="price"
          name={say('apart.ownPage')}
          says={say('apart.own.says', { label: own.label })}
        />
      )}
    </ul>
  );
};

/** The payment page laid back and lifted apart, one sheet for each script, with a switch for each. */
export const ApartScene = ({ story, view }: ApartProps) => {
  const { sheets, plan } = planScene(story, view);
  const [base, ...lifted] = plan.sheets;
  const ends = [...lifted.toReversed(), ...(base ? [base] : [])].map(({ end }) => end);
  const bill = billWithout(story, view.off.value);
  return (
    <div class="apart-body" style={{ '--count': story.layers.length }}>
      <Stack story={story} view={view} sheets={sheets} plan={plan} total={bill} />
      {view.wide.value && (
        <Cords
          ends={ends}
          labels={labelTops(view.room.value, ends.length)}
          labelLeft={labelLeft(view.room.value)}
          off={story.layers.toReversed().map(({ id }) => view.off.value.has(id))}
        />
      )}
      <Labels story={story} view={view} />
      <Bill bill={bill} first={story.first} />
    </div>
  );
};
