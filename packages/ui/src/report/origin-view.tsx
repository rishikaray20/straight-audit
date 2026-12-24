import type { Origin, ScriptRef } from '@straight-audit/core';
import { inLine, say, sayOrigin } from '@straight-audit/core/copy';
import { Fragment } from 'preact';
import './origin-view.css';

/** Lets a long address break after a slash, where a reader expects it. */
const Address = ({ url }: Pick<ScriptRef, 'url'>) =>
  inLine(url)
    .split('/')
    .map((part, index) => (
      <Fragment key={index}>
        {index > 0 && '/'}
        <wbr />
        {part}
      </Fragment>
    ));

const Script = ({ name, url, library }: ScriptRef) => (
  <li>
    <span class="origin-name">{inLine(name)}</span>{' '}
    <span class="origin-url">
      <Address url={url} />
    </span>
    {library && <span> {say('origin.library')}</span>}
  </li>
);

/** Who put it there, in one sentence, with every script on the way to it for anyone who wants to look. */
export const OriginView = ({ origin }: { readonly origin: Origin }) => (
  <div class="origin">
    <p class="origin-says">
      {sayOrigin(origin)}
      {origin.from !== 'unknown' && origin.block && ` ${say('origin.block', { block: origin.block })}`}
    </p>
    {origin.from === 'script' && origin.chain.length > 0 && (
      <details>
        <summary>{say('origin.chain.all')}</summary>
        <ol class="origin-chain">
          {origin.chain.map((script, index) => (
            <Script key={index} {...script} />
          ))}
        </ol>
      </details>
    )}
  </div>
);
