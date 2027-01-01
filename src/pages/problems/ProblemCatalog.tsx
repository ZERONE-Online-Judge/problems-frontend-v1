import type { ReactNode } from 'react';
import type { SourceFilters } from '@/domains/practice/problemSource';
import { useEffect, useEffectEvent, useTransition } from 'react';
import Select from '@/shared/ui/Select';
import {
  catalogPageSizes,
  useCatalogPageSize,
} from '@/domains/practice/useCatalogPageSize';
import { parseProblemsPage } from '@/domains/practice/submissionPagination';
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import ProblemListTable from './ProblemListTable';
import ProblemManagementLink from '@/components/problem/ProblemManagementLink';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  listProblems,
  problemPath,
  randomProblem,
} from '@/domains/practice/api';
import {
  ProblemsError,
  ProblemsGate,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';
import { Shuffle } from 'lucide-react';
import { useBookmarks } from './useBookmarks';
import { catalogFilters } from '@/domains/practice/catalogFilters';
import { Controls } from './CatalogViews';
import CatalogHeading from './CatalogHeading';

type CatalogProps = {
  access: ProblemsAccess;
  source?: SourceFilters;
  children?: ReactNode;
};

export default function ProblemCatalog(props: CatalogProps) {
  const { access } = props;
  // Start the account-scoped settings read alongside the profile lookup.
  // An unregistered account falls back to a separate guest settings instance.
  const token =
    access.pending || access.profile?.handle ? access.token : undefined;
  return <Catalog key={tokenQueryIdentity(token)} {...props} token={token} />;
}

function Catalog({
  access,
  token,
  source,
  children,
}: CatalogProps & { token?: string }) {
  const [search, setSearch] = useSearchParams();
  const { pageSize, setPageSize, status, retry, load } =
    useCatalogPageSize(token);
  // Settings change synchronously, while the router transitions to the new page.
  // Do not fetch the old page number with the new size.
  const [changingPage, startPageChange] = useTransition();
  const loadingSize = access.pending || status === 'loading' || changingPage;
  const settingsError =
    status === 'loadError' || status === 'conflict' || status === 'error';
  const bookmarks = useBookmarks(access.profile?.handle ? token : undefined);
  const topic = search.get('topic') || undefined;
  const filter = search.get('state') || '';
  const markedOnly = filter === 'marked';
  const needsAccount =
    markedOnly &&
    (access.pending ||
      !!access.error ||
      !access.token ||
      !access.profile?.handle);
  const state =
    markedOnly ||
    (access.token &&
      ['solved', 'unsolved', 'attempted', 'unsubmitted'].includes(filter))
      ? filter
      : '';
  const location = useLocation();
  const navigate = useNavigate();
  const catalogLocation = location.pathname + location.search;
  const { algorithms, anyAlgorithm, keyword, sort, range } =
    catalogFilters(search);
  const random = useMutation({
    mutationFn: () =>
      randomProblem(algorithms, anyAlgorithm, {
        keyword,
        state,
        token: access.token,
        range,
        topic,
        ...(source && { source }),
      }),
    onSuccess: ({ id }) =>
      navigate(problemPath(id), { state: { catalogLocation } }),
  });
  const page = parseProblemsPage(search.get('page'));

  function changePage(nextPage: number, replace = false) {
    const next = new URLSearchParams(search);
    if (nextPage > 0) next.set('page', String(nextPage + 1));
    else next.delete('page');
    setSearch(next, { replace });
  }
  const client = useQueryClient();
  const pageOptions = (index: number) =>
    queryOptions({
      queryKey: [
        'practice',
        'catalog',
        tokenQueryIdentity(access.token),
        state,
        keyword,
        algorithms,
        anyAlgorithm,
        range,
        topic,
        index,
        pageSize,
        sort,
        ...(source ? [source] : []),
      ],
      ...(markedOnly ? { staleTime: 0 } : {}),
      queryFn: ({ signal }) =>
        listProblems(
          signal,
          index * pageSize,
          pageSize,
          keyword,
          sort,
          access.token,
          state,
          algorithms,
          anyAlgorithm,
          range,
          topic,
          ...(source ? [source] : []),
        ),
    });
  const query = useQuery({
    ...pageOptions(page),
    enabled: !needsAccount && !loadingSize,
    placeholderData: (previous, source) =>
      source?.queryKey[2] === tokenQueryIdentity(access.token)
        ? previous
        : undefined,
  });
  const replacing = query.isPlaceholderData || changingPage;
  const items = query.data?.items ?? [];
  const total = needsAccount ? undefined : query.data?.total;
  const preloadNext = useEffectEvent(() => {
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (
      document.hidden ||
      connection?.saveData ||
      connection?.effectiveType?.includes('2g')
    )
      return;
    void client.prefetchQuery({ ...pageOptions(page + 1), retry: false });
  });
  useEffect(() => {
    // Only a displayed page schedules a read. A prefetched result cannot chain
    // more requests. Allow a quick filter or page-size change to cancel it.
    if (
      loadingSize ||
      replacing ||
      markedOnly ||
      query.isFetching ||
      !query.isSuccess ||
      total == null ||
      !items.length ||
      (page + 1) * pageSize >= total
    )
      return;
    const timer = window.setTimeout(preloadNext, 450);
    return () => window.clearTimeout(timer);
  }, [
    loadingSize,
    replacing,
    markedOnly,
    query.isFetching,
    query.isSuccess,
    total,
    items.length,
    page,
    pageSize,
  ]);
  useEffect(() => {
    if (
      loadingSize ||
      replacing ||
      total == null ||
      page === 0 ||
      page * pageSize < total ||
      query.isFetching
    )
      return;
    const next = new URLSearchParams(search);
    const last = Math.ceil(total / pageSize);
    if (last > 1) next.set('page', String(last));
    else next.delete('page');
    setSearch(next, { replace: true });
  }, [
    loadingSize,
    replacing,
    total,
    page,
    pageSize,
    query.isFetching,
    search,
    setSearch,
  ]);

  return (
    <>
      <CatalogHeading total={total}>
        <div className="practice-catalog-header-actions">
          <ProblemManagementLink access={access} />
          <button
            type="button"
            className="practice-button practice-button--compact"
            onClick={() => random.mutate()}
            disabled={random.isPending || needsAccount || total === 0}
          >
            <Shuffle size={17} />
            {random.isPending ? '고르는 중' : '랜덤 문제'}
          </button>
        </div>
      </CatalogHeading>
      {random.isError && (
        <ProblemsError
          error={random.error}
          message="랜덤 문제를 열지 못했습니다"
        />
      )}

      <section
        className="practice-catalog"
        aria-labelledby="problem-catalog-title"
      >
        {bookmarks.error && (
          <p role="alert">
            북마크를 처리하지 못했습니다. 잠시 후 다시 시도하세요.
          </p>
        )}
        {children}
        <Controls
          search={search}
          setSearch={setSearch}
          signedIn={!!access.token && !markedOnly}
          topicTitle={
            topic ? query.data?.topic_title || '알고리즘 주제' : undefined
          }
        />
        {needsAccount ? (
          <div className="practice-card">
            <ProblemsGate access={access} action="북마크 보기">
              {() => null}
            </ProblemsGate>
          </div>
        ) : query.isPending ||
          (loadingSize && !query.data) ||
          (replacing && !items.length) ? (
          <div className="practice-card catalog-skeleton" role="status">
            <span className="sr-only">문제 목록을 불러오는 중입니다.</span>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="practice-card">
            <ProblemsError
              error={query.error}
              message="문제 목록을 불러오지 못했습니다"
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="practice-state practice-card" role="status">
            <p>
              {markedOnly && !keyword && !algorithms.length && !range && !topic
                ? '북마크한 문제가 없습니다.'
                : keyword ||
                    state ||
                    algorithms.length ||
                    range ||
                    topic ||
                    source
                  ? '검색 조건에 맞는 문제가 없습니다.'
                  : '아직 공개된 문제가 없습니다.'}
            </p>
          </div>
        ) : (
          <ProblemListTable
            source={source}
            pending={replacing}
            items={items}
            headingId="problem-catalog-title"
            label={markedOnly ? '북마크' : '문제 목록'}
            bookmarks={access.token ? bookmarks : undefined}
          />
        )}

        {settingsError && (
          <p role="alert" className="practice-sync-warning">
            {status === 'conflict'
              ? '다른 화면에서 페이지당 문제 수가 변경됐습니다.'
              : status === 'loadError'
                ? '페이지당 문제 수를 불러오지 못했습니다.'
                : '페이지당 문제 수를 저장하지 못했습니다.'}
            <button type="button" onClick={status === 'error' ? retry : load}>
              {status === 'conflict' ? '서버 설정 불러오기' : '다시 시도'}
            </button>
          </p>
        )}
        {!needsAccount && query.data && (
          <div className="practice-catalog-footer">
            <ProblemsPager
              disabled={replacing}
              showSinglePageSummary
              page={page}
              pageSize={pageSize}
              count={items.length}
              total={total}
              onPageChange={changePage}
            />
            <label className="practice-catalog-page-size">
              페이지당 문제 수
              <Select
                aria-label="페이지당 문제 수"
                value={pageSize}
                disabled={status === 'loadError' || status === 'conflict'}
                onChange={(event) => {
                  const size = Number(event.currentTarget.value);
                  const nextPage = Math.floor((page * pageSize) / size);
                  setPageSize(size);
                  if (nextPage !== page)
                    startPageChange(() => changePage(nextPage, true));
                }}
              >
                {catalogPageSizes.map((size) => (
                  <option value={size} key={size}>
                    {size}개
                  </option>
                ))}
              </Select>
            </label>
          </div>
        )}
      </section>
    </>
  );
}
