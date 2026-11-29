import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { getPracticeProblem, problemPath } from '@/domains/practice/api';
import {
  deleteWorkbook,
  getWorkbook,
  listWorkbooks,
  workbookPath,
  workbookVisibilityLabels,
  workbooksPath,
  type Workbook,
  type WorkbookDetail as WorkbookData,
  type WorkbookScope,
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
import './Workbooks.css';

const pageSize = 20;
const workbookQueryKey = ['practice', 'workbooks'] as const;

export function WorkbookIndex({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const scope = search.get('scope') === 'mine' ? 'mine' : 'public';
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions workbook-heading">
        <div>
          <h1>문제집</h1>
          <p>주제별로 문제를 모아 풀고, 나만의 문제집을 만들어 공유하세요.</p>
        </div>
        <Link
          className="practice-button practice-button--primary"
          to={workbooksPath + '/new'}
        >
          문제집 만들기
        </Link>
      </header>
      <section className="practice-card">
        <nav className="practice-inner-nav" aria-label="문제집 범위">
          <button
            type="button"
            aria-current={scope === 'public' ? 'page' : undefined}
            onClick={() => setSearch({})}
          >
            공개 문제집
          </button>
          <button
            type="button"
            aria-current={scope === 'mine' ? 'page' : undefined}
            onClick={() => setSearch({ scope: 'mine' })}
          >
            내 문제집
          </button>
        </nav>
        {scope === 'mine' ? (
          <ProblemsGate access={access} action="내 문제집 보기">
            {(token) => <WorkbookRows scope="mine" token={token} />}
          </ProblemsGate>
        ) : (
          <WorkbookRows scope="public" token={access.token} />
        )}
      </section>
    </>
  );
}

function WorkbookRows({
  scope,
  token,
}: {
  scope: WorkbookScope;
  token?: string;
}) {
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: [
      ...workbookQueryKey,
      scope,
      tokenQueryIdentity(token),
      keyword,
      page,
    ],
    queryFn: ({ signal }) =>
      listWorkbooks(signal, {
        scope,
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
          <h2>{scope === 'mine' ? '내 문제집' : '공개 문제집'}</h2>
          {query.data && (
            <span className="practice-count">
              {query.data.total.toLocaleString('ko-KR')}개
            </span>
          )}
        </div>
        <ProblemsSearch
          label="문제집 검색"
          onSearch={(value) => {
            setKeyword(value);
            setPage(0);
          }}
        />
      </header>
      {query.isPending ? (
        <ProblemsLoading>문제집을 불러오고 있습니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="문제집 목록을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length ? (
            <ul className="workbook-list">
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
                  ? '아직 만든 문제집이 없습니다.'
                  : '아직 공개된 문제집이 없습니다.'}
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
  return (
    <li>
      <Link className="workbook-list-link" to={workbookPath(workbook.id)}>
        <div>
          <div className="workbook-list-title">
            <strong>{workbook.title}</strong>
            {mine && <WorkbookVisibility value={workbook.visibility} />}
          </div>
          {workbook.description && (
            <p className="workbook-list-description">{workbook.description}</p>
          )}
          <span className="practice-post-meta">
            @{workbook.author_handle}
            <span aria-hidden="true">·</span>
            <ProblemsDate value={workbook.updated_at} />
          </span>
        </div>
        <span className="workbook-list-count">
          문제 <strong>{workbook.problem_count}</strong>개
          <InterfaceIcon name="arrowRight" size={16} />
        </span>
      </Link>
    </li>
  );
}

function WorkbookVisibility({ value }: { value: Workbook['visibility'] }) {
  return (
    <span className="practice-chip workbook-visibility" data-visibility={value}>
      {workbookVisibilityLabels[value]}
    </span>
  );
}

export function WorkbookDetail({ access }: { access: ProblemsAccess }) {
  const { workbookId = '' } = useParams();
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
      navigate(workbooksPath + '?scope=mine', { replace: true });
    },
  });

  async function requestDeletion() {
    const token = access.token;
    if (!token || !query.data?.can_edit || deletion.isPending) return;
    if (
      await confirm('이 문제집을 삭제할까요?', {
        title: '문제집 삭제',
        confirmLabel: '삭제',
      })
    ) {
      deletion.mutate(token);
    }
  }

  if (query.isPending)
    return <ProblemsLoading>문제집을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError) {
    return (
      <>
        <Link className="practice-back" to={workbooksPath}>
          <InterfaceIcon name="arrowLeft" size={15} /> 문제집
        </Link>
        <ProblemsError
          error={query.error}
          message="문제집을 불러오지 못했습니다"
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
          <Link className="practice-back" to={workbooksPath}>
            <InterfaceIcon name="arrowLeft" size={15} /> 문제집
          </Link>
          <h1>{workbook.title}</h1>
          <div className="practice-post-meta workbook-heading-meta">
            <WorkbookVisibility value={workbook.visibility} />
            <span>@{workbook.author_handle}</span>
            <ProblemsDate value={workbook.updated_at} />
          </div>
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
          message="문제집을 삭제하지 못했습니다"
        />
      )}
      {workbook.description && (
        <section
          className="practice-card workbook-description"
          aria-label="문제집 소개"
        >
          <p className="practice-user-text">{workbook.description}</p>
        </section>
      )}
      <WorkbookProblemList workbook={workbook} />
    </>
  );
}

function WorkbookProblemList({ workbook }: { workbook: WorkbookData }) {
  return (
    <section className="practice-card">
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>수록 문제</h2>
          <span className="practice-count">{workbook.problem_count}개</span>
        </div>
      </header>
      <div className="practice-table-scroll">
        <table className="practice-table workbook-problem-table">
          <thead>
            <tr>
              <th scope="col">순서</th>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
            </tr>
          </thead>
          <tbody>
            {workbook.problems.map((problem, index) => (
              <tr key={problem.id}>
                <td>{index + 1}</td>
                <td>
                  <span className="practice-problem-number">{problem.id}</span>
                </td>
                <td>
                  <Link to={problemPath(problem.id)}>{problem.title}</Link>
                </td>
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
  const title = mode === 'edit' ? '문제집 편집' : '문제집 만들기';
  return (
    <>
      <header className="practice-page-heading workbook-heading">
        <Link
          className="practice-back"
          to={workbookId ? workbookPath(workbookId) : workbooksPath}
        >
          <InterfaceIcon name="arrowLeft" size={15} /> 문제집
        </Link>
        <h1>{title}</h1>
      </header>
      <ProblemsGate access={access} action={title}>
        {(token) => (
          <WorkbookEditorData
            key={JSON.stringify([
              mode,
              workbookId,
              initialProblemId,
              access.profile?.handle,
            ])}
            workbookId={mode === 'edit' ? workbookId : undefined}
            initialProblemId={mode === 'create' ? initialProblemId : ''}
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
  token,
}: {
  workbookId?: string;
  initialProblemId: string;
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
    queryKey: ['practice', 'problem', initialProblemId],
    queryFn: ({ signal }) => getPracticeProblem(initialProblemId, signal),
    enabled: Boolean(initialProblemId),
  });

  if (
    (workbookId && workbook.isPending) ||
    (initialProblemId && initialProblem.isPending)
  ) {
    return (
      <ProblemsLoading>문제집 편집 정보를 불러오고 있습니다.</ProblemsLoading>
    );
  }
  if (workbookId && workbook.isError) {
    return (
      <ProblemsError
        error={workbook.error}
        message="문제집을 불러오지 못했습니다"
      />
    );
  }
  if (workbookId && !workbook.data?.can_edit) {
    return (
      <div className="practice-state">
        내가 만든 문제집을 편집할 수 있습니다.
      </div>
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
      />
    </>
  );
}
