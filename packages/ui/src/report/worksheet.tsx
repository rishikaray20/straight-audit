import type { Assessment, Dossier, Journey, Section } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { patternName } from './journey-thread.ts';
import { showDay } from './show.ts';
import './worksheet.css';

const Tested = ({ section }: { readonly section: Section }) => (
  <li>
    <span class="sheet-pattern">{patternName(section.pattern)}</span>{' '}
    <span>
      {say(`verdict.${section.verdict}`)}
      {section.findings.length > 0 && ` ${section.findings.length}`}
    </span>
  </li>
);

const AnsweredLine = ({ section }: { readonly section: Section }) => (
  <li>
    <span class="sheet-pattern">{patternName(section.pattern)}</span>
    {section.answer && (
      <>
        <span class="sheet-missing">{section.answer.text}</span>
        <span class="sheet-day">{showDay(section.answer.at)}</span>
      </>
    )}
  </li>
);

const Loose = ({ section }: { readonly section: Section }) => (
  <li>
    <span class="sheet-pattern">{patternName(section.pattern)}</span>
    {section.missing.map((requirement) => (
      <span key={requirement} class="sheet-missing">
        {say(`missing.${requirement}`)}
      </span>
    ))}
  </li>
);

const journeysOf = ({ purchase, subscribe, cancel }: Dossier): Journey[] =>
  [purchase, subscribe, cancel].filter((journey) => journey !== undefined);

const Recorded = ({ dossier }: { readonly dossier: Dossier }) => (
  <ul class="sheet-recorded">
    {journeysOf(dossier).map(({ id, purpose, observations, startedAt }) => (
      <li key={id}>
        {say(observations.length === 1 ? 'report.sheet.recorded.one' : 'report.sheet.recorded', {
          journey: say(`report.sheet.journey.${purpose}`),
          count: observations.length,
          day: showDay(startedAt),
        })}
      </li>
    ))}
  </ul>
);

const None = () => <li>{say('report.sheet.none')}</li>;

interface WorksheetProps {
  readonly dossier: Dossier;
  readonly assessment: Assessment;
}

/** The last page, for the person who signs the shop's own declaration. It lists, and claims nothing. */
export const Worksheet = ({ dossier, assessment: { sections } }: WorksheetProps) => {
  const tested = sections.filter(({ verdict }) => verdict !== 'loose-end');
  const answered = sections.filter(({ answer }) => answer);
  const loose = sections.filter(({ verdict, answer }) => verdict === 'loose-end' && !answer);
  return (
    <div class="leaf worksheet">
      <h2>{say('report.sheet.title')}</h2>
      <Recorded dossier={dossier} />
      <div class="sheet-lists">
        <section>
          <h3>{say('report.sheet.tested')}</h3>
          <ul>
            {tested.map((section) => (
              <Tested key={section.pattern} section={section} />
            ))}
            {tested.length === 0 && <None />}
          </ul>
        </section>
        <section>
          <h3>{say('report.sheet.answered')}</h3>
          <ul>
            {answered.map((section) => (
              <AnsweredLine key={section.pattern} section={section} />
            ))}
            {answered.length === 0 && <None />}
          </ul>
        </section>
        <section class="sheet-loose">
          <h3>{say('report.sheet.loose')}</h3>
          <ul>
            {loose.map((section) => (
              <Loose key={section.pattern} section={section} />
            ))}
            {loose.length === 0 && <None />}
          </ul>
        </section>
      </div>
      <footer class="report-foot">
        <p>{say('app.footer')}</p>
      </footer>
    </div>
  );
};
