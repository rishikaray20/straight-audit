import type { Answer, Section } from '@straight-audit/core';
import { isCopyKey, say } from '@straight-audit/core/copy';
import { showDay } from './show.ts';
import './question.css';

export type OnAnswer = (pattern: Section['pattern'], text: string) => void;

export const Answered = ({ text, at }: Answer) => (
  <div class="answered">
    <p class="answered-by">{say('verdict.answered')}</p>
    <p>{text}</p>
    <p class="answered-day">{showDay(at)}</p>
  </div>
);

const LONGEST_ANSWER = 600;

const submit = (event: SubmitEvent, pattern: Section['pattern'], onAnswer: OnAnswer) => {
  event.preventDefault();
  if (!(event.target instanceof HTMLFormElement)) return;
  const text = String(new FormData(event.target).get('answer') ?? '').trim();
  if (text) onAnswer(pattern, text);
};

interface AskProps {
  readonly pattern: Section['pattern'];
  readonly question: string;
  readonly onAnswer: OnAnswer;
}
const Ask = ({ pattern, question, onAnswer }: AskProps) => (
  <details class="ask">
    <summary>{say('report.answer')}</summary>
    <form onSubmit={(event) => submit(event, pattern, onAnswer)}>
      <textarea name="answer" rows={3} maxLength={LONGEST_ANSWER} required aria-label={question} />
      <button type="submit" class="ask-keep">
        {say('report.answer.save')}
      </button>
    </form>
  </details>
);

interface QuestionProps {
  readonly section: Section;
  /** Absent in a sealed file, which cannot take a new answer. */
  readonly onAnswer: OnAnswer | undefined;
}

/** What only the merchant can settle, with the answer if there is one. */
export const Question = ({ section: { pattern, question, answer }, onAnswer }: QuestionProps) => {
  if (!question && !answer) return null;
  const words = question && isCopyKey(question) ? say(question) : question;
  return (
    <div class="question">
      {words && <p class="question-words">{words}</p>}
      {answer && Answered(answer)}
      {words && onAnswer && !answer && <Ask pattern={pattern} question={words} onAnswer={onAnswer} />}
    </div>
  );
};
