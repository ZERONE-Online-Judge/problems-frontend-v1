import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { problemsLoginUrl } from '@/auth/session';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemExamplesGrid from '@/components/problem/ProblemExamplesGrid';
import StatementLanguageSelect from '@/components/problem/StatementLanguageSelect';
import type { PracticeProblem, ProblemsAccount } from '@/domains/practice/api';
import { accountIdentityLabel } from '@/auth/session';
import { useStatementLanguage } from '@/domains/problemManagement/useStatementLanguage';
import { formatUserApiError, isApiClientError } from '@/shared/api/errors';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';
import PageNotice from '@/shared/ui/PageNotice';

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
        message="Problems 계정을 불러오지 못했습니다"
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

export function ProblemLimits({ problem }: { problem: PracticeProblem }) {
  return (
    <dl className="practice-limits">
      <div>
        <dt>
          <InterfaceIcon name="clock" size={16} /> 시간 제한
        </dt>
        <dd>{(problem.time_limit_ms / 1000).toLocaleString('ko-KR')}초</dd>
      </div>
      <div>
        <dt>
          <InterfaceIcon name="memory" size={16} /> 메모리 제한
        </dt>
        <dd>{problem.memory_limit_mb.toLocaleString('ko-KR')} MB</dd>
      </div>
    </dl>
  );
}

export function ProblemDocument({ problem }: { problem: PracticeProblem }) {
  const baseLanguage = problem.default_language || 'ko';
  const versions = problem.statement_translations ?? {};
  const languages = [...new Set([baseLanguage, ...Object.keys(versions)])];
  const [language, selectLanguage] = useStatementLanguage(
    languages,
    baseLanguage,
  );
  const document =
    language === baseLanguage ? problem : (versions[language] ?? problem);
  const examples = document.examples?.length
    ? document.examples
    : problem.examples;
  const sections = [
    { heading: '문제', value: document.description },
    { heading: '입력', value: document.input },
    { heading: '출력', value: document.output },
    { heading: '제한', value: document.constraints },
    { heading: '참고', value: document.note },
  ];
  return (
    <div className="practice-document" lang={language}>
      {languages.length > 1 && (
        <div className="mb-5">
          <StatementLanguageSelect
            languages={languages}
            defaultLanguage={baseLanguage}
            selected={language}
            onChange={selectLanguage}
          />
        </div>
      )}
      {document.title && document.title !== problem.title && (
        <h2 className="mb-6">{document.title}</h2>
      )}
      {sections.map(
        ({ heading, value }) =>
          value?.trim() && (
            <section key={heading}>
              <h2>{heading}</h2>
              <MarkdownPreview statement={value} />
            </section>
          ),
      )}
      {examples.length > 0 && (
        <section>
          <h2>예제</h2>
          <ProblemExamplesGrid examples={examples} />
        </section>
      )}
    </div>
  );
}

export function ProblemsPager({
  page,
  pageSize,
  count,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  count: number;
  total?: number;
  onPageChange: (page: number) => void;
}) {
  const canNext =
    total === undefined ? count >= pageSize : (page + 1) * pageSize < total;
  if (page === 0 && !canNext) return null;
  return (
    <nav className="practice-pager" aria-label="페이지 이동">
      <button
        type="button"
        className="practice-button"
        disabled={page === 0}
        onClick={() => onPageChange(page - 1)}
      >
        이전
      </button>
      <span>{page + 1}페이지</span>
      <button
        type="button"
        className="practice-button"
        disabled={!canNext}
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
}: {
  label: string;
  onSearch: (keyword: string) => void;
}) {
  const [draft, setDraft] = useState('');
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
