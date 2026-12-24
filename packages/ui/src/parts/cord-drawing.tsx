import type { DeepPoint } from '../thread/geometry.ts';
import { crossingsOf } from '../thread/knot.ts';
import { crossingCord, type Layer, toPath } from '../thread/ply.ts';
import './cord-drawing.css';

interface LayersProps {
  readonly layers: readonly Layer[];
  readonly runs: readonly (readonly DeepPoint[])[];
}
const Layers = ({ layers, runs }: LayersProps) =>
  layers.map((layer) => (
    <path
      key={layer.ink}
      class={`cord-${layer.ink}`}
      d={toPath(layer, runs)}
      stroke-width={layer.width}
      stroke-linecap={layer.cap}
    />
  ));

interface CordDrawingProps {
  readonly path: readonly DeepPoint[];
  readonly weight: number;
  readonly layers: readonly Layer[];
}

/** One cord as SVG, with the places where it crosses itself drawn on top. Goes inside an `svg`. */
export const CordDrawing = ({ path, weight, layers }: CordDrawingProps) => (
  <g class="cord">
    <Layers layers={layers} runs={[path]} />
    {crossingsOf(path).map(({ points, after }) => (
      <Layers key={after} layers={crossingCord(weight, 'twisted', after)} runs={[points]} />
    ))}
  </g>
);
