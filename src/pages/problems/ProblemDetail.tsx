import { usePersonalEditor } from '@/domains/practice/accountProfile';
import { grade } from '@/domains/practice/difficulty';
import { ExternalLink } from 'lucide-react';
import EditorEditButton from '@/components/problem/EditorEditButton';
import { BadgeName } from '@/components/common/AccountHandle';
import { problemsHandlePattern } from '@/domains/identityAccess/loginIdentifier';
import useConfirmation from '@/shared/ui/useConfirmation';
import { PracticeSettingsProvider } from '@/domains/practice/PracticeSettings';
import { usePracticeSettings } from '@/domains/practice/usePracticeSettings';
import { useAccountDocument } from '@/domains/practice/accountDocument';
import {
  previousDraft,
  type PracticeDraft,
} from '@/domains/practice/previousWorkspace';
import {
  ProblemTier,
  ProblemTierLabel,
} from '@/components/problem/ProblemTier';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import WorkspaceViewGuide from './WorkspaceViewGuide';
import DifficultyFeedback from './DifficultyFeedback';
import { ProblemBackLink } from './ProblemNavigation';
import { Mark } from './CatalogViews';
import { useBookmarks } from './useBookmarks';
import { problemsLanguageService } from '@/shared/lib/languageService';
import {
  ACTIVE_LANGUAGE_IDS,
  isActiveLanguage,
} from '../../shared/judgeCatalog.ts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { problemsLoginUrl } from '@/auth/session';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemAlgorithms from '@/components/problem/ProblemAlgorithms';
import ProblemStatement from '@/components/problem/ProblemStatement';
import ProblemSubmitPanel from '@/components/problem/ProblemSubmitPanel';
import StatementLanguageSelect from '@/components/problem/StatementLanguageSelect';
import ProblemSolveState from '@/components/problem/ProblemSolveState';
import ProblemManagementLink from '@/components/problem/ProblemManagementLink';
import {
  problemWorkspaceTabs,
  problemWorkspaceState,
  problemWorkspaceSearch,
  type ProblemWorkspaceTab,
  type ProblemWorkspaceView,
} from '@/domains/practice/problemWorkspace';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getPracticeProblem,
  requestProblems,
  problemPath,
  getPracticeSubmission,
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
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';
import { ApiClientError, formatUserApiError } from '@/shared/api/errors';
import CodeEditor from '@/shared/ui/CodeEditor';
import Select from '@/shared/ui/Select';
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
import {
  readSubmissionLanguage,
  rememberSubmissionLanguage,
  resolveDraftLanguage,
  ResizableProblemWorkspace,
  StatementFontScope,
  StatementFontSizeProvider,
  WorkspaceFontSizeControl,
  WorkspaceViewControls,
} from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/styles.css';
import './ProblemDetail.css';

const supportedLanguages: JudgeLanguage[] = [...ACTIVE_LANGUAGE_IDS];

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
    queryKey: [
      'practice',
      'problem',
      problemId,
      tokenQueryIdentity(access.token),
    ],
    queryFn: ({ signal }) =>
      getPracticeProblem(problemId, signal, access.token),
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
    <PracticeSettingsProvider
      key={
        tokenQueryIdentity(access.token) +
        ':' +
        problemId +
        ':' +
        Boolean(access.profile?.handle)
      }
      token={access.profile?.handle ? access.token : undefined}
    >
      <StatementFontSizeProvider>
        <ProblemWorkspace problem={query.data} access={access} />
      </StatementFontSizeProvider>
    </PracticeSettingsProvider>
  );
}

function ProblemWorkspace({
  problem,
  access,
}: {
  problem: PracticeProblem;
  access: ProblemsAccess;
}) {
  const [search, setSearch] = useSearchParams();
  const { state, pathname, search: query, hash } = useLocation();
  const problemTab = useRef<HTMLAnchorElement>(null);
  const [resumedId, setResumedId] = useState<string>();
  const resumeFromMine = Boolean(
    state?.resumeSubmissionId &&
    state.resumeSubmissionId === search.get('submission_id'),
  );
  const returnPath = state?.catalogLocation;
  const catalogPath =
    typeof returnPath === 'string' &&
    /^\/problems(?:\/bookmarks|\/workbooks\/[0-9a-f]{32})?\/?(?:\?|$)/.test(
      returnPath,
    )
      ? returnPath
      : '/problems';
  const canJudge =
    problem.judging_enabled !== false && problem.languages?.length !== 0;
  const viewingSource = Boolean(search.get('submission_id') && access.token);
  const authenticated = Boolean(access.token);
  const privateReady = Boolean(
    authenticated && !access.pending && !access.error && access.profile?.handle,
  );
  const bookmarks = useBookmarks(privateReady ? access.token : undefined);
  const { tab: view, layout: selectedLayout } = problemWorkspaceState(
    search,
    authenticated,
  );
  const layout: ProblemWorkspaceView =
    canJudge || viewingSource ? selectedLayout : 'statement';
  const workspaceMode =
    layout === 'full' ? 'combined' : layout === 'code' ? 'submit' : 'problem';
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

  function tabLocation(key: ProblemWorkspaceTab) {
    return { search: problemWorkspaceSearch(search, key).toString() };
  }
  function selectLayout(value: ProblemWorkspaceView) {
    if (!privateReady && value !== 'statement') return;
    const next = problemWorkspaceSearch(search, 'statement');
    if (value === 'full') next.delete('layout');
    else next.set('layout', value);
    if (search.get('submission_id'))
      next.set('submission_id', search.get('submission_id')!);
    setSearch(next, { replace: true, state });
  }

  return (
    <div className="practice-detail">
      <header className="practice-detail-heading">
        <div className="practice-detail-heading-actions">
          <ProblemBackLink fallback={catalogPath} />
          <div className="practice-detail-secondary-actions">
            <ProblemManagementLink access={access} problemId={problem.id} />
            {privateReady && access.token && problem.can_edit_source && (
              <EditorEditButton token={access.token} problemId={problem.id} />
            )}
            {privateReady ? (
              <Link
                className="practice-detail-secondary"
                to={'/problems/workbooks/new' + problemQuery}
              >
                <InterfaceIcon name="list" size={16} /> 문제셋 만들기
              </Link>
            ) : (
              <button
                className="practice-detail-secondary"
                type="button"
                disabled
                title="로그인한 뒤 문제셋을 만들 수 있습니다."
              >
                <InterfaceIcon name="list" size={16} /> 문제셋 만들기
              </button>
            )}
          </div>
        </div>
        <div className="practice-detail-status-line">
          <span className="practice-detail-number">
            문제 {formatProblemNumber(problem.id)}
          </span>
          {privateReady && <Mark problem={problem} bookmarks={bookmarks} />}
          {bookmarks.error && (
            <span role="alert">북마크를 처리하지 못했습니다.</span>
          )}
          {authenticated && <ProblemSolveState problem={problem} />}
        </div>
        <h1 className="practice-detail-title" lang={language}>
          <ProblemTier problem={problem} />
          <span>{document.title || problem.title}</span>
        </h1>
        <ProblemMetadata problem={problem} />
      </header>
      {privateReady && access.token && problem.solved_contribution && (
        <div className="tier-feedback-closed">
          {problem.solved_contribution.problem_id ? (
            <a
              className="solved-contribute"
              href={`https://solved.ac/problem/${problem.solved_contribution.problem_id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {problem.solved_contribution.level ? (
                <ProblemTier
                  problem={{
                    difficulty: grade(problem.solved_contribution.level),
                  }}
                />
              ) : null}
              solved.ac에서 난이도 평가
              <ExternalLink size={14} aria-hidden />
            </a>
          ) : (
            <span className="practice-muted">
              solved.ac에 문제를 등록하고 있습니다.
            </span>
          )}
        </div>
      )}
      {privateReady && access.token && problem.difficulty_vote && (
        <DifficultyFeedback
          key={problem.difficulty_vote.version}
          token={access.token}
          problem={problem}
          vote={problem.difficulty_vote}
          prompt={Boolean(
            view === 'mine' &&
            state?.difficultySubmissionId &&
            state.difficultySubmissionId ===
              problem.difficulty_vote.first_submission_id,
          )}
        />
      )}
      <div className="practice-detail-toolbar">
        <nav className="practice-detail-tabs" aria-label="문제 메뉴">
          {problemWorkspaceTabs.map(
            ({ key, label, authenticated: needsLogin }) =>
              needsLogin && !privateReady ? (
                <button
                  key={key}
                  type="button"
                  disabled
                  title="로그인한 뒤 이용할 수 있습니다."
                  aria-label={`${label} · 로그인 필요`}
                >
                  {label}
                </button>
              ) : (
                <Link
                  key={key}
                  ref={key === 'statement' ? problemTab : undefined}
                  to={tabLocation(key)}
                  replace
                  state={state}
                  aria-current={view === key ? 'page' : undefined}
                >
                  {label}
                </Link>
              ),
          )}
        </nav>
        {view === 'statement' && (
          <div className="zoj-workspace-font-toolbar">
            <StatementLanguageSelect
              languages={languages}
              selected={language}
              onChange={selectLanguage}
            />
            <WorkspaceFontSizeControl
              target="statement"
              showReset={false}
              SelectComponent={Select}
            />
            <WorkspaceViewGuide
              accountKey={tokenQueryIdentity(access.token)}
              guest={!authenticated}
              resumed={resumeFromMine && resumedId === state.resumeSubmissionId}
              available={
                canJudge &&
                !access.pending &&
                !access.error &&
                (!authenticated || privateReady)
              }
              checkToken={
                privateReady &&
                !problem.has_solved &&
                (problem.my_status == null ||
                  problem.my_status === 'unsubmitted') &&
                !search.has('submission_id') &&
                !search.has('layout') &&
                search.get('view') !== 'submit'
                  ? access.token
                  : undefined
              }
            >
              <WorkspaceViewControls
                value={workspaceMode}
                onChange={(value) =>
                  selectLayout(
                    value === 'combined'
                      ? 'full'
                      : value === 'submit'
                        ? 'code'
                        : 'statement',
                  )
                }
                canUseEditor={privateReady && (canJudge || viewingSource)}
                disabledReason={
                  !privateReady
                    ? '로그인한 뒤 코드 화면을 이용할 수 있습니다.'
                    : '현재 이 문제는 코드 제출을 지원하지 않습니다.'
                }
              />
            </WorkspaceViewGuide>
          </div>
        )}
      </div>
      {view === 'mine' ? (
        <ProblemSubmissionHistory
          problemId={problem.id}
          access={access}
          problemTab={canJudge ? problemTab : undefined}
        />
      ) : view === 'status' ? (
        <ProblemSubmissionHistory
          problemId={problem.id}
          access={access}
          scope="all"
        />
      ) : view === 'questions' ? (
        <ProblemQuestions problemId={problem.id} access={access} />
      ) : view === 'statistics' ? (
        <div className="practice-detail-workspace">
          <ProblemStatistics problem={problem} />
        </div>
      ) : (
        <ResizableProblemWorkspace
          className="practice-detail-workspace"
          mode={workspaceMode}
          statement={
            <>
              {canJudge && !authenticated && !access.pending && (
                <aside
                  className="practice-signin"
                  aria-label="문제 풀이 로그인"
                >
                  <span className="practice-signin-icon">
                    <InterfaceIcon name="code" size={22} />
                  </span>
                  <p>
                    로그인하면 코드를 제출하고 채점 결과를 확인할 수 있습니다.
                  </p>
                  <a href={problemsLoginUrl(pathname + query + hash)}>
                    로그인하기 <InterfaceIcon name="arrowRight" size={15} />
                  </a>
                </aside>
              )}
              <StatementFontScope>
                <ProblemStatement
                  problem={problem}
                  document={document}
                  language={language}
                >
                  <ProblemAlgorithms
                    key={problem.id}
                    tags={problem.algorithms}
                    partnerTags={problem.solved_contribution?.tags}
                  />
                  <StatementStatistics problem={problem} />
                </ProblemStatement>
              </StatementFontScope>
            </>
          }
          editor={
            authenticated ? (
              <div className="practice-detail-submit">
                <ProblemsGate access={access} action="코드 제출">
                  {(token) => (
                    <PracticeSubmit
                      key={
                        tokenQueryIdentity(token) +
                        ':' +
                        (search.get('submission_id') ?? '')
                      }
                      onResume={resumeFromMine ? setResumedId : undefined}
                      sourceSubmissionId={
                        search.get('submission_id') || undefined
                      }
                      problem={problem}
                      statementLanguage={language}
                      token={token}
                      standalone={layout === 'code'}
                    />
                  )}
                </ProblemsGate>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}

function StatementStatistics({ problem }: { problem: PracticeProblem }) {
  const stats = [
    [problem.submission_count, '제출 수', '건'],
    [problem.accepted_count, '정답 수', '건'],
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
  const supportInfo = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = supportInfo.current;
    if (!details) return;
    details.open = false;
    const panel = details.querySelector<HTMLElement>(
      '.practice-detail-settings-content',
    );
    let placementFrame: number | undefined;
    const place = () => {
      if (!details.open || !panel) return;
      const anchor = details.getBoundingClientRect();
      const width = panel.getBoundingClientRect().width;
      const viewport = document.documentElement.clientWidth;
      const left = Math.max(16, Math.min(anchor.left, viewport - width - 16));
      panel.style.setProperty(
        '--support-info-offset',
        `${left - anchor.left}px`,
      );
    };
    const reposition = () => {
      place();
      if (placementFrame !== undefined) cancelAnimationFrame(placementFrame);
      placementFrame = requestAnimationFrame(() => {
        placementFrame = undefined;
        place();
      });
    };
    const outside = (event: PointerEvent) => {
      if (
        details.open &&
        event.target instanceof Node &&
        !details.contains(event.target)
      )
        details.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !details.open) return;
      event.preventDefault();
      details.open = false;
      details.querySelector('summary')?.focus();
    };
    // WebKit can dispatch resize before the new media-query layout settles.
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(reposition);
    if (panel) observer?.observe(panel);
    if (details.parentElement) observer?.observe(details.parentElement);
    details.addEventListener('toggle', reposition);
    window.addEventListener('resize', reposition);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      observer?.disconnect();
      if (placementFrame !== undefined) cancelAnimationFrame(placementFrame);
      details.removeEventListener('toggle', reposition);
      window.removeEventListener('resize', reposition);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [problem.id]);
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
    <div className="practice-detail-info">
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
      <details ref={supportInfo} className="practice-detail-settings">
        <summary>지원 정보</summary>
        <div className="practice-detail-settings-content">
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
                <dd>
                  <BadgeName
                    source={problem.user_tier_source}
                    tier={
                      problemsHandlePattern.test(problem.author_name)
                        ? problem.user_tier
                        : null
                    }
                  >
                    @{problem.author_name}
                  </BadgeName>
                </dd>
              </div>
            )}
            {origin && (
              <div>
                <dt>공개 경로</dt>
                <dd>{origin}</dd>
              </div>
            )}
            {(problem.difficulty || problem.difficulty_provisional) && (
              <div>
                <dt>난이도</dt>
                <dd>
                  <ProblemTierLabel problem={problem} />
                </dd>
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
        </div>
      </details>
    </div>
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
  const scored = problem.score_mode === 'ioi';
  const distribution = scored
    ? (problem.score_counts ?? []).map(({ score, count }) => ({
        label: score == null ? '점수 미기록' : formatCount(score) + '점',
        tone:
          score != null && score === problem.max_score ? 'success' : undefined,
        count,
      }))
    : Object.entries(problem.verdict_counts ?? {})
        .filter(([, count]) => count > 0)
        .sort(
          ([firstStatus, firstCount], [secondStatus, secondCount]) =>
            Number(secondStatus === 'accepted') -
              Number(firstStatus === 'accepted') || secondCount - firstCount,
        )
        .map(([status, count]) => ({
          label: submissionStatusLabel(status),
          tone: submissionStatusTone(status),
          count,
        }));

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
        <h3 id="practice-verdicts-title">
          {scored ? '제출 점수 분포' : '제출 결과 분포'}
        </h3>
        {distribution.length ? (
          <div className="practice-table-scroll">
            <table className="practice-table">
              <thead>
                <tr>
                  <th scope="col">{scored ? '총점' : '결과'}</th>
                  <th scope="col">제출 수</th>
                  <th scope="col">비율</th>
                </tr>
              </thead>
              <tbody>
                {distribution.map(({ label, tone, count }) => {
                  const rate = problem.submission_count
                    ? (count / problem.submission_count) * 100
                    : undefined;
                  return (
                    <tr key={label}>
                      <th scope="row">
                        <span className="practice-verdict" data-tone={tone}>
                          {label}
                        </span>
                      </th>
                      <td>{formatCount(count)}</td>
                      <td>
                        <span className="practice-distribution-share">
                          {scored && rate != null && (
                            <span aria-hidden="true">
                              <span style={{ width: rate + '%' }} />
                            </span>
                          )}
                          {formatRate(rate)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="practice-detail-stat-note">
            {problem.submission_count === 0
              ? '아직 집계된 제출이 없습니다.'
              : scored
                ? '제출 점수 분포를 확인할 수 없습니다.'
                : '제출 결과 분포를 확인할 수 없습니다.'}
          </p>
        )}
      </section>
      <ProblemRecords problem={problem} />
    </section>
  );
}

function PracticeSubmit({
  statementLanguage,
  problem,
  token,
  standalone,
  sourceSubmissionId,
  onResume,
}: {
  problem: PracticeProblem;
  token: string;
  standalone: boolean;
  statementLanguage: string;
  sourceSubmissionId?: string;
  onResume?: (id: string) => void;
}) {
  const navigate = useNavigate();
  const { state: navigationState } = useLocation();
  const allowed = useMemo(() => {
    const available = supportedLanguages;
    return available.filter(
      (language) => !problem.languages || problem.languages.includes(language),
    );
  }, [problem.languages]);
  const client = useQueryClient();
  const identity = tokenQueryIdentity(token);
  const editor = usePersonalEditor(identity);
  const { confirm, dialog } = useConfirmation();
  const {
    settings,
    update: updateSettings,
    pending: settingsPending,
  } = usePracticeSettings();
  const codePublic = settings.code_public;
  const acceptedOnly = settings.accepted_only;
  const file = useAccountDocument<PracticeDraft>({
    token,
    path: problemPath(problem.id) + '/draft',
    initial: { revision: 0, language: null, code: '' },
    delay: 750,
    previous: (owner, value) => previousDraft(problem.id, owner, value),
  });
  // Opening a historical submission alone must never overwrite unfinished work.
  const [openedSource, setOpenedSource] = useState<{
    code: string;
    language: JudgeLanguage;
  } | null>(null);
  const draft = openedSource ?? file.value;
  const [lastLanguage, setLastLanguage] = useState(() =>
    readSubmissionLanguage(identity),
  );
  const language =
    openedSource?.language ??
    resolveDraftLanguage(
      draft.code,
      draft.language,
      lastLanguage,
      allowed,
      allowed[0] ?? 'cpp17',
    );
  function updateDraft(patch: Partial<PracticeDraft>) {
    file.update({
      ...openedSource,
      language,
      ...patch,
    });
    setOpenedSource(null);
  }
  useFrontendUpdateBlocker(Boolean(draft.code));
  const [sourceLoading, setSourceLoading] = useState(
    Boolean(sourceSubmissionId),
  );
  const [sourceError, setSourceError] = useState<unknown>();
  const [historicalSource, setHistoricalSource] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState<string>();
  const loadedSource = useRef<string | null>(null);
  useFrontendUpdateBlocker(sourceLoading, 'operation');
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
        setOpenedSource({
          language: isActiveLanguage(submission.language)
            ? submission.language
            : (allowed[0] ?? 'cpp17'),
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
  }, [sourceSubmissionId, token, problem.id, allowed]);
  useEffect(() => {
    if (
      onResume &&
      sourceSubmissionId &&
      openedSource &&
      !sourceLoading &&
      file.status === 'ready' &&
      sourceLanguage &&
      allowed.includes(openedSource.language) &&
      isActiveLanguage(sourceLanguage)
    ) {
      onResume(sourceSubmissionId);
    }
  }, [
    onResume,
    sourceSubmissionId,
    openedSource,
    sourceLoading,
    file.status,
    sourceLanguage,
    allowed,
  ]);

  const mutation = useMutation({
    mutationFn: () =>
      submitPracticeSolution(
        token,
        problem.id,
        language,
        draft.code,
        codePublic,
        codePublic && acceptedOnly,
      ),
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: ['practice', 'submissions', identity],
      });
      void client.invalidateQueries({
        queryKey: ['practice', 'public-submissions'],
      });
      void client.invalidateQueries({
        queryKey: ['practice', 'problem', problem.id],
      });
      void client.invalidateQueries({ queryKey: ['practice', 'catalog'] });
      void client.invalidateQueries({ queryKey: ['practice', 'workbooks'] });
    },
  });
  function submit() {
    if (mutation.isPending) return;
    mutation.mutate(undefined, {
      onSuccess: (submission) => {
        navigate(problemPath(submission.problem_id) + '?view=mine', {
          replace: true,
          state: { ...navigationState, difficultySubmissionId: submission.id },
        });
        window.scrollTo(0, 0);
      },
    });
  }
  if (file.status === 'loading')
    return <ProblemsLoading>풀이를 불러오고 있습니다.</ProblemsLoading>;
  if (file.status === 'loadError')
    return (
      <div className="practice-sync-warning" role="alert">
        저장한 코드를 불러오지 못했습니다.
        <button type="button" onClick={file.load}>
          다시 시도
        </button>
      </div>
    );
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
      {dialog}
      {file.status === 'conflict' ? (
        <div className="practice-sync-warning" role="alert">
          다른 화면에서 코드가 변경돼 자동 저장을 멈췄습니다.
          <button
            type="button"
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([draft.code], { type: 'text/plain' }),
              );
              const a = document.createElement('a');
              a.href = url;
              a.download = 'zoj-' + problem.id + '.txt';
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            현재 코드 내려받기
          </button>
          <button
            type="button"
            onClick={async () => {
              if (
                await confirm(
                  '이 화면의 코드를 서버에 저장된 코드로 교체할까요?',
                  { title: '서버 코드 불러오기', confirmLabel: '불러오기' },
                )
              )
                void file.load();
            }}
          >
            서버 코드 불러오기
          </button>
        </div>
      ) : file.status === 'error' ? (
        <div className="practice-sync-warning" role="alert">
          코드를 저장하지 못했습니다.
          <button type="button" onClick={file.retry}>
            다시 시도
          </button>
        </div>
      ) : file.previous && file.status === 'ready' && !openedSource ? (
        <div className="practice-sync-warning" role="status">
          이 기기에 다른 초안이 있습니다.
          <button
            type="button"
            onClick={async () => {
              if (
                await confirm('서버 코드를 이 기기의 초안으로 교체할까요?', {
                  title: '기기 초안으로 교체',
                  confirmLabel: '교체',
                })
              )
                file.restorePrevious();
            }}
          >
            기기 초안으로 교체
          </button>
        </div>
      ) : null}
      <ProblemSubmitPanel
        sampleRunner={{
          start: (signal) =>
            requestProblems(problemPath(problem.id) + '/sample-runs', {
              token,
              signal,
              method: 'POST',
              body: {
                language,
                source_code: draft.code,
                statement_language: statementLanguage,
              },
            }),
          read: (run, signal) =>
            requestProblems(
              problemPath(problem.id) +
                '/sample-runs/' +
                encodeURIComponent(run),
              { token, signal },
            ),
          error: (error) =>
            formatUserApiError(error, '예제 테스트를 진행하지 못했습니다'),
        }}
        personalEditor={editor.data}
        templatePreference={{
          kind: settings.templates[language] ?? 'basic',
          onChange: (kind) =>
            updateSettings({
              templates: { ...settings.templates, [language]: kind },
            }),
        }}
        languageService={problemsLanguageService({
          problemId: problem.id,
          profileId: language,
          token,
          enabled: allowed.includes(language),
        })}
        allowedLanguages={allowed}
        submissionContextKey={`${problem.id}:${codePublic}:${codePublic && acceptedOnly}`}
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
        onLanguageChange={(value) => {
          if (!allowed.includes(value)) return;
          setLastLanguage(value);
          rememberSubmissionLanguage(identity, value);
          updateDraft({ language: value });
        }}
        onSourceCodeChange={(value) => updateDraft({ code: value })}
        onSubmit={submit}
        beforeSubmit={
          <div className="practice-code-public-settings">
            <label className="practice-code-public-choice">
              <input
                type="checkbox"
                checked={codePublic}
                disabled={settingsPending || mutation.isPending}
                onChange={(event) => {
                  const value = event.currentTarget.checked;
                  updateSettings({ code_public: value });
                }}
              />
              <span>
                <strong>코드 공개</strong>
                <small>
                  이 문제를 맞힌 사용자에게만 공개합니다. 선택은 다음 제출에도
                  유지됩니다.
                </small>
              </span>
            </label>
            <label className="practice-code-public-choice practice-code-public-choice--conditional">
              <input
                type="checkbox"
                checked={acceptedOnly}
                disabled={settingsPending || !codePublic || mutation.isPending}
                onChange={(event) => {
                  const value = event.currentTarget.checked;
                  updateSettings({ accepted_only: value });
                }}
              />
              <span>
                <strong>정답일 때만 공개</strong>
                <small>이 제출이 정답을 받았을 때만 공개합니다.</small>
              </span>
            </label>
          </div>
        }
      />
    </>
  );
}
