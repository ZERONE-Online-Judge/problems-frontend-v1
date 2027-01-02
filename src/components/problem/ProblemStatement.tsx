import type { ReactNode } from 'react';
import AccountHandle from '@/components/common/AccountHandle';
import {
  contributionRoles,
  type PracticeProblem,
} from '@/domains/practice/api';
import ProblemOrigin from './ProblemOrigin';
import {
  sourceCitation,
  problemSourceParts,
} from '@/domains/practice/problemSource';
import ProblemExamplesGrid from '@/components/problem/ProblemExamplesGrid';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';

function ProblemSource({
  problem,
  source,
}: {
  problem: PracticeProblem;
  source?: string;
}) {
  const citation =
    problem.source_path && problem.source_label
      ? sourceCitation(
          source ?? '',
          problem.source_path,
          problem.source_label,
          problem.statement_translations?.en?.title,
        )
      : source;
  if (!problem.source_path && !citation?.trim()) return null;
  const parts = problemSourceParts(citation ?? '');
  return (
    <section className="practice-detail-statement practice-source">
      <h2>출처</h2>
      {parts && (
        <div className="practice-source-heading">
          <MarkdownPreview statement={parts.title} />
          {parts.license && (
            <div className="practice-source-license">
              <MarkdownPreview statement={parts.license} />
            </div>
          )}
        </div>
      )}
      <ProblemOrigin
        problem={problem}
        originalTitle={
          parts ? problem.statement_translations?.en?.title : undefined
        }
      />
      {parts?.details && (
        <div className="practice-source-details">
          <MarkdownPreview statement={parts.details} />
        </div>
      )}
      {!parts && citation?.trim() && <MarkdownPreview statement={citation} />}
    </section>
  );
}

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
      <ProblemSource problem={problem} source={document.source} />
      {Boolean(problem.contributors?.length) && (
        <section className="practice-detail-statement">
          <h2>기여자</h2>
          <dl className="practice-contributors">
            {Object.entries(contributionRoles).map(([kind, label]) => {
              const entries = problem.contributors?.filter(
                (item) => item.kind === kind,
              );
              if (!entries?.length) return null;
              return (
                <div key={kind}>
                  <dt>{label}</dt>
                  <dd>
                    {entries.map(({ handle, name }) =>
                      handle ? (
                        <AccountHandle key={'@' + handle} user={{}} handle={handle}>
                          @{handle}
                        </AccountHandle>
                      ) : (
                        <span key={name}>{name}</span>
                      ),
                    )}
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
