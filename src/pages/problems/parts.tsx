import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { problemsLoginUrl } from '@/auth/session';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import type { ProblemsAccount } from '@/domains/practice/api';
import { accountIdentityLabel } from '@/auth/session';
import { formatUserApiError, isApiClientError } from '@/shared/api/errors';
import PageNotice from '@/shared/ui/PageNotice';
import { problemsPageWindow } from '@/domains/practice/submissionPagination';
import './ProblemsPager.css';

export type ProblemsAccess = {
  token?: string;
  profile?: ProblemsAccount;
  pending: boolean;
  error: unknown;
  retry: () => void;
};

export function ProblemsError({
  error,
  message,
  onRetry,
}: {
  error: unknown;
  message: string;
  onRetry?: () => void;
}) {
  const detail =
    isApiClientError(error) &&
    error.status < 500 &&
    error.code.startsWith('problems_')
      ? error.message
      : formatUserApiError(error, message);
  return (
    <div className="practice-state">
      <PageNotice status="error" message={detail} />
      {onRetry && (
        <button type="button" className="practice-button" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

export function ProblemsLoading({ children }: { children: ReactNode }) {
  return (
    <div className="practice-state" role="status">
      {children}
    </div>
  );
}

export function ProblemsGate({
  access,
  action,
  admin = false,
  children,
}: {
  access: ProblemsAccess;
  action: string;
  admin?: boolean;
  children: (token: string) => ReactNode;
}) {
  const { pathname, search, hash } = useLocation();
  const next = pathname + search + hash;
  if (access.pending)
    return <ProblemsLoading>계정을 확인하고 있습니다.</ProblemsLoading>;
  if (access.error) {
    return (
      <ProblemsError
        error={access.error}
        message="계정 정보를 불러오지 못했습니다"
        onRetry={access.retry}
      />
    );
  }
  if (!access.token) {
    return (
      <div className="practice-state">
        <p>{action}에는 ZOJ 계정이 필요합니다.</p>
        <a
          className="practice-button practice-button--primary"
          href={problemsLoginUrl(next)}
        >
          로그인
        </a>
      </div>
    );
  }
  if (admin && !access.profile?.is_service_master) {
    return (
      <div className="practice-state" role="status">
        서비스 관리자만 문제를 심사할 수 있습니다.
      </div>
    );
  }
  if (!access.profile?.handle) {
    return (
      <div className="practice-state">
        <p>
          {action}에 사용할 {accountIdentityLabel}를 등록하세요.
        </p>
        <Link
          className="practice-button practice-button--primary"
          to={'/problems/account?next=' + encodeURIComponent(next)}
        >
          아이디 등록
        </Link>
      </div>
    );
  }
  return children(access.token);
}

export function ProblemsPager({
  page,
  pageSize,
  count,
  total,
  onPageChange,
  alwaysShow = false,
  showPageCount = false,
  disabled = false,
}: {
  page: number;
  pageSize: number;
  count: number;
  total?: number;
  onPageChange: (page: number) => void;
  alwaysShow?: boolean;
  showPageCount?: boolean;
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
    return showPageCount && total ? (
      <div className="practice-pager">{summary}</div>
    ) : null;
  }
  if (alwaysShow) {
    const pages = problemsPageWindow(
      page,
      totalPages ?? (!canNext ? page + 1 : undefined),
    );
    return (
      <nav
        className="practice-pager practice-pager--expanded"
        aria-label="페이지 이동"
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
  return (
    <nav className="practice-pager" aria-label="페이지 이동">
      <button
        type="button"
        className="practice-button"
        disabled={disabled || page === 0}
        onClick={() => onPageChange(page - 1)}
      >
        이전
      </button>
      {showPageCount ? summary : <span>{page + 1}페이지</span>}
      <button
        type="button"
        className="practice-button"
        disabled={disabled || !canNext}
        onClick={() => onPageChange(page + 1)}
      >
        다음
      </button>
    </nav>
  );
}

export function ProblemsSearch({
  label,
  onSearch,
  initialValue = '',
}: {
  label: string;
  onSearch: (keyword: string) => void;
  initialValue?: string;
}) {
  const [draft, setDraft] = useState(initialValue);
  return (
    <form
      className="practice-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(draft.trim());
      }}
    >
      <label>
        <InterfaceIcon name="search" size={18} />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          maxLength={120}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      <button type="submit" className="practice-button">
        검색
      </button>
    </form>
  );
}

const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

export function ProblemsDate({ value }: { value: string }) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return (
    <time dateTime={date.toISOString()}>{timeFormatter.format(date)}</time>
  );
}
