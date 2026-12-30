import { ChevronLeft, ChevronRight } from 'lucide-react';
import { problemsPageWindow } from '@/domains/practice/submissionPagination';
import './ProblemsPager.css';

export function ProblemsPager({
  page,
  pageSize,
  count,
  total,
  onPageChange,
  compact = false,
  iconsOnly = false,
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
  compact?: boolean;
  iconsOnly?: boolean;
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
    <span
      className="practice-pager__summary"
      aria-live="polite"
      aria-atomic="true"
    >
      {!compact && '현재 '}
      <strong>{page + 1}</strong>
      {compact
        ? totalPages !== undefined && ` / ${totalPages}`
        : totalPages === undefined
          ? '페이지'
          : ` / 총 ${totalPages}페이지`}
    </span>
  );
  if (!alwaysShow && page === 0 && !canNext) {
    return showSinglePageSummary && total ? (
      <div className="practice-pager">{summary}</div>
    ) : null;
  }
  const stepClass = compact ? 'practice-pager__step' : 'practice-button';
  const pages = compact
    ? []
    : problemsPageWindow(page, totalPages ?? (!canNext ? page + 1 : undefined));
  return (
    <nav
      className={
        compact ? 'practice-pager practice-pager--compact' : 'practice-pager'
      }
      aria-label={label}
      aria-busy={disabled || undefined}
    >
      {!compact && summary}
      <div className="practice-pager__controls">
        <button
          type="button"
          className={stepClass}
          aria-label="이전 페이지"
          disabled={disabled || page === 0}
          onClick={() => onPageChange(page - 1)}
        >
          {compact && <ChevronLeft aria-hidden size={16} />}
          {(!compact || !iconsOnly) && '이전'}
        </button>
        {compact ? (
          summary
        ) : (
          <div className="practice-pager__numbers">
            {pages.map((value) =>
              typeof value === 'number' ? (
                <button
                  key={value}
                  type="button"
                  className="practice-button practice-pager__number"
                  aria-label={`${value + 1}페이지`}
                  data-distant={
                    (pages.length > 3 && Math.abs(value - page) > 1) ||
                    undefined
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
        )}
        <button
          type="button"
          className={stepClass}
          aria-label="다음 페이지"
          disabled={disabled || !canNext}
          onClick={() => onPageChange(page + 1)}
        >
          {(!compact || !iconsOnly) && '다음'}
          {compact && <ChevronRight aria-hidden size={16} />}
        </button>
      </div>
    </nav>
  );
}
