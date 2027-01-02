import PageBoundary from './PageBoundary';
import { useCommunityBadge } from '@/domains/practice/communitySeen';
import { getGroupCounts, type GroupCounts } from '@/domains/practice/groups';
import {
  getWorkbookCount,
  workbookQueryKey,
} from '@/domains/practice/workbooks';
import AccountHandle from '@/components/common/AccountHandle';
import { ProfileViewer } from '@/domains/practice/accountProfile';
import { importPreviousWorkspace } from '@/domains/practice/previousWorkspace';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createElement,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import ServiceHelp from '@/ServiceHelp';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  accountIdentityLabel,
  useProblemsSession,
  zojSsoAccountUrl,
} from '@/auth/session';
import {
  getProblemsAccount,
  registerProblemsHandle,
} from '@/domains/practice/api';
import { isApiClientError } from '@/shared/api/errors';
import { safeProblemsReturnPath } from '@/shared/lib/loginRedirect';
import { problemsPages, problemsPageTitle } from '@/shared/lib/pageTitle';
import PageNotice from '@/shared/ui/PageNotice';
import { ProblemNavigation } from './ProblemNavigation';
import ProblemCatalog from './ProblemCatalog';
import TierPromotion from './TierPromotion';
import { ProblemsError, ProblemsLoading, type ProblemsAccess } from './parts';
import './ProblemsPage.css';

const WorkbookDetail = lazy(() =>
  import('../workbooks/Workbooks').then((m) => ({ default: m.WorkbookDetail })),
);
const WorkbookEditor = lazy(() =>
  import('../workbooks/Workbooks').then((m) => ({ default: m.WorkbookEditor })),
);
const WorkbookIndex = lazy(() =>
  import('../workbooks/Workbooks').then((m) => ({ default: m.WorkbookIndex })),
);
const Rankings = lazy(() => import('./Rankings'));
const EditorSettings = lazy(() => import('./EditorSettings'));
const CommunityCompose = lazy(() =>
  import('./Community').then((m) => ({ default: m.CommunityCompose })),
);
const CommunityIndex = lazy(() =>
  import('./Community').then((m) => ({ default: m.CommunityIndex })),
);
const CommunityThread = lazy(() =>
  import('./Community').then((m) => ({ default: m.CommunityThread })),
);
const GroupCreate = lazy(() =>
  import('./Groups').then((m) => ({ default: m.GroupCreate })),
);
const GroupDetail = lazy(() =>
  import('./Groups').then((m) => ({ default: m.GroupDetail })),
);
const GroupsIndex = lazy(() =>
  import('./Groups').then((m) => ({ default: m.GroupsIndex })),
);
const MyPracticeSubmissions = lazy(() =>
  import('./ProblemLibrary').then((m) => ({
    default: m.MyPracticeSubmissions,
  })),
);
const ProblemDetail = lazy(() => import('./ProblemDetail'));
const ProblemProposal = lazy(() => import('./ProblemProposal'));
const PublicSubmissions = lazy(() => import('./PublicSubmissions'));
const SourceDirectory = lazy(() => import('./SourceDirectory'));
const AlgorithmTopics = lazy(() => import('./AlgorithmTopics'));
const TierGuide = lazy(() => import('./TierGuide'));
const WorkbookSteps = lazy(() => import('../workbooks/WorkbookSteps'));
const ProblemsJudgeGuide = lazy(() => import('./ProblemsJudgeGuide'));

export default function ProblemsPage() {
  const navigate = useNavigate();
  const session = useProblemsSession();
  const token = session.accessToken;
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const identity = session.accountId ?? tokenQueryIdentity(token);
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    document.title = problemsPageTitle(pathname);
  }, [pathname]);
  const current = pathname + search + hash;
  const loginTo = session.loginUrl(current);
  const query = useQuery({
    queryKey: ['practice', 'account', identity],
    queryFn: () => getProblemsAccount(token!),
    refetchOnWindowFocus: 'always',
    enabled: Boolean(token),
    placeholderData: undefined,
  });
  const access: ProblemsAccess = {
    token,
    profile: token ? query.data : undefined,
    pending: session.pending || (Boolean(token) && query.isPending),
    error: query.error || (!token ? session.error : undefined),
    retry: () => void (token ? query.refetch() : session.refresh()),
  };
  const registeredToken = access.profile?.handle ? token : undefined;
  const viewer = access.pending
    ? undefined
    : session.accountId && access.profile?.handle
      ? { id: session.accountId, handle: access.profile.handle }
      : null;
  const communityNew = useCommunityBadge(token, !session.pending);
  const countsQuery = useQuery({
    queryKey: ['practice', 'groups', 'counts', identity],
    queryFn: ({ signal }) => getGroupCounts(registeredToken!, signal),
    enabled: Boolean(registeredToken),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const counts = registeredToken ? countsQuery.data : undefined;
  const workbookCount = useQuery({
    queryKey: [
      ...workbookQueryKey,
      'count',
      registeredToken ? identity : 'anonymous',
    ],
    queryFn: ({ signal }) => getWorkbookCount(signal, registeredToken),
    enabled: !access.pending,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  }).data?.total;
  useEffect(() => {
    if (!registeredToken) return;
    const controller = new AbortController();
    void importPreviousWorkspace(registeredToken, controller.signal);
    return () => controller.abort();
  }, [registeredToken]);
  const catalog =
    /^\/problems(?:\/|$)/.test(pathname) &&
    !/^\/problems\/(tiers|workbooks|community|editor|account|groups|rankings|status|submissions|publish|review)(?:\/|$)/.test(
      pathname,
    );
  const accountPath = /^\/problems\/account\/?$/.test(pathname);
  const legacyAccount =
    '/problems/account?next=' +
    encodeURIComponent(accountPath ? problemsPages.catalog.path : current);
  const accountUrl = zojSsoAccountUrl(
    accountPath ? problemsPages.catalog.path : current,
  );

  function closeMobileMenu() {
    if (mobileMenu.current) mobileMenu.current.open = false;
  }

  const page = (
    <div className="practice-page">
      <a className="practice-skip" href="#practice-content">
        본문으로 이동
      </a>
      <header
        className="zoj-header"
        onClick={(event) => {
          // The shared navigation renders ordinary anchors, including on mobile.
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.shiftKey ||
            !(event.target instanceof Element)
          )
            return;
          const link = event.target.closest<HTMLAnchorElement>(
            'zoj-site-nav a[href]',
          );
          if (
            !link ||
            link.origin !== window.location.origin ||
            link.hasAttribute('download') ||
            (link.target && link.target !== '_self') ||
            !/^\/(?:problems(?:\/.*)?|judge-status|help|support\/contact)?$/.test(
              link.pathname,
            )
          )
            return;
          event.preventDefault();
          navigate(link.pathname + link.search + link.hash);
          window.scrollTo(0, 0);
        }}
      >
        <div className="zoj-header__inner">
          <details
            key={pathname}
            ref={mobileMenu}
            className="zoj-header__mobile-menu"
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !event.currentTarget.open) return;
              closeMobileMenu();
              event.currentTarget.querySelector('summary')?.focus();
            }}
          >
            <summary className="zoj-header__toggle" aria-label="메뉴">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </summary>
            <nav
              className="zoj-header__mobile-nav"
              aria-label="ZOJ 문제집 메뉴"
            >
              <ProblemsNavigation
                counts={counts}
                workbookCount={workbookCount}
                communityNew={communityNew}
                catalog={catalog}
                onNavigate={closeMobileMenu}
              />
            </nav>
          </details>
          <div className="zoj-header__brand">
            <a
              className="zoj-header__home"
              href="https://zoj.kr/"
              aria-label="ZOJ 홈"
              onClick={closeMobileMenu}
            >
              <img
                className="zoj-header__mark"
                src="/assets/zoj-shared/v5/zoj-mark.png"
                width="32"
                height="32"
                alt=""
              />
              <span className="zoj-header__wordmark">
                <span className="zoj-header__name">ZOJ</span>
                <span className="zoj-header__product">Problems</span>
              </span>
            </a>
            <span className="zoj-header__description">알고리즘 문제 풀이</span>
          </div>
          <nav className="zoj-header__nav" aria-label="ZOJ 문제집 메뉴">
            <div className="zoj-header__list">
              <ProblemsNavigation
                counts={counts}
                workbookCount={workbookCount}
                catalog={catalog}
                communityNew={communityNew}
              />
            </div>
          </nav>
          {createElement('zoj-site-nav', {
            product: 'problems',
            key: pathname,
            'data-community-new': communityNew ? 'true' : undefined,
            'data-workbook-count': workbookCount,
            'data-group-count': counts?.mine,
            'data-invitation-count': counts?.invitations,
          })}
          <div className="zoj-header__actions" onClick={closeMobileMenu}>
            {createElement('zoj-service-links', { product: 'problems' })}
            {token &&
              accountUrl &&
              session.account?.email &&
              createElement('zoj-admin-shortcut', {
                hidden: true,
                'account-email': session.account.email,
                'session-url': new URL('/api/header-session', accountUrl).href,
              })}
            {token &&
              accountUrl &&
              session.account?.email &&
              createElement('zoj-inbox', {
                'account-email': session.account.email,
              })}
            {createElement('zoj-header-account', {
              state: token
                ? 'signed-in'
                : session.pending
                  ? 'checking'
                  : 'signed-out',
              href: token
                ? (accountUrl ?? legacyAccount)
                : session.pending
                  ? undefined
                  : loginTo,
              handle: access.profile?.handle || undefined,
              'service-master': access.profile?.service_admin ? '' : undefined,
              email: session.account?.email,
              'profile-url':
                token && accountUrl
                  ? new URL('/api/header-session', accountUrl).href
                  : undefined,
              'onzoj-account-logout': (
                event: CustomEvent<{
                  waitUntil: (request: Promise<void>) => void;
                }>,
              ) => {
                event.preventDefault();
                event.detail.waitUntil(session.logout());
              },
            })}
          </div>
        </div>
        {createElement('zoj-contest-reminder', {
          'viewer-state': session.pending
            ? 'checking'
            : token
              ? 'signed-in'
              : 'signed-out',
        })}
      </header>
      {registeredToken && (
        <TierPromotion
          key={identity}
          token={registeredToken}
          pending={
            access.profile?.tier_promotion_pending
              ? access.profile.user_tier
              : null
          }
        />
      )}
      <main
        id="practice-content"
        className={
          pathname.replace(/\/$/, '') === problemsPages.help.path
            ? 'practice-shell practice-shell--help'
            : 'practice-shell'
        }
      >
        {!accountPath && token && access.profile && !access.profile.handle && (
          <aside className="practice-onboarding">
            <span>
              제출, 문제셋 만들기 또는 글쓰기를 하려면 {accountIdentityLabel}가
              필요합니다.
            </span>
            <Link to={'/problems/account?next=' + encodeURIComponent(current)}>
              아이디 등록 <InterfaceIcon name="arrowRight" size={14} />
            </Link>
          </aside>
        )}
        <ProblemNavigation>
          <PageBoundary key={pathname}>
            <Suspense
              fallback={
                <ProblemsLoading>화면을 불러오고 있습니다.</ProblemsLoading>
              }
            >
              <Routes>
                <Route
                  path={problemsPages.help.path}
                  element={
                    <ServiceHelp
                      title="문제집 도움말"
                      contact={
                        <Link to="/support/contact?service=problems">
                          문제집 문의
                        </Link>
                      }
                      questions={[
                        {
                          title: '문제는 어떻게 푸나요?',
                          items: [
                            '문제 목록에서 문제를 선택하고 입출력 형식과 제한을 확인하세요. 풀이를 작성한 뒤 언어를 선택해 코드를 제출하면 돼요.',
                          ],
                          links: (
                            <>
                              <Link to="/problems">문제 목록</Link>
                              <Link to="/judge-status">
                                지원 언어와 판정 기준
                              </Link>
                            </>
                          ),
                        },
                        {
                          title: '채점이 오래 걸리면 어떻게 하나요?',
                          items: [
                            '제출 현황에서 대기 시간과 처리 상태를 확인하세요. 상태가 계속 바뀌지 않으면 제출 번호를 적어 문의해 주세요.',
                          ],
                          links: <Link to="/problems/status">제출 현황</Link>,
                        },
                        {
                          title: '이전에 제출한 코드는 어디서 보나요?',
                          items: [
                            '로그인 후 내 제출에서 코드를 확인하세요. 제출 번호를 알고 있다면 전체 제출에서 그 번호로 바로 찾을 수 있어요.',
                          ],
                          links: (
                            <Link to="/problems/submissions">내 제출</Link>
                          ),
                        },
                        {
                          title: '같이 풀 문제를 모을 수 있나요?',
                          items: ['문제셋을 만든 뒤 스터디 그룹에 공유하세요.'],
                          links: (
                            <>
                              <Link to="/problems/workbooks">문제셋</Link>
                              <Link to="/problems/groups">그룹</Link>
                            </>
                          ),
                        },
                        {
                          title: '풀이에 대해 질문하고 싶어요.',
                          items: [
                            '커뮤니티에 문제 번호와 막힌 부분을 적어 주세요.',
                          ],
                          links: <Link to="/problems/community">커뮤니티</Link>,
                        },
                      ]}
                    >
                      <Link to="/problems">문제 목록</Link>
                      <Link to="/problems/status">제출 현황</Link>
                      <Link to="/judge-status">지원 언어</Link>
                    </ServiceHelp>
                  }
                />
                <Route
                  path="/"
                  element={
                    <Navigate
                      replace
                      to={{
                        pathname: problemsPages.catalog.path,
                        search,
                        hash,
                      }}
                    />
                  }
                />
                <Route
                  path={problemsPages.judge.path}
                  element={<ProblemsJudgeGuide />}
                />
                <Route
                  path={problemsPages.contact.path}
                  element={createElement('zoj-contact-form', {
                    service: 'problems',
                  })}
                />
                <Route
                  path={problemsPages.catalog.path}
                  element={<ProblemCatalog access={access} />}
                />
                <Route
                  path={problemsPages.sources.path}
                  element={<SourceDirectory access={access} />}
                />
                <Route
                  path={problemsPages.algorithms.path}
                  element={<AlgorithmTopics access={access} />}
                />
                <Route
                  path={problemsPages.tiers.path}
                  element={<TierGuide />}
                />
                <Route
                  path={problemsPages.steps.path}
                  element={<WorkbookSteps access={access} />}
                />
                <Route
                  path="/problems/bookmarks"
                  element={<LegacyBookmarks />}
                />
                <Route
                  path={problemsPages.publish.path}
                  element={<ProblemProposal access={access} />}
                />
                <Route
                  path={problemsPages.rankings.path}
                  element={
                    <Rankings
                      handle={access.profile?.handle}
                      token={registeredToken}
                    />
                  }
                />
                <Route
                  path={problemsPages.status.path}
                  element={<PublicSubmissions key={identity} access={access} />}
                />
                <Route
                  path={problemsPages.groups.path}
                  element={<GroupsIndex counts={counts} access={access} />}
                />
                <Route
                  path={problemsPages.groupCreate.path}
                  element={<GroupCreate access={access} />}
                />
                <Route
                  path={problemsPages.group.path}
                  element={<GroupDetail access={access} />}
                />
                <Route
                  path={problemsPages.account.path}
                  element={
                    <ProblemsAccount access={access} loginTo={loginTo} />
                  }
                />
                <Route
                  path={problemsPages.submissions.path}
                  element={<MyPracticeSubmissions access={access} />}
                />
                <Route
                  path="/problems/submissions/:submissionId"
                  element={
                    <Navigate to={problemsPages.submissions.path} replace />
                  }
                />
                <Route
                  path={problemsPages.community.path}
                  element={<CommunityIndex access={access} />}
                />
                <Route
                  path={problemsPages.editor.path}
                  element={
                    <EditorSettings
                      access={access}
                      owner={identity}
                      key={identity}
                    />
                  }
                />
                <Route
                  path={problemsPages.communityCompose.path}
                  element={<CommunityCompose access={access} />}
                />
                <Route
                  path={problemsPages.communityThread.path}
                  element={<CommunityThread access={access} />}
                />
                <Route
                  path={problemsPages.review.path}
                  element={<ReviewRedirect />}
                />
                <Route
                  path={problemsPages.reviewDetail.path}
                  element={<ReviewRedirect />}
                />
                <Route
                  path={problemsPages.workbooks.path}
                  element={<WorkbookIndex access={access} />}
                />
                <Route
                  path={problemsPages.workbookCreate.path}
                  element={<WorkbookEditor mode="create" access={access} />}
                />
                <Route
                  path={problemsPages.workbook.path}
                  element={<WorkbookDetail access={access} />}
                />
                <Route
                  path={problemsPages.workbookEdit.path}
                  element={<WorkbookEditor mode="edit" access={access} />}
                />
                <Route
                  path={problemsPages.problem.path}
                  element={<ProblemDetail access={access} />}
                />
                <Route
                  path="*"
                  element={
                    <iframe
                      title="404 · ZOJ"
                      src="/_zoj/errors/404"
                      referrerPolicy="no-referrer"
                      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, zIndex: 2147483647 }}
                    />
                  }
                />
              </Routes>
            </Suspense>
          </PageBoundary>
        </ProblemNavigation>
      </main>
      {createElement('zoj-site-footer', { product: 'problems' })}
    </div>
  );
  return <ProfileViewer value={viewer}>{page}</ProfileViewer>;
}

function LegacyBookmarks() {
  const { search } = useLocation();
  const filters = new URLSearchParams(search);
  filters.set('state', 'marked');
  return (
    <Navigate
      replace
      to={{ pathname: problemsPages.catalog.path, search: filters.toString() }}
    />
  );
}

function ProblemsNavigation({
  counts,
  workbookCount,
  communityNew,
  catalog,
  onNavigate,
}: {
  counts?: GroupCounts;
  workbookCount?: number;
  communityNew: boolean;
  catalog: boolean;
  onNavigate?: () => void;
}) {
  const className = 'zoj-header__item';
  const { pathname } = useLocation();
  const submissions = /^\/problems\/(status|submissions)(?:\/|$)/.test(
    pathname,
  );
  return (
    <>
      <Link
        className={className}
        to={problemsPages.catalog.path}
        aria-current={catalog ? 'page' : undefined}
        onClick={onNavigate}
      >
        {problemsPages.catalog.title}
      </Link>
      <NavLink
        className={className}
        to={problemsPages.workbooks.path}
        onClick={onNavigate}
      >
        {problemsPages.workbooks.title}
        {workbookCount != null && (
          <span
            className="group-nav-count"
            aria-label={`공개 및 내 문제셋 ${workbookCount}개`}
          >
            {workbookCount}
          </span>
        )}
      </NavLink>
      <Link
        className={className}
        to={problemsPages.status.path}
        aria-current={submissions ? 'page' : undefined}
        onClick={onNavigate}
      >
        {problemsPages.status.title}
      </Link>
      <NavLink
        className={className}
        to={problemsPages.rankings.path}
        onClick={onNavigate}
      >
        {problemsPages.rankings.title}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.groups.path}
        onClick={onNavigate}
      >
        {problemsPages.groups.title}
        {counts && (
          <span
            className="group-nav-count"
            aria-label={`내 그룹 ${counts.mine}개`}
          >
            {counts.mine}
          </span>
        )}
        {counts && counts.invitations > 0 && (
          <span
            className="group-nav-count is-invited"
            aria-label={`받은 초대 ${counts.invitations}건`}
            title={`받은 초대 ${counts.invitations}건`}
          >
            {counts.invitations}
          </span>
        )}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.community.path}
        onClick={onNavigate}
      >
        {problemsPages.community.title}
        {communityNew && (
          <span className="community-new" aria-label="새 글 있음">
            NEW
          </span>
        )}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.editor.path}
        onClick={onNavigate}
      >
        {problemsPages.editor.title}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.publish.path}
        onClick={onNavigate}
      >
        {problemsPages.publish.title}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.tiers.path}
        onClick={onNavigate}
      >
        {problemsPages.tiers.title}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.judge.path}
        onClick={onNavigate}
      >
        {problemsPages.judge.title}
      </NavLink>
      <NavLink
        className={className}
        to={problemsPages.contact.path}
        onClick={onNavigate}
      >
        {problemsPages.contact.title}
      </NavLink>
    </>
  );
}

function ReviewRedirect() {
  const { pathname, search, hash } = useLocation();
  const target = new URL('https://admin.zoj.kr/');
  target.pathname = pathname;
  target.search = search;
  target.hash = hash;
  const href = target.href;
  useEffect(() => window.location.replace(href), [href]);
  return (
    <a className="practice-button" href={href}>
      문제 공개 심사로 이동
    </a>
  );
}

function ProblemsAccount({
  access,
  loginTo,
}: {
  access: ProblemsAccess;
  loginTo: string;
}) {
  const [search] = useSearchParams();
  const safe = safeProblemsReturnPath(search.get('next'));
  const next =
    safe && !/^\/problems\/account(?:[/?#]|$)/.test(safe)
      ? safe
      : problemsPages.catalog.path;
  const accountUrl = zojSsoAccountUrl(next);
  const { hash } = useLocation();
  const linkUrl = accountUrl && accountUrl + '#solved-ac';
  useEffect(() => {
    if (hash === '#solved-ac' && linkUrl) window.location.replace(linkUrl);
  }, [hash, linkUrl]);
  return (
    <>
      <header className="practice-page-heading">
        <Link className="practice-back" to={next}>
          <InterfaceIcon name="arrowLeft" size={15} /> 돌아가기
        </Link>
        <h1>{accountIdentityLabel}</h1>
      </header>
      <section className="practice-card practice-account">
        {access.pending ? (
          <ProblemsLoading>계정을 확인하고 있습니다.</ProblemsLoading>
        ) : access.error ? (
          <ProblemsError
            error={access.error}
            message="아이디 정보를 불러오지 못했습니다"
            onRetry={access.retry}
          />
        ) : !access.token ? (
          <div className="practice-state">
            <p>ZOJ 계정으로 로그인한 뒤 아이디를 등록할 수 있습니다.</p>
            <a
              className="practice-button practice-button--primary"
              href={loginTo}
            >
              로그인
            </a>
          </div>
        ) : access.profile?.handle ? (
          <div className="practice-form">
            <dl className="practice-registered-id">
              <dt>등록한 아이디</dt>
              <dd>
                <AccountHandle
                  user={access.profile}
                  handle={access.profile.handle}
                >
                  @{access.profile.handle}
                </AccountHandle>
              </dd>
            </dl>
            <p className="practice-muted">
              아이디로 로그인할 수 있고 게시글과 댓글에도 이 아이디가
              표시됩니다.
            </p>
            <div className="practice-toolbar">
              <Link className="practice-button" to={next}>
                계속하기 <InterfaceIcon name="arrowRight" size={16} />
              </Link>
              {accountUrl && (
                <a className="practice-button" href={accountUrl}>
                  ZOJ 계정 관리
                </a>
              )}
            </div>
            {access.profile.solved_available && linkUrl && (
              <a className="practice-button" href={linkUrl}>
                solved.ac 연동 관리{' '}
                <InterfaceIcon name="arrowRight" size={16} />
              </a>
            )}
          </div>
        ) : accountUrl ? (
          <div className="practice-state">
            <a
              className="practice-button practice-button--primary"
              href={accountUrl}
            >
              ZOJ 아이디 등록
            </a>
          </div>
        ) : (
          <HandleForm
            key={tokenQueryIdentity(access.token)}
            next={next}
            token={access.token}
          />
        )}
      </section>
    </>
  );
}

function HandleForm({ next, token }: { next: string; token: string }) {
  const [handle, setHandle] = useState('');
  const client = useQueryClient();
  const navigate = useNavigate();
  const queryKey = ['practice', 'account', tokenQueryIdentity(token)];
  const mutation = useMutation({
    mutationFn: () =>
      registerProblemsHandle(token, handle.trim().toLowerCase()),
    onSuccess: (account) => {
      client.setQueryData(queryKey, account);
      navigate(next, { replace: true });
    },
    onError: (error) => {
      if (isApiClientError(error) && error.code === 'problems_id_registered') {
        void client.invalidateQueries({ queryKey, exact: true });
      }
    },
  });
  const reserved = /^(?:zoj)$|admin/i.test(handle.trim());
  const availableFormat = !reserved && /^[a-z0-9_.]{4,16}$/.test(handle);
  const duplicate =
    isApiClientError(mutation.error) &&
    mutation.error.code === 'problems_id_taken';

  return (
    <form
      className="practice-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (availableFormat && !mutation.isPending) mutation.mutate();
      }}
    >
      <p>
        풀이와 커뮤니티에 사용할 아이디를 등록합니다. 등록한 아이디로도 로그인할
        수 있습니다.
      </p>
      <label className="practice-field">
        아이디
        <input
          type="text"
          name="username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={16}
          value={handle}
          required
          onChange={(event) => {
            setHandle(event.target.value);
            if (mutation.isError) mutation.reset();
          }}
          aria-describedby="practice-handle-hint"
        />
      </label>
      <p className="practice-muted" id="practice-handle-hint">
        영문 소문자, 숫자, 밑줄(_), 마침표(.)로 4~16자를 입력해 주세요.
      </p>
      {reserved && (
        <PageNotice status="error" message="사용할 수 없는 아이디입니다." />
      )}
      {mutation.isError &&
        (duplicate ? (
          <PageNotice status="error" message="이미 사용 중인 아이디입니다." />
        ) : (
          <ProblemsError
            error={mutation.error}
            message="아이디를 등록하지 못했습니다"
          />
        ))}
      <div className="practice-toolbar">
        <button
          type="submit"
          className="practice-button practice-button--primary"
          disabled={!availableFormat || mutation.isPending}
        >
          {mutation.isPending ? '등록 중' : '아이디 등록'}
        </button>
      </div>
    </form>
  );
}
