import { problemsPageWindow } from '@/domains/practice/submissionPagination';
import './ProblemsPager.css';

export function ProblemsPager({
  page,
  pageSize,
  count,
  total,
  onPageChange,
  alwaysShow = false,
  showSinglePageSummary = false,
  label = '페이지 이동',
  disabled = false,
}: {
  page: number;
  pageSize: number;
  count: number;
  total?: number;
  onPageChange: (page: number) => void;
  alwaysShow?: boolean;
  showSinglePageSummary?: boolean;
  label?: string;
  disabled?: boolean;
}) {
  const canNext =
    total === undefined ? count >= pageSize : (page + 1) * pageSize < total;
  const totalPages =
    total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize));
  const summary = (
    <span className="practice-pager__summary" aria-live="polite">
      현재 <strong>{page + 1}</strong>
      {totalPages === undefined ? '페이지' : ` / 총 ${totalPages}페이지`}
    </span>
  );
  if (!alwaysShow && page === 0 && !canNext) {
    return showSinglePageSummary && total ? (
      <div className="practice-pager">{summary}</div>
    ) : null;
  }
  const pages = problemsPageWindow(
    page,
    totalPages ?? (!canNext ? page + 1 : undefined),
  );
  return (
    <nav
      className="practice-pager"
      aria-label={label}
      aria-busy={disabled || undefined}
    >
      {summary}
      <div className="practice-pager__controls">
        <button
          type="button"
          className="practice-button"
          aria-label="이전 페이지"
          disabled={disabled || page === 0}
          onClick={() => onPageChange(page - 1)}
        >
          이전
        </button>
        <div className="practice-pager__numbers">
          {pages.map((value) =>
            typeof value === 'number' ? (
              <button
                key={value}
                type="button"
                className="practice-button practice-pager__number"
                aria-label={`${value + 1}페이지`}
                data-distant={
                  (pages.length > 3 && Math.abs(value - page) > 1) || undefined
                }
                aria-current={value === page ? 'page' : undefined}
                disabled={disabled || value === page}
                onClick={() => onPageChange(value)}
              >
                {value + 1}
              </button>
            ) : (
              <span key={value} className="practice-pager__gap" aria-hidden>
                …
              </span>
            ),
          )}
        </div>
        <button
          type="button"
          className="practice-button"
          aria-label="다음 페이지"
          disabled={disabled || !canNext}
          onClick={() => onPageChange(page + 1)}
        >
          다음
        </button>
      </div>
    </nav>
  );
}
