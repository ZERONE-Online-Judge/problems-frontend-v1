import { problemsPages } from '@/shared/lib/pageTitle';
import AccountHandle from '@/components/common/AccountHandle';
import { CollectionCard } from '@/components/problem/CollectionCard';
import { Star, BookOpen } from 'lucide-react';
import Select from '@/shared/ui/Select';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import ProblemSolveState from '@/components/problem/ProblemSolveState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { getPracticeProblem, problemPath } from '@/domains/practice/api';
import { canManageGroup, getGroup, groupPath } from '@/domains/practice/groups';
import {
  deleteWorkbook,
  getWorkbook,
  isPublicWorkbook,
  listWorkbooks,
  workbookPath,
  workbookQueryKey,
  workbookVisibilityLabels,
  workbooksPath,
  type Workbook,
  type WorkbookDetail as WorkbookData,
  type WorkbookScope,
  type WorkbookSort,
} from '@/domains/practice/workbooks';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
  type ProblemsAccess,
} from '@/pages/problems/parts';
import useConfirmation from '@/shared/ui/useConfirmation';
import WorkbookForm from './WorkbookForm';
import WorkbookSocial from './WorkbookSocial';
import './Workbooks.css';

const pageSize = 20;
const scopes: { scope: WorkbookScope; label: string }[] = [
  { scope: 'public', label: '공개 문제셋' },
  { scope: 'mine', label: '내 문제셋' },
  { scope: 'favorites', label: '즐겨찾기' },
];

export function WorkbookIndex({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const active =
    scopes.find(({ scope }) => scope === search.get('scope')) ?? scopes[0];
  const sort = search.get('sort') === 'popular' ? 'popular' : 'recent';

  function changeSearch(
    key: 'scope' | 'sort',
    value: string,
    defaultValue: string,
  ) {
    const next = new URLSearchParams(search);
    if (value === defaultValue) next.delete(key);
    else next.set(key, value);
    setSearch(next);
  }

  function workbookRows(token?: string) {
    return (
      <WorkbookRows
        key={active.scope}
        scope={active.scope}
        label={active.label}
        token={token}
        sort={sort}
        onSort={(value) => changeSearch('sort', value, 'recent')}
      />
    );
  }
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions workbook-heading">
        <h1>문제셋</h1>
        <Link
          className="practice-button practice-button--primary"
          to={workbooksPath + '/new'}
        >
          문제셋 만들기
        </Link>
      </header>
      <section className="practice-card collection-page">
        <nav className="practice-inner-nav" aria-label="문제셋 범위">
          <Link to={problemsPages.steps.path}>{problemsPages.steps.title}</Link>
          {scopes.map(({ scope, label }) => (
            <button
              key={scope}
              type="button"
              aria-current={active.scope === scope ? 'page' : undefined}
              onClick={() => changeSearch('scope', scope, 'public')}
            >
              {label}
            </button>
          ))}
        </nav>
        {active.scope === 'public' ? (
          workbookRows(access.token)
        ) : (
          <ProblemsGate access={access} action={active.label + ' 보기'}>
            {workbookRows}
          </ProblemsGate>
        )}
      </section>
    </>
  );
}

function WorkbookRows({
  scope,
  label,
  sort,
  token,
  onSort,
}: {
  scope: WorkbookScope;
  label: string;
  sort: WorkbookSort;
  token?: string;
  onSort: (sort: WorkbookSort) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: [
      ...workbookQueryKey,
      scope,
      sort,
      tokenQueryIdentity(token),
      keyword,
      page,
    ],
    queryFn: ({ signal }) =>
      listWorkbooks(signal, {
        scope,
        sort,
        keyword,
        offset: page * pageSize,
        limit: pageSize,
        token,
      }),
  });
  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>{label}</h2>
          {query.data && (
            <span className="practice-count">
              {query.data.total.toLocaleString('ko-KR')}개
            </span>
          )}
        </div>
        <div className="workbook-list-controls">
          <label className="practice-select">
            <span className="sr-only">문제셋 정렬</span>
            <Select
              aria-label="문제셋 정렬"
              value={sort}
              onChange={(event) => {
                setPage(0);
                onSort(event.target.value === 'popular' ? 'popular' : 'recent');
              }}
            >
              <option value="recent">최근 수정순</option>
              <option value="popular">즐겨찾기 많은 순</option>
            </Select>
          </label>
          <ProblemsSearch
            label="문제셋 검색"
            onSearch={(value) => {
              setKeyword(value);
              setPage(0);
            }}
          />
        </div>
      </header>
      {query.isPending ? (
        <ProblemsLoading>문제셋을 불러오고 있습니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="문제셋 목록을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length ? (
            <ul className="collection-grid">
              {query.data.items.map((workbook) => (
                <WorkbookRow
                  key={workbook.id}
                  workbook={workbook}
                  mine={scope === 'mine'}
                />
              ))}
            </ul>
          ) : (
            <div className="practice-state">
              {keyword
                ? '검색 결과가 없습니다.'
                : scope === 'mine'
                  ? '아직 만든 문제셋이 없습니다.'
                  : scope === 'favorites'
                    ? '즐겨찾기한 문제셋이 없습니다.'
                    : '아직 공개된 문제셋이 없습니다.'}
            </div>
          )}
          <ProblemsPager
            page={page}
            pageSize={pageSize}
            count={query.data.items.length}
            total={query.data.total}
            onPageChange={setPage}
          />
        </>
      )}
    </>
  );
}

function WorkbookRow({
  workbook,
  mine,
}: {
  workbook: Workbook;
  mine: boolean;
}) {
  const progress = workbook.my_progress;
  return (
    <CollectionCard
      to={workbookPath(workbook.id)}
      title={workbook.title}
      description={workbook.description}
      label={
        <>
          <BookOpen size={16} /> {workbook.problem_count}문제
        </>
      }
      byline={
        <>
          <span>
            <AccountHandle user={workbook} handle={workbook.author_handle}>
              @{workbook.author_handle}
            </AccountHandle>
          </span>
          <ProblemsDate value={workbook.updated_at} />
          {mine && (
            <WorkbookVisibility
              value={workbook.visibility}
              group={Boolean(workbook.group_id)}
            />
          )}
        </>
      }
    >
      {progress && workbook.problem_count > 0 && (
        <>
          <span>
            {progress.solved_count} / {workbook.problem_count} 해결
          </span>
          <progress
            aria-label="풀이 진행률"
            value={progress.solved_count}
            max={workbook.problem_count}
          />
        </>
      )}
      {isPublicWorkbook(workbook) && workbook.favorite_count != null && (
        <span title="즐겨찾기">
          <Star
            size={16}
            fill={workbook.is_favorite ? 'currentColor' : 'none'}
          />
          <span className="sr-only">즐겨찾기 </span>
          {workbook.favorite_count.toLocaleString('ko-KR')}
        </span>
      )}
      {!progress && !isPublicWorkbook(workbook) && (
        <span>문제 {workbook.problem_count}개</span>
      )}
    </CollectionCard>
  );
}

function WorkbookVisibility({
  value,
  group = false,
}: {
  value: Workbook['visibility'];
  group?: boolean;
}) {
  return (
    <span className="practice-chip workbook-visibility" data-visibility={value}>
      {group && value === 'private'
        ? '그룹 전용'
        : workbookVisibilityLabels[value]}
    </span>
  );
}

export function WorkbookDetail({ access }: { access: ProblemsAccess }) {
  const { workbookId = '' } = useParams();
  const chapter = useLocation().state?.chapter;
  const stepsUrl =
    problemsPages.steps.path +
    (typeof chapter === 'string' && chapter
      ? '?chapter=' + encodeURIComponent(chapter)
      : '');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirmation();
  const query = useQuery({
    queryKey: [
      ...workbookQueryKey,
      'detail',
      tokenQueryIdentity(access.token),
      workbookId,
    ],
    queryFn: ({ signal }) => getWorkbook(workbookId, signal, access.token),
    enabled: !access.pending,
  });
  const deletion = useMutation({
    mutationFn: (token: string) => deleteWorkbook(token, workbookId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workbookQueryKey });
      void queryClient.invalidateQueries({
        queryKey: ['practice', 'overview'],
      });
      const groupId = query.data?.group_id;
      if (groupId) {
        void queryClient.invalidateQueries({
          queryKey: ['practice', 'groups'],
        });
      }
      navigate(groupId ? groupPath(groupId) : workbooksPath + '?scope=mine', {
        replace: true,
      });
    },
  });

  async function requestDeletion() {
    const token = access.token;
    if (!token || !query.data?.can_edit || deletion.isPending) return;
    if (
      await confirm('이 문제셋을 삭제할까요?', {
        title: '문제셋 삭제',
        confirmLabel: '삭제',
      })
    ) {
      deletion.mutate(token);
    }
  }

  if (query.isPending)
    return <ProblemsLoading>문제셋을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError) {
    return (
      <>
        <Link className="practice-back" to={workbooksPath}>
          <InterfaceIcon name="arrowLeft" size={15} /> 문제셋
        </Link>
        <ProblemsError
          error={query.error}
          message="문제셋을 불러오지 못했습니다"
        />
      </>
    );
  }
  const workbook = query.data;
  const canEdit = Boolean(access.token && workbook.can_edit);
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions workbook-heading">
        <div>
          <Link
            className="practice-back"
            to={
              workbook.step
                ? stepsUrl
                : workbook.group_id
                  ? groupPath(workbook.group_id)
                  : workbooksPath
            }
          >
            <InterfaceIcon name="arrowLeft" size={15} />{' '}
            {workbook.step
              ? problemsPages.steps.title
              : workbook.group_id
                ? '그룹 문제셋'
                : '문제셋'}
          </Link>
          <h1 className={workbook.step ? 'workbook-step-title' : undefined}>
            {workbook.title}
          </h1>
          <div className="practice-post-meta workbook-heading-meta">
            <WorkbookVisibility
              value={workbook.visibility}
              group={Boolean(workbook.group_id)}
            />
            <span>
              <AccountHandle user={workbook} handle={workbook.author_handle}>
                @{workbook.author_handle}
              </AccountHandle>
            </span>
            <ProblemsDate value={workbook.updated_at} />
          </div>
          <WorkbookSocial workbook={workbook} access={access} />
        </div>
        {canEdit && (
          <div className="practice-toolbar">
            <Link
              className="practice-button"
              to={workbookPath(workbook.id) + '/edit'}
            >
              편집
            </Link>
            <button
              className="practice-button practice-button--danger"
              type="button"
              onClick={() => void requestDeletion()}
              disabled={deletion.isPending}
            >
              {deletion.isPending ? '삭제 중' : '삭제'}
            </button>
          </div>
        )}
      </header>
      {dialog}
      {deletion.isError && (
        <ProblemsError
          error={deletion.error}
          message="문제셋을 삭제하지 못했습니다"
        />
      )}
      {workbook.description && (
        <section
          className="practice-card workbook-description"
          aria-label="문제셋 소개"
        >
          <p className="practice-user-text">{workbook.description}</p>
        </section>
      )}
      <WorkbookProblemList workbook={workbook} />
      {workbook.step && (
        <nav className="workbook-step-links" aria-label="단계 이동">
          {workbook.previous_step && (
            <Link
              className="practice-button"
              to={workbookPath(workbook.previous_step)}
              state={{ chapter }}
            >
              <InterfaceIcon name="arrowLeft" size={15} /> 이전 단계
            </Link>
          )}
          {workbook.next_step && (
            <Link
              className="practice-button practice-button--primary"
              to={workbookPath(workbook.next_step)}
              state={{ chapter }}
            >
              다음 단계 <InterfaceIcon name="arrowRight" size={15} />
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

function WorkbookProblemList({ workbook }: { workbook: WorkbookData }) {
  const progress = workbook.my_progress;
  const attempted = new Set(progress?.problem_ids_attempted);
  const solved = new Set(progress?.problem_ids_solved);
  const showPersonalStatus =
    Boolean(progress) ||
    workbook.problems.some((problem) => problem.my_status != null);
  return (
    <section className="practice-card">
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>수록 문제</h2>
          <span className="practice-count">{workbook.problem_count}개</span>
        </div>
        {progress && (
          <div className="workbook-progress-summary">
            <span>
              <strong>{progress.solved_count}</strong> /{' '}
              {workbook.problem_count} 해결
            </span>
            {workbook.problem_count > 0 && (
              <progress
                aria-label="문제셋 풀이 진행 현황"
                value={progress.solved_count}
                max={workbook.problem_count}
              />
            )}
          </div>
        )}
      </header>
      <div className="practice-table-scroll">
        <table className="practice-table workbook-problem-table">
          <thead>
            <tr>
              <th scope="col">순서</th>
              <th scope="col">번호</th>
              <th className="workbook-problem-title" scope="col">
                제목
              </th>
              {showPersonalStatus && (
                <th className="workbook-problem-status" scope="col">
                  내 풀이
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {workbook.problems.map((problem, index) => (
              <tr key={problem.id}>
                <td>{index + 1}</td>
                <td className="workbook-problem-id">
                  <span className="practice-problem-number">
                    {formatProblemNumber(problem.id)}
                  </span>
                </td>
                <td className="workbook-problem-title">
                  <Link
                    className="workbook-problem-link"
                    to={problemPath(problem.id)}
                  >
                    <ProblemTier problem={problem} />
                    <span>{problem.title}</span>
                  </Link>
                </td>
                {showPersonalStatus && (
                  <td className="workbook-problem-status">
                    <ProblemSolveState
                      problem={{
                        ...problem,
                        my_status:
                          problem.my_status ??
                          (solved.has(problem.id)
                            ? 'accepted'
                            : attempted.has(problem.id)
                              ? 'wrong_answer'
                              : 'unsubmitted'),
                      }}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function WorkbookEditor({
  access,
  mode,
}: {
  access: ProblemsAccess;
  mode: 'create' | 'edit';
}) {
  const { workbookId } = useParams();
  const [search] = useSearchParams();
  const initialProblemId = search.get('problem_id') ?? '';
  const groupId =
    mode === 'create' ? search.get('group_id') || undefined : undefined;
  const title =
    mode === 'edit'
      ? '문제셋 편집'
      : groupId
        ? '그룹 문제셋 만들기'
        : '문제셋 만들기';
  return (
    <>
      <header className="practice-page-heading workbook-heading">
        <Link
          className="practice-back"
          to={
            workbookId
              ? workbookPath(workbookId)
              : groupId
                ? groupPath(groupId)
                : workbooksPath
          }
        >
          <InterfaceIcon name="arrowLeft" size={15} />{' '}
          {groupId ? '그룹 문제셋' : '문제셋'}
        </Link>
        <h1>{title}</h1>
      </header>
      <ProblemsGate access={access} action={title}>
        {(token) => (
          <WorkbookEditorData
            key={JSON.stringify([
              mode,
              workbookId,
              groupId,
              initialProblemId,
              access.profile?.handle,
            ])}
            workbookId={mode === 'edit' ? workbookId : undefined}
            initialProblemId={mode === 'create' ? initialProblemId : ''}
            groupId={groupId}
            token={token}
          />
        )}
      </ProblemsGate>
    </>
  );
}

function WorkbookEditorData({
  workbookId,
  initialProblemId,
  groupId,
  token,
}: {
  workbookId?: string;
  initialProblemId: string;
  groupId?: string;
  token: string;
}) {
  const workbook = useQuery({
    queryKey: [
      ...workbookQueryKey,
      'detail',
      tokenQueryIdentity(token),
      workbookId,
    ],
    queryFn: ({ signal }) => getWorkbook(workbookId ?? '', signal, token),
    enabled: Boolean(workbookId),
  });
  const initialProblem = useQuery({
    queryKey: [
      'practice',
      'problem',
      initialProblemId,
      tokenQueryIdentity(token),
    ],
    queryFn: ({ signal }) =>
      getPracticeProblem(initialProblemId, signal, token),
    enabled: Boolean(initialProblemId),
  });
  const scopeGroupId = workbookId ? workbook.data?.group_id : groupId;
  const group = useQuery({
    queryKey: [
      'practice',
      'groups',
      'detail',
      tokenQueryIdentity(token),
      scopeGroupId,
    ],
    queryFn: ({ signal }) => getGroup(scopeGroupId ?? '', signal, token),
    enabled: Boolean(scopeGroupId),
  });

  if (
    (workbookId && workbook.isPending) ||
    (initialProblemId && initialProblem.isPending) ||
    (scopeGroupId && group.isPending)
  ) {
    return (
      <ProblemsLoading>문제셋 편집 정보를 불러오고 있습니다.</ProblemsLoading>
    );
  }
  if (workbookId && workbook.isError) {
    return (
      <ProblemsError
        error={workbook.error}
        message="문제셋을 불러오지 못했습니다"
      />
    );
  }
  if (workbookId && !workbook.data?.can_edit) {
    return (
      <div className="practice-state">이 문제셋을 편집할 권한이 없습니다.</div>
    );
  }
  if (scopeGroupId && group.isError) {
    return (
      <ProblemsError
        error={group.error}
        message="그룹을 불러오지 못했습니다"
        onRetry={() => void group.refetch()}
      />
    );
  }
  if (scopeGroupId && !canManageGroup(group.data?.role)) {
    return (
      <p className="practice-state">
        그룹장이나 관리자가 그룹 문제셋을 편집할 수 있습니다.
      </p>
    );
  }
  return (
    <>
      {initialProblem.isError && (
        <ProblemsError
          error={initialProblem.error}
          message="선택한 문제를 불러오지 못했습니다"
        />
      )}
      <WorkbookForm
        token={token}
        workbook={workbook.data}
        initialProblem={initialProblem.data}
        group={group.data}
      />
    </>
  );
}
