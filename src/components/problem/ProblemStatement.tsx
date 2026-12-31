import type { ReactNode } from 'react';
import AccountHandle from '@/components/common/AccountHandle';
import { questionCredits, type PracticeProblem } from '@/domains/practice/api';
import ProblemExamplesGrid from '@/components/problem/ProblemExamplesGrid';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';

export default function ProblemStatement({
  problem,
  document,
  language,
  children,
}: {
  problem: PracticeProblem;
  document:
    | PracticeProblem
    | NonNullable<PracticeProblem['statement_translations']>[string];
  language: string;
  children?: ReactNode;
}) {
  const examples = document.examples?.length
    ? document.examples
    : problem.examples;
  const sections = [
    { heading: '입력', value: document.input, ioFormat: true },
    { heading: '출력', value: document.output, ioFormat: true },
    { heading: '제한', value: document.constraints },
    { heading: '노트', value: document.note },
  ];

  return (
    <article className="practice-detail-document" lang={language}>
      {document.description?.trim() && (
        <div className="practice-detail-statement">
          <MarkdownPreview statement={document.description} />
        </div>
      )}
      {sections.map(
        ({ heading, value, ioFormat }) =>
          value?.trim() && (
            <section className="practice-detail-statement" key={heading}>
              <h2>{heading}</h2>
              <MarkdownPreview statement={value} ioFormat={ioFormat} />
            </section>
          ),
      )}
      {examples.length > 0 && (
        <section className="practice-detail-statement">
          <h2>예제</h2>
          <ProblemExamplesGrid examples={examples} />
        </section>
      )}
      {Boolean(problem.contributors?.length) && (
        <section className="practice-detail-statement">
          <h2>기여한 사람</h2>
          <dl className="practice-contributors">
            {Object.entries(questionCredits).map(([kind, label]) => {
              const entries = problem.contributors?.filter(
                (item) => item.kind === kind,
              );
              if (!entries?.length) return null;
              return (
                <div key={kind}>
                  <dt>{label}</dt>
                  <dd>
                    {entries.map(({ handle }) => (
                      <AccountHandle key={handle} user={{}} handle={handle}>
                        @{handle}
                      </AccountHandle>
                    ))}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
      {children}
    </article>
  );
}
