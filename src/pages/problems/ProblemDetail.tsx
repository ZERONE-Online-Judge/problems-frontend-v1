import {
  ACTIVE_LANGUAGE_IDS,
  isActiveLanguage,
} from '../../shared/judgeCatalog.ts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemExamplesGrid from '@/components/problem/ProblemExamplesGrid';
import ProblemSubmitPanel from '@/components/problem/ProblemSubmitPanel';
import StatementLanguageSelect from '@/components/problem/StatementLanguageSelect';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getPracticeProblem,
  getPracticeSubmission,
  getProblemManagementAccess,
  submitPracticeSolution,
  type PracticeLanguageLimits,
  type PracticeProblem,
} from '@/domains/practice/api';
import { statementLanguageLabel } from '@/domains/problemManagement/statementLanguages';
import { useStatementLanguage } from '@/domains/problemManagement/useStatementLanguage';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import {
  submissionStatusLabel,
  submissionStatusTone,
} from '@/domains/submissionScoreboard/status';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import { ApiClientError, formatUserApiError } from '@/shared/api/errors';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';
import CodeEditor from '@/shared/ui/CodeEditor';
import { ProblemQuestions } from './Community';
import { ProblemSubmissionHistory } from './ProblemLibrary';
import ProblemRecords from './ProblemRecords';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  type ProblemsAccess,
} from './parts';
import './ProblemDetail.css';

const supportedLanguages: JudgeLanguage[] = [...ACTIVE_LANGUAGE_IDS];

const views = [
  { key: 'statement', label: '문제', needsJudging: false },
  { key: 'submit', label: '코드 제출', needsJudging: true },
  { key: 'mine', label: '내 제출', needsJudging: false },
  { key: 'questions', label: '질문', needsJudging: false },
  { key: 'statistics', label: '풀이 통계', needsJudging: false },
] as const;

const numberFormatter = new Intl.NumberFormat('ko-KR');
const percentageFormatter = new Intl.NumberFormat('ko-KR', {
  maximumFractionDigits: 2,
});

function formatCount(value?: number) {
  return value === undefined ? '—' : numberFormatter.format(value);
}

function formatRate(value?: number | null) {
  return value == null ? '—' : percentageFormatter.format(value) + '%';
}

function formatTime(value?: number | null) {
  return value == null ? '—' : numberFormatter.format(value / 1000) + '초';
}

function formatMemory(value?: number | null) {
  return value == null ? '—' : numberFormatter.format(value) + ' MB';
}

function formatAdjustment(disabled?: boolean | null) {
  if (disabled === true) return '미사용';
  if (disabled === false) return '사용';
  return '설정 정보 없음';
}

function adjustmentDisabled(limits: PracticeLanguageLimits) {
  return typeof limits.automatic_adjustment === 'boolean'
    ? !limits.automatic_adjustment
    : limits.disable_auto_adjustment;
}

export default function ProblemDetail({ access }: { access: ProblemsAccess }) {
  const { problemId = '' } = useParams();
  const query = useQuery({
    queryKey: ['practice', 'problem', problemId],
    queryFn: ({ signal }) => getPracticeProblem(problemId, signal),
  });

  if (query.isPending)
    return <ProblemsLoading>문제를 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <ProblemsError
        error={query.error}
        message="문제를 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );

  return (
    <ProblemWorkspace key={problemId} problem={query.data} access={access} />
  );
}

function ProblemWorkspace({
  problem,
  access,
}: {
  problem: PracticeProblem;
  access: ProblemsAccess;
}) {
  const [search] = useSearchParams();
  const { state } = useLocation();
  const management = useQuery({
    queryKey: [
      'practice',
      'management-access',
      tokenQueryIdentity(access.token || ''),
    ],
    queryFn: ({ signal }) => getProblemManagementAccess(access.token!, signal),
    enabled: Boolean(access.token),
    staleTime: 30_000,
    retry: false,
  });
  const canManage = Boolean(
    access.token &&
    management.data?.permissions.some((permission) =>
      [
        'problems.content.view',
        'problems.content.update',
        'problems.judge.view',
        'problems.judge.update',
        'problems.rejudge',
      ].includes(permission),
    ),
  );
  const returnPath = state?.catalogLocation;
  const catalogPath =
    typeof returnPath === 'string' && /^\/problems(?:\?|$)/.test(returnPath)
      ? returnPath
      : '/problems';
  const canJudge =
    problem.judging_enabled !== false && problem.languages?.length !== 0;
  const viewingSource = Boolean(search.get('submission_id') && access.token);
  const tabs = views.filter(
    ({ key, needsJudging }) =>
      canJudge || !needsJudging || (key === 'submit' && viewingSource),
  );
  const requestedView = search.get('view');
  const view =
    requestedView === 'combined' && canJudge
      ? 'combined'
      : (tabs.find(({ key }) => key === requestedView)?.key ?? 'statement');
  const showStatement = view === 'combined' || view === 'statement';
  const showSubmit = view === 'combined' || view === 'submit';
  const problemQuery = '?problem_id=' + encodeURIComponent(problem.id);
  const defaultLanguage = problem.default_language || 'ko';
  const versions = problem.statement_translations ?? {};
  const languages = [...new Set([defaultLanguage, ...Object.keys(versions)])];
  const [language, selectLanguage] = useStatementLanguage(
    languages,
    defaultLanguage,
  );
  const document =
    language === defaultLanguage ? problem : (versions[language] ?? problem);

  function tabLocation(key: (typeof views)[number]['key'] | 'combined') {
    const next = new URLSearchParams(search);
    if (key === 'statement') next.delete('view');
    else next.set('view', key);
    return { search: next.toString() };
  }

  return (
    <div className="practice-detail">
      <header className="practice-detail-heading">
        <div className="practice-detail-heading-actions">
          <Link
            to={catalogPath}
            className="practice-button practice-detail-list-link"
          >
            <InterfaceIcon name="arrowLeft" size={16} /> 문제 목록
          </Link>
          <div className="practice-detail-secondary-actions">
            {canManage && (
              <a
                className="practice-detail-secondary"
                href={
                  'https://admin.zoj.kr/problems/manage/' +
                  encodeURIComponent(problem.id)
                }
              >
                문제 관리 <InterfaceIcon name="arrowRight" size={16} />
              </a>
            )}
            <Link
              className="practice-detail-secondary"
              to={'/problems/workbooks/new' + problemQuery}
            >
              <InterfaceIcon name="list" size={16} /> 문제셋 만들기
            </Link>
          </div>
        </div>
        <span className="practice-detail-number">문제 {problem.id}</span>
        <h1 className="practice-detail-title" lang={language}>
          {document.title || problem.title}
        </h1>
      </header>
      <div className="practice-detail-toolbar">
        <nav className="practice-detail-tabs" aria-label="문제 메뉴">
          {tabs.map(({ key, label }) => (
            <Link
              key={key}
              to={tabLocation(key)}
              state={state}
              aria-current={
                view === key || (key === 'statement' && view === 'combined')
                  ? 'page'
                  : undefined
              }
            >
              {label}
            </Link>
          ))}
          <Link to={'/problems/status' + problemQuery}>전체 제출</Link>
        </nav>
        {canJudge && showStatement && (
          <Link
            className="practice-button practice-detail-split"
            to={tabLocation(view === 'combined' ? 'statement' : 'combined')}
            state={state}
          >
            <InterfaceIcon
              name={view === 'combined' ? 'list' : 'code'}
              size={16}
            />
            {view === 'combined' ? '지문 넓게 보기' : '문제와 코드 나란히 보기'}
          </Link>
        )}
      </div>
      {view === 'mine' ? (
        <ProblemSubmissionHistory problemId={problem.id} access={access} />
      ) : view === 'questions' ? (
        <ProblemQuestions problemId={problem.id} access={access} />
      ) : (
        <div className="practice-detail-workspace" data-view={view}>
          {showStatement && (
            <ProblemStatement
              problem={problem}
              document={document}
              language={language}
              languages={languages}
              defaultLanguage={defaultLanguage}
              selectLanguage={selectLanguage}
            />
          )}
          {showSubmit && (
            <div className="practice-detail-submit">
              <ProblemsGate access={access} action="코드 제출">
                {(token) => (
                  <PracticeSubmit
                    key={
                      tokenQueryIdentity(token) +
                      ':' +
                      (search.get('submission_id') ?? '')
                    }
                    sourceSubmissionId={
                      search.get('submission_id') || undefined
                    }
                    problem={problem}
                    token={token}
                    standalone={view === 'submit'}
                  />
                )}
              </ProblemsGate>
            </div>
          )}
          {view === 'statistics' && <ProblemStatistics problem={problem} />}
        </div>
      )}
    </div>
  );
}

function ProblemStatement({
  problem,
  document,
  language,
  languages,
  defaultLanguage,
  selectLanguage,
}: {
  problem: PracticeProblem;
  document:
    | PracticeProblem
    | NonNullable<PracticeProblem['statement_translations']>[string];
  language: string;
  languages: string[];
  defaultLanguage: string;
  selectLanguage: (language: string) => void;
}) {
  const examples = document.examples?.length
    ? document.examples
    : problem.examples;
  const sections = [
    { heading: '입력', value: document.input },
    { heading: '출력', value: document.output },
    { heading: '제한', value: document.constraints },
    { heading: '노트', value: document.note },
  ];

  return (
    <article className="practice-detail-document" lang={language}>
      <header className="practice-detail-document-header">
        <ProblemMetadata problem={problem} />
        <StatementLanguageSelect
          languages={languages}
          defaultLanguage={defaultLanguage}
          selected={language}
          onChange={selectLanguage}
        />
      </header>
      {document.description?.trim() && (
        <div className="practice-detail-statement">
          <MarkdownPreview statement={document.description} />
        </div>
      )}
      {sections.map(
        ({ heading, value }) =>
          value?.trim() && (
            <section className="practice-detail-statement" key={heading}>
              <h2>{heading}</h2>
              <MarkdownPreview statement={value} />
            </section>
          ),
      )}
      {examples.length > 0 && (
        <section className="practice-detail-statement">
          <h2>예제</h2>
          <ProblemExamplesGrid examples={examples} />
        </section>
      )}
      <StatementStatistics problem={problem} />
    </article>
  );
}

function StatementStatistics({ problem }: { problem: PracticeProblem }) {
  const stats = [
    [problem.attempted_count, '시도 인원', '명'],
    [problem.solved_count, '정답 인원', '명'],
    [problem.acceptance_rate, '제출 정답률', '%'],
  ] as const;
  if (stats.every(([value]) => value == null)) return null;

  return (
    <dl className="practice-detail-statement-stats" aria-label="풀이 요약">
      {stats.map(
        ([value, label, unit]) =>
          value != null && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {unit === '%' ? formatRate(value) : formatCount(value) + unit}
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}

function ProblemMetadata({ problem }: { problem: PracticeProblem }) {
  const statementLanguages = problem.statement_languages ?? [
    ...new Set([
      problem.default_language || 'ko',
      ...Object.keys(problem.statement_translations ?? {}),
    ]),
  ];
  const effectiveLimits = Object.entries(
    problem.effective_language_limits ?? {},
  );
  const languageLimits = effectiveLimits.length
    ? effectiveLimits
    : Object.entries(problem.language_resource_limits ?? {});
  const adjustmentValues = languageLimits
    .map(([, limits]) => adjustmentDisabled(limits))
    .filter((value): value is boolean => typeof value === 'boolean');
  const adjustment = adjustmentValues.length
    ? new Set(adjustmentValues).size > 1 ||
      adjustmentValues.length !== problem.languages?.length
      ? '언어별 설정'
      : formatAdjustment(adjustmentValues[0])
    : languageLimits.length
      ? '언어별 설정'
      : '기본 자동 보정 적용';
  const judging =
    problem.judging_enabled == null
      ? '상태 정보 없음'
      : problem.judging_enabled
        ? '가능'
        : '불가';
  const scoring =
    problem.score_mode === 'ioi'
      ? '점수제'
      : problem.score_mode === 'acm'
        ? '정답·오답'
        : '방식 정보 없음';
  const origin =
    problem.source_kind === 'editor'
      ? 'ZOJ Editor'
      : problem.source_kind === 'contest'
        ? 'ZOJ Contest'
        : undefined;

  return (
    <>
      <dl className="practice-detail-pills">
        <div>
          <dt>시간</dt>
          <dd>{formatTime(problem.time_limit_ms)}</dd>
        </div>
        <div>
          <dt>메모리</dt>
          <dd>{formatMemory(problem.memory_limit_mb)}</dd>
        </div>
        <div data-accent={problem.score_mode === 'ioi' ? 'true' : undefined}>
          <dt>채점 방식</dt>
          <dd>{scoring}</dd>
        </div>
        <div data-enabled={problem.judging_enabled}>
          <dt>채점</dt>
          <dd>{judging}</dd>
        </div>
      </dl>
      <details className="practice-detail-settings">
        <summary>지원 언어·채점 설정</summary>
        <dl className="practice-detail-facts">
          <div>
            <dt>제출 언어</dt>
            <dd>
              {problem.languages?.length
                ? problem.languages.map(judgeLanguageLabel).join(', ')
                : problem.languages
                  ? '없음'
                  : '지원 정보 없음'}
            </dd>
          </div>
          <div>
            <dt>지문 언어</dt>
            <dd>
              {statementLanguages.length
                ? statementLanguages.map(statementLanguageLabel).join(', ')
                : '언어 정보 없음'}
            </dd>
          </div>
          <div>
            <dt>시간·메모리 자동 보정</dt>
            <dd>{adjustment}</dd>
          </div>
          {problem.author_name && (
            <div>
              <dt>출제</dt>
              <dd>@{problem.author_name}</dd>
            </div>
          )}
          {origin && (
            <div>
              <dt>공개 경로</dt>
              <dd>{origin}</dd>
            </div>
          )}
          {problem.difficulty && (
            <div>
              <dt>난이도</dt>
              <dd>{problem.difficulty}</dd>
            </div>
          )}
          {problem.published_at && (
            <div>
              <dt>공개일</dt>
              <dd>
                <ProblemsDate value={problem.published_at} />
              </dd>
            </div>
          )}
        </dl>
        {languageLimits.length > 0 && (
          <LanguageLimits
            limits={languageLimits}
            effective={effectiveLimits.length > 0}
          />
        )}
      </details>
    </>
  );
}

function LanguageLimits({
  limits,
  effective,
}: {
  limits: [string, PracticeLanguageLimits][];
  effective: boolean;
}) {
  return (
    <div className="practice-detail-resources">
      <p>{effective ? '언어별 기본 제한' : '언어별 제한 설정'}</p>
      <div className="practice-table-scroll">
        <table className="practice-table">
          <thead>
            <tr>
              <th scope="col">언어</th>
              <th scope="col">시간</th>
              <th scope="col">메모리</th>
              <th scope="col">자동 보정</th>
            </tr>
          </thead>
          <tbody>
            {limits.map(([language, value]) => (
              <tr key={language}>
                <th scope="row">{judgeLanguageLabel(language)}</th>
                <td>{formatTime(value.time_limit_ms)}</td>
                <td>{formatMemory(value.memory_limit_mb)}</td>
                <td>{formatAdjustment(adjustmentDisabled(value))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProblemStatistics({ problem }: { problem: PracticeProblem }) {
  const userRate =
    problem.attempted_count && problem.solved_count != null
      ? (problem.solved_count / problem.attempted_count) * 100
      : undefined;
  const counts = [
    ['시도 인원', formatCount(problem.attempted_count)],
    ['정답 인원', formatCount(problem.solved_count)],
    ['풀이 성공률', formatRate(userRate)],
    ['유효 제출', formatCount(problem.submission_count)],
    ['정답 제출', formatCount(problem.accepted_count)],
    ['제출 정답률', formatRate(problem.acceptance_rate)],
  ];
  const verdicts = Object.entries(problem.verdict_counts ?? {})
    .filter(([, count]) => count > 0)
    .sort(
      ([firstStatus, firstCount], [secondStatus, secondCount]) =>
        Number(secondStatus === 'accepted') -
          Number(firstStatus === 'accepted') || secondCount - firstCount,
    );

  return (
    <section
      className="practice-detail-statistics"
      aria-labelledby="practice-statistics-title"
    >
      <header>
        <h2 id="practice-statistics-title">풀이 통계</h2>
      </header>
      <dl className="practice-detail-stat-grid">
        {counts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="practice-detail-stat-note">
        인원은 계정별로 한 번만 셉니다. 채점 대기·진행 중, 컴파일 오류, 시스템
        오류는 집계에서 제외합니다.
      </p>
      <section
        className="practice-detail-verdicts"
        aria-labelledby="practice-verdicts-title"
      >
        <h3 id="practice-verdicts-title">제출 결과 분포</h3>
        {verdicts.length ? (
          <div className="practice-table-scroll">
            <table className="practice-table">
              <thead>
                <tr>
                  <th scope="col">결과</th>
                  <th scope="col">제출 수</th>
                  <th scope="col">비율</th>
                </tr>
              </thead>
              <tbody>
                {verdicts.map(([status, count]) => (
                  <tr key={status}>
                    <th scope="row">
                      <span
                        className="practice-verdict"
                        data-tone={submissionStatusTone(status)}
                      >
                        {submissionStatusLabel(status)}
                      </span>
                    </th>
                    <td>{formatCount(count)}</td>
                    <td>
                      {formatRate(
                        problem.submission_count
                          ? (count / problem.submission_count) * 100
                          : undefined,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="practice-detail-stat-note">
            {problem.submission_count === 0
              ? '아직 집계된 제출이 없습니다.'
              : '제출 결과 분포를 확인할 수 없습니다.'}
          </p>
        )}
      </section>
      <ProblemRecords problem={problem} />
    </section>
  );
}

function PracticeSubmit({
  problem,
  token,
  standalone,
  sourceSubmissionId,
}: {
  problem: PracticeProblem;
  token: string;
  standalone: boolean;
  sourceSubmissionId?: string;
}) {
  const navigate = useNavigate();
  const allowed = useMemo(() => {
    const available = supportedLanguages;
    return available.filter(
      (language) => !problem.languages || problem.languages.includes(language),
    );
  }, [problem.languages]);
  const client = useQueryClient();
  const identity = tokenQueryIdentity(token);
  const storageKey =
    identity === 'previous-session'
      ? null
      : 'zoj.practiceDraft.' +
        encodeURIComponent(identity) +
        '.' +
        encodeURIComponent(problem.id);
  const [draft, setDraft] = useState(() => {
    const empty = { language: allowed[0] ?? ('cpp17' as const), code: '' };
    if (!storageKey) return empty;
    try {
      const restored = JSON.parse(
        window.localStorage.getItem(storageKey) ?? 'null',
      );
      return restored
        ? {
            language:
              allowed.find((lang) => lang === restored.language) ??
              empty.language,
            code: typeof restored.code === 'string' ? restored.code : '',
          }
        : empty;
    } catch {
      return empty;
    }
  });
  const draftRef = useRef(draft);
  const language = draft.language;
  const updateDraft = useCallback(
    (update: Partial<typeof draft>) => {
      const next = { ...draftRef.current, ...update };
      draftRef.current = next;
      setDraft(next);
      if (!storageKey) return;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Storage availability does not affect editing.
      }
    },
    [storageKey],
  );
  const [sourceLoading, setSourceLoading] = useState(
    Boolean(sourceSubmissionId),
  );
  const [sourceError, setSourceError] = useState<unknown>();
  const [historicalSource, setHistoricalSource] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState<string>();
  const loadedSource = useRef<string | null>(null);
  useEffect(() => {
    if (!sourceSubmissionId || loadedSource.current === sourceSubmissionId)
      return;
    const controller = new AbortController();
    setSourceLoading(true);
    setSourceError(undefined);
    getPracticeSubmission(token, sourceSubmissionId, controller.signal)
      .then((submission) => {
        if (controller.signal.aborted) return;
        if (submission.problem_id !== problem.id) {
          throw new ApiClientError(
            409,
            'problems_submission_problem_mismatch',
            '이 문제에 제출한 코드를 선택해 주세요.',
          );
        }
        setHistoricalSource(Boolean(submission.legacy_language));
        setSourceLanguage(submission.language);
        updateDraft({
          language: isActiveLanguage(submission.language)
            ? submission.language
            : draftRef.current.language,
          code: submission.source_code,
        });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setSourceError(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          loadedSource.current = sourceSubmissionId;
          setSourceLoading(false);
        }
      });
    return () => controller.abort();
  }, [sourceSubmissionId, token, problem.id, allowed, updateDraft]);
  const mutation = useMutation({
    mutationFn: () =>
      submitPracticeSolution(token, problem.id, language, draft.code),
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: ['practice', 'submissions', identity],
      });
      void client.invalidateQueries({
        queryKey: ['practice', 'public-submissions'],
      });
    },
  });
  function submit() {
    if (mutation.isPending) return;
    mutation.mutate(undefined, {
      onSuccess: (submission) => {
        navigate(
          '/problems/submissions?problem_id=' +
            encodeURIComponent(submission.problem_id),
        );
        window.scrollTo(0, 0);
      },
    });
  }
  if (sourceLoading) {
    return (
      <ProblemsLoading>이전에 제출한 코드를 불러오고 있습니다.</ProblemsLoading>
    );
  }
  if (
    problem.judging_enabled === false ||
    !allowed.length ||
    (sourceSubmissionId && sourceLanguage && !isActiveLanguage(sourceLanguage))
  ) {
    return (
      <>
        <p className="practice-state">
          현재 이 코드의 언어로 제출할 수 없습니다. 기존 코드와 결과는 보존되며
          코드를 열람할 수 있습니다.
        </p>
        {sourceError && (
          <ProblemsError
            error={sourceError}
            message="이전 제출을 불러오지 못했습니다."
          />
        )}
        {draft.code && (
          <CodeEditor
            value={draft.code}
            language={sourceLanguage ?? language}
            onChange={() => {}}
            disabled
          />
        )}
      </>
    );
  }
  return (
    <>
      {historicalSource && sourceSubmissionId && (
        <p className="practice-state">
          이전 실행 환경의 제출 코드입니다. 아래에서 제출하면 현재 실행 환경의
          새 제출로 처리되며 이전 결과는 변경되지 않습니다.
        </p>
      )}
      {!allowed.includes(language) && (
        <p className="practice-state">
          이 제출의 언어는 현재 이 문제에서 허용되지 않습니다. 코드는
          보존됩니다. 현재 허용된 언어를 직접 선택하면 새 제출을 작성할 수
          있습니다.
        </p>
      )}
      {sourceError && (
        <ProblemsError
          error={sourceError}
          message="이전 제출을 불러오지 못했습니다. 기존 작성 코드는 유지됩니다."
        />
      )}
      <ProblemSubmitPanel
        allowedLanguages={allowed}
        problemCode={problem.id}
        problemTitle={problem.title}
        layout={standalone ? 'standalone' : 'side'}
        language={language}
        sourceCode={draft.code}
        isSubmitting={mutation.isPending}
        messageStatus={
          mutation.isError ? 'error' : mutation.isSuccess ? 'ready' : 'idle'
        }
        message={
          mutation.isError
            ? formatUserApiError(mutation.error, '코드를 제출하지 못했습니다')
            : mutation.isSuccess
              ? '코드를 제출했습니다.'
              : ''
        }
        onLanguageChange={(value) => updateDraft({ language: value })}
        onSourceCodeChange={(value) => updateDraft({ code: value })}
        onSubmit={submit}
      />
    </>
  );
}
