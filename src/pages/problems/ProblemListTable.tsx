import { Link, useLocation } from 'react-router-dom';
import ProblemSolveState from '@/components/problem/ProblemSolveState';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { problemPath, type ProblemSummary } from '@/domains/practice/api';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import { Mark } from './CatalogViews';
import type { useBookmarks } from './useBookmarks';
import './ProblemCatalog.css';

const formatNumber = new Intl.NumberFormat('ko-KR');
function Count({ value }: { value?: number | null }) {
  return value == null ? (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">집계 정보 없음</span>
    </>
  ) : (
    formatNumber.format(value)
  );
}

function ProblemBadges({ problem }: { problem: ProblemSummary }) {
  return (
    <>
      {problem.score_mode === 'ioi' && (
        <span className="catalog-badge catalog-badge-score">부분점수</span>
      )}
      {problem.interactive && (
        <span className="catalog-badge catalog-badge-interactive">
          인터랙티브
        </span>
      )}
      {problem.judging_enabled === false && (
        <span className="catalog-badge">채점 준비 중</span>
      )}
    </>
  );
}

export default function ProblemListTable({
  items,
  headingId,
  label,
  ordered = false,
  pending = false,
  bookmarks,
}: {
  items: ProblemSummary[];
  headingId: string;
  label: string;
  ordered?: boolean;
  pending?: boolean;
  bookmarks?: ReturnType<typeof useBookmarks>;
}) {
  const { pathname, search } = useLocation();
  const catalogLocation = pathname + search;
  return (
    <div
      className="practice-catalog-surface"
      role="region"
      aria-busy={pending}
      inert={pending}
      aria-labelledby={headingId}
      tabIndex={0}
    >
      <table className="practice-catalog-table" aria-label={label}>
        <thead>
          <tr>
            {ordered && (
              <th scope="col" className="col-order">
                순서
              </th>
            )}
            <th scope="col" className="col-number">
              번호
            </th>
            <th scope="col">제목</th>
            <th scope="col" className="col-stat col-count">
              제출 수
            </th>
            <th scope="col" className="col-stat col-count">
              정답 수
            </th>
            <th scope="col" className="col-stat">
              맞힌 사람
            </th>
            <th
              scope="col"
              className="col-stat"
              title="정답 제출 수 ÷ 유효 제출 수"
            >
              정답 비율
            </th>
            <th scope="col" className="col-stat col-limit">
              시간 제한
            </th>
            <th scope="col" className="col-stat col-limit">
              메모리 제한
            </th>
            {bookmarks && (
              <th scope="col" className="col-save">
                <span className="sr-only">북마크</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((problem, index) => (
            <tr key={problem.id}>
              {ordered && <td className="col-order">{index + 1}</td>}
              <td className="col-number">{formatProblemNumber(problem.id)}</td>
              <td className="practice-catalog-title">
                <div className="catalog-title-row">
                  {bookmarks && <ProblemSolveState problem={problem} compact />}
                  <div className="catalog-title-body">
                    <div className="practice-catalog-heading">
                      <ProblemTier problem={problem} />
                      <div>
                        <Link
                          className={
                            ordered ? 'workbook-problem-link' : undefined
                          }
                          to={problemPath(problem.id)}
                          state={{ catalogLocation }}
                        >
                          {problem.title}
                        </Link>
                        <ProblemBadges problem={problem} />
                      </div>
                    </div>
                    {problem.source_label && (
                      <span
                        className="practice-catalog-source"
                        title={problem.source_label}
                      >
                        {problem.source_label}
                      </span>
                    )}
                  </div>
                </div>
              </td>
              <td className="col-stat col-count" data-label="제출 수">
                <Count value={problem.submission_count} />
              </td>
              <td className="col-stat col-count" data-label="정답 수">
                <Count value={problem.accepted_count} />
              </td>
              <td className="col-stat" data-label="맞힌 사람">
                <Count value={problem.solved_count} />
              </td>
              <td
                className={
                  problem.acceptance_rate == null
                    ? 'col-stat'
                    : 'col-stat col-rate'
                }
                data-label="정답 비율"
              >
                {problem.acceptance_rate == null
                  ? '—'
                  : problem.acceptance_rate.toFixed(2) + '%'}
              </td>
              <td className="col-stat col-limit" data-label="시간 제한">
                {formatNumber.format(problem.time_limit_ms / 1000)}초
              </td>
              <td className="col-stat col-limit" data-label="메모리 제한">
                {formatNumber.format(problem.memory_limit_mb)} MB
              </td>
              {bookmarks && (
                <td className="col-save">
                  <Mark bookmarks={bookmarks} problem={problem} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
