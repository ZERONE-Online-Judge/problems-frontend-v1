import AccountHandle from '@/components/common/AccountHandle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  createGroupPost,
  deleteGroupPost,
  getGroupWorkbookProgress,
  listGroupPosts,
  type Group,
  type GroupPost,
} from '@/domains/practice/groups';
import useConfirmation from '@/shared/ui/useConfirmation';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
} from './parts';
import GroupPostThread, { GroupPostForm } from './GroupPostThread';

const boardPageSize = 20;

export function GroupBoard({ group, token }: { group: Group; token: string }) {
  const client = useQueryClient();
  const { confirm, dialog } = useConfirmation();
  const [page, setPage] = useState(0);
  const [latestPostId, setLatestPostId] = useState('');
  const [writing, setWriting] = useState(false);
  const queryKey = [
    'practice',
    'groups',
    'posts',
    group.id,
    tokenQueryIdentity(token),
  ] as const;
  const query = useQuery({
    queryKey: [...queryKey, page],
    queryFn: ({ signal }) =>
      listGroupPosts(
        token,
        group.id,
        signal,
        page * boardPageSize,
        boardPageSize,
      ),
  });
  const create = useMutation({
    mutationFn: ({ title, body }: { title: string; body: string }) =>
      createGroupPost(token, group.id, title, body),
    onSuccess: (post) => {
      setWriting(false);
      setPage(0);
      setLatestPostId(post.id);
      void client.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteGroupPost(token, group.id, id),
    onSuccess: () => void client.invalidateQueries({ queryKey }),
  });

  async function removePost(post: GroupPost) {
    if (
      await confirm(`‘${post.title}’ 글을 삭제할까요?`, {
        title: '그룹 게시글 삭제',
      })
    )
      remove.mutate(post.id);
  }

  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>그룹 게시판</h2>
          {query.data && (
            <span className="practice-count">
              {query.data.total.toLocaleString('ko-KR')}개
            </span>
          )}
        </div>
        <button
          type="button"
          className="practice-button practice-button--primary practice-button--compact"
          onClick={() => setWriting(!writing)}
          aria-expanded={writing}
          disabled={create.isPending}
        >
          {writing ? '글쓰기 닫기' : '글쓰기'}
        </button>
      </header>
      {writing && (
        <GroupPostForm
          pending={create.isPending}
          error={create.error}
          onSave={create.mutate}
          onCancel={() => setWriting(false)}
        />
      )}
      {dialog}
      {remove.isError && (
        <ProblemsError
          error={remove.error}
          message="게시글을 삭제하지 못했습니다"
        />
      )}
      {query.isPending ? (
        <ProblemsLoading>그룹 게시글을 불러오는 중입니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="그룹 게시글을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length > 0 ? (
            <ul className="practice-group-rows">
              {query.data.items.map((post) => (
                <li key={post.id}>
                  <GroupPostThread
                    post={post}
                    groupId={group.id}
                    token={token}
                    initiallyOpen={post.id === latestPostId}
                    removing={remove.isPending}
                    onDelete={() => void removePost(post)}
                    onEdit={() => void client.invalidateQueries({ queryKey })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="practice-state" role="status">
              그룹 게시글이 없습니다.
            </p>
          )}
          <ProblemsPager
            page={page}
            pageSize={boardPageSize}
            count={query.data.items.length}
            total={query.data.total}
            onPageChange={setPage}
          />
        </>
      )}
    </>
  );
}

export function GroupProgress({
  group,
  token,
}: {
  group: Group;
  token: string;
}) {
  const [search, setSearch] = useSearchParams();
  const workbookId = search.get('workbook_id');
  const workbook =
    group.workbooks.find(({ id }) => id === workbookId) ?? group.workbooks[0];
  const query = useQuery({
    queryKey: [
      'practice',
      'groups',
      'progress',
      group.id,
      tokenQueryIdentity(token),
      workbook?.id,
    ],
    queryFn: ({ signal }) =>
      getGroupWorkbookProgress(token, group.id, workbook.id, signal),
    enabled: Boolean(workbook),
  });

  return (
    <>
      <header className="practice-section-heading">
        <h2>문제셋 진행 현황</h2>
        {workbook && (
          <label className="practice-select practice-group-progress-select">
            <span className="sr-only">진행 현황을 볼 문제셋</span>
            <select
              value={workbook.id}
              onChange={(event) => {
                const next = new URLSearchParams(search);
                next.set('workbook_id', event.currentTarget.value);
                setSearch(next);
              }}
            >
              {group.workbooks.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {!workbook ? (
        <p className="practice-state" role="status">
          진행 현황을 볼 문제셋이 없습니다.
        </p>
      ) : query.isPending ? (
        <ProblemsLoading>진행 현황을 불러오는 중입니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="진행 현황을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="practice-table-scroll practice-group-progress-table">
          <table className="practice-table">
            <caption className="sr-only">
              {workbook.title} 문제셋 진행 현황
            </caption>
            <thead>
              <tr>
                <th scope="col">멤버</th>
                <th scope="col">시도</th>
                <th scope="col">정답</th>
                <th scope="col">최근 제출</th>
              </tr>
            </thead>
            <tbody>
              {query.data.items.map((item) => (
                <tr key={item.handle}>
                  <td>
                    <AccountHandle user={item} handle={item.handle}>
                      @{item.handle}
                    </AccountHandle>
                  </td>
                  <td>
                    {item.attempted_count} / {query.data.problem_count}
                  </td>
                  <td>
                    <strong>{item.solved_count}</strong> /{' '}
                    {query.data.problem_count}
                  </td>
                  <td>
                    {item.last_activity_at ? (
                      <ProblemsDate value={item.last_activity_at} />
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
