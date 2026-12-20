import AccountHandle from '@/components/common/AccountHandle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  canManageGroup,
  deleteGroupPractice,
  getGroupPractice,
  groupPath,
  listGroupPractices,
  saveGroupPractice,
  type Group,
  type GroupPracticeDetail,
  type GroupPracticeInput,
  type GroupPracticeState,
  type GroupPracticeSummary,
  type GroupProgressData,
} from '@/domains/practice/groups';
import { workbookPath, workbooksPath } from '@/domains/practice/workbooks';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import useConfirmation from '@/shared/ui/useConfirmation';
import { ProblemsError, ProblemsLoading, ProblemsPager } from './parts';
import './GroupPractice.css';

const pageSize = 16;
const statusLabels: Record<GroupPracticeState, string> = {
  scheduled: '예정',
  running: '진행 중',
  ended: '종료',
};
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const localTimeZone = dateFormat.resolvedOptions().timeZone;

function PracticeDate({ value }: { value: string }) {
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

function StateBadge({ state }: { state: GroupPracticeState }) {
  return (
    <span className="practice-chip group-practice-badge" data-state={state}>
      {statusLabels[state]}
    </span>
  );
}

function practiceQueryKey(token: string, groupId: string) {
  return [
    'practice',
    'groups',
    'practices',
    tokenQueryIdentity(token),
    groupId,
  ] as const;
}

function practiceView(
  groupId: string,
  search: URLSearchParams,
  practiceId?: string,
) {
  const next = new URLSearchParams({ tab: 'practice' });
  const page = search.get('practice_page');
  if (page) next.set('practice_page', page);
  if (practiceId) next.set('practice_id', practiceId);
  return groupPath(groupId) + '?' + next.toString();
}

export default function GroupPractice({
  group,
  token,
}: {
  group: Group;
  token: string;
}) {
  const [search] = useSearchParams();
  const practiceId = search.get('practice_id');
  return practiceId ? (
    <PracticeDetail
      key={practiceId}
      id={practiceId}
      group={group}
      token={token}
    />
  ) : (
    <PracticeList group={group} token={token} />
  );
}

function PracticeList({ group, token }: { group: Group; token: string }) {
  const [search, setSearch] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const pageNumber = Number(search.get('practice_page'));
  const page =
    Number.isInteger(pageNumber) &&
    pageNumber > 1 &&
    pageNumber * pageSize < 2 ** 31
      ? pageNumber - 1
      : 0;
  const query = useQuery({
    queryKey: [...practiceQueryKey(token, group.id), 'list', page],
    queryFn: ({ signal }) =>
      listGroupPractices(token, group.id, signal, page * pageSize, pageSize),
    refetchInterval: (current) =>
      current.state.data?.items.some((item) => item.state !== 'ended')
        ? 20_000
        : false,
  });
  const manage = canManageGroup(group.role);

  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>그룹 연습</h2>
          {query.data && (
            <span className="practice-count">
              {query.data.total.toLocaleString('ko-KR')}개
            </span>
          )}
        </div>
        {manage &&
          (group.workbooks.length > 0 ? (
            <button
              type="button"
              className="practice-button practice-button--primary practice-button--compact"
              onClick={() => setCreating(true)}
            >
              연습 만들기
            </button>
          ) : (
            <Link
              className="practice-button practice-button--compact"
              to={
                workbooksPath + '/new?group_id=' + encodeURIComponent(group.id)
              }
            >
              문제셋 먼저 만들기
            </Link>
          ))}
      </header>
      {creating && (
        <PracticeForm
          group={group}
          token={token}
          onClose={() => setCreating(false)}
          onSaved={(item) => {
            setCreating(false);
            setSearch({ tab: 'practice', practice_id: item.id });
          }}
        />
      )}
      {query.isPending ? (
        <ProblemsLoading>연습을 불러오는 중입니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="연습 목록을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length ? (
            <ul className="practice-group-rows">
              {query.data.items.map((item) => (
                <li key={item.id}>
                  <Link
                    className="practice-group-list-link group-practice-row"
                    to={practiceView(group.id, search, item.id)}
                  >
                    <div className="practice-group-row-body">
                      <div className="practice-group-title">
                        <strong>{item.name}</strong>
                        <StateBadge state={item.state} />
                      </div>
                      <span className="practice-post-meta">
                        {item.workbook_title}
                      </span>
                      <span className="group-practice-date">
                        <PracticeDate value={item.starts_at} />
                        <span aria-hidden="true">–</span>
                        <PracticeDate value={item.ends_at} />
                      </span>
                    </div>
                    <InterfaceIcon
                      name="arrowRight"
                      size={16}
                      className="practice-group-arrow"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="practice-state" role="status">
              등록된 그룹 연습이 없습니다.
            </p>
          )}
          <ProblemsPager
            page={page}
            pageSize={pageSize}
            count={query.data.items.length}
            total={query.data.total}
            onPageChange={(nextPage) => {
              const next = new URLSearchParams({ tab: 'practice' });
              if (nextPage > 0) next.set('practice_page', String(nextPage + 1));
              setSearch(next);
            }}
          />
        </>
      )}
    </>
  );
}

function PracticeDetail({
  id,
  group,
  token,
}: {
  id: string;
  group: Group;
  token: string;
}) {
  const [search, setSearch] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const { confirm, dialog } = useConfirmation();
  const client = useQueryClient();
  const key = practiceQueryKey(token, group.id);
  const query = useQuery({
    queryKey: [...key, 'detail', id],
    queryFn: ({ signal }) => getGroupPractice(token, group.id, id, signal),
    refetchInterval: (current) =>
      current.state.data && current.state.data.state !== 'ended'
        ? 15_000
        : false,
  });
  const removal = useMutation({
    mutationFn: () => deleteGroupPractice(token, group.id, id),
    onSuccess: () => {
      const next = new URLSearchParams(search);
      next.delete('practice_id');
      setSearch(next, { replace: true });
      void client.invalidateQueries({ queryKey: key });
    },
  });

  async function removePractice(item: GroupPracticeSummary) {
    if (
      await confirm(`‘${item.name}’ 연습을 삭제할까요?`, {
        title: '그룹 연습 삭제',
      })
    )
      removal.mutate();
  }

  const back = (
    <Link className="practice-back" to={practiceView(group.id, search)}>
      <InterfaceIcon name="arrowLeft" size={15} /> 연습 목록
    </Link>
  );
  if (query.isPending)
    return <ProblemsLoading>연습을 불러오는 중입니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <>
        <header className="practice-section-heading">{back}</header>
        <ProblemsError
          error={query.error}
          message="연습을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      </>
    );

  const item = query.data;
  return (
    <>
      <div className="group-practice-detail">
        <div className="group-practice-detail-main">
          {back}
          <div className="practice-group-title">
            <h2>{item.name}</h2>
            <StateBadge state={item.state} />
          </div>
          <p className="practice-post-meta">{item.workbook_title}</p>
          <dl className="group-practice-times">
            <div>
              <dt>시작</dt>
              <dd>
                <PracticeDate value={item.starts_at} />
              </dd>
            </div>
            <div>
              <dt>종료</dt>
              <dd>
                <PracticeDate value={item.ends_at} />
              </dd>
            </div>
          </dl>
          <p className="practice-muted">표시 시간대 {localTimeZone}</p>
        </div>
        <div className="practice-toolbar group-practice-actions">
          <Link
            className="practice-button practice-button--compact practice-button--primary"
            to={workbookPath(item.workbook_id)}
          >
            {item.state === 'running' ? '문제 풀기' : '문제셋 보기'}
          </Link>
          {item.can_manage && (
            <>
              <button
                className="practice-button practice-button--compact"
                type="button"
                onClick={() => setEditing(true)}
                disabled={removal.isPending}
              >
                편집
              </button>
              <button
                className="practice-button practice-button--compact practice-button--danger"
                type="button"
                onClick={() => void removePractice(item)}
                disabled={removal.isPending}
              >
                삭제
              </button>
            </>
          )}
        </div>
      </div>
      {dialog}
      {removal.isError && (
        <ProblemsError
          error={removal.error}
          message="연습을 삭제하지 못했습니다"
        />
      )}
      {editing && (
        <PracticeForm
          group={group}
          token={token}
          practice={item}
          onClose={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      )}
      <header className="practice-section-heading group-practice-standings-heading">
        <h3>연습 순위</h3>
        {item.state !== 'scheduled' && (
          <button
            type="button"
            className="practice-button practice-button--compact"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <InterfaceIcon name="refresh" size={15} /> 새로 고침
          </button>
        )}
      </header>
      {item.state === 'scheduled' ? (
        <p className="practice-state" role="status">
          연습이 시작되면 순위가 집계됩니다.
        </p>
      ) : (
        <PracticeStandings name={item.name} progress={item.progress} />
      )}
    </>
  );
}

function PracticeStandings({
  name,
  progress,
}: {
  name: string;
  progress: GroupProgressData;
}) {
  if (!progress.items.length)
    return (
      <p className="practice-state" role="status">
        표시할 멤버가 없습니다.
      </p>
    );
  let rank = 0;
  const ranked = [];
  for (const [index, item] of progress.items.entries()) {
    const previous = progress.items[index - 1];
    if (
      !previous ||
      previous.solved_count !== item.solved_count ||
      previous.attempted_count !== item.attempted_count
    ) {
      rank = index + 1;
    }
    ranked.push({ ...item, rank });
  }
  return (
    <div className="practice-table-scroll group-practice-standings">
      <table className="practice-table" role="table">
        <caption className="sr-only">{name} 연습 순위</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col">순위</th>
            <th scope="col">멤버</th>
            <th scope="col">시도</th>
            <th scope="col">정답</th>
            <th scope="col">최근 제출</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {ranked.map((item) => (
            <tr key={item.handle} role="row">
              <td role="cell">{item.rank}</td>
              <td role="cell">
                <AccountHandle user={item} handle={item.handle}>
                  @{item.handle}
                </AccountHandle>
              </td>
              <td role="cell">
                <small
                  className="group-practice-mobile-label"
                  aria-hidden="true"
                >
                  시도
                </small>
                {item.attempted_count} / {progress.problem_count}
              </td>
              <td role="cell">
                <small
                  className="group-practice-mobile-label"
                  aria-hidden="true"
                >
                  정답
                </small>
                <strong>{item.solved_count}</strong> / {progress.problem_count}
              </td>
              <td role="cell">
                <small
                  className="group-practice-mobile-label"
                  aria-hidden="true"
                >
                  최근 제출
                </small>
                {item.last_activity_at ? (
                  <PracticeDate value={item.last_activity_at} />
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function localDateValue(date: Date) {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function utcInputValue(value: string, initial?: string) {
  if (initial && value === localDateValue(new Date(initial))) return initial;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && localDateValue(date) === value
    ? date.toISOString()
    : '';
}

function PracticeForm({
  group,
  token,
  practice,
  onClose,
  onSaved,
}: {
  group: Group;
  token: string;
  practice?: GroupPracticeDetail;
  onClose: () => void;
  onSaved: (item: GroupPracticeDetail) => void;
}) {
  const client = useQueryClient();
  const formId = useId();
  const [name, setName] = useState(practice?.name ?? '');
  const [workbookId, setWorkbookId] = useState(
    practice?.workbook_id ?? group.workbooks[0]?.id ?? '',
  );
  const [times, setTimes] = useState(() => {
    const interval = 15 * 60 * 1000;
    const roundedStart = (Math.floor(Date.now() / interval) + 1) * interval;
    const starts = practice
      ? new Date(practice.starts_at)
      : new Date(roundedStart);
    const ends = practice
      ? new Date(practice.ends_at)
      : new Date(roundedStart + 60 * 60 * 1000);
    return { starts: localDateValue(starts), ends: localDateValue(ends) };
  });
  const startsAt = utcInputValue(times.starts, practice?.starts_at);
  const endsAt = utcInputValue(times.ends, practice?.ends_at);
  const invalidDate = Boolean(
    (times.starts && !startsAt) || (times.ends && !endsAt),
  );
  const wrongOrder = Boolean(
    startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt),
  );
  const save = useMutation({
    mutationFn: (input: GroupPracticeInput) =>
      saveGroupPractice(token, group.id, input, practice?.id),
    onSuccess: (item) => {
      const key = practiceQueryKey(token, group.id);
      client.setQueryData([...key, 'detail', item.id], item);
      void client.invalidateQueries({ queryKey: [...key, 'list'] });
      onSaved(item);
    },
  });
  const canSave = Boolean(
    name.trim() &&
    workbookId &&
    startsAt &&
    endsAt &&
    !wrongOrder &&
    !save.isPending,
  );
  return (
    <ModalDialog
      size="md"
      title={practice ? '그룹 연습 편집' : '그룹 연습 만들기'}
      onClose={save.isPending ? undefined : onClose}
      closeOnBackdrop={!save.isPending}
      footer={
        <>
          <ModalButton onClick={onClose} disabled={save.isPending}>
            취소
          </ModalButton>
          <ModalButton
            type="submit"
            form={formId}
            tone="primary"
            disabled={!canSave}
          >
            {save.isPending ? '저장 중' : practice ? '저장' : '만들기'}
          </ModalButton>
        </>
      }
    >
      <form
        id={formId}
        className="group-practice-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave)
            save.mutate({
              name: name.trim(),
              workbook_id: workbookId,
              starts_at: startsAt,
              ends_at: endsAt,
            });
        }}
      >
        <label className="practice-field">
          연습 이름
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
            disabled={save.isPending}
          />
        </label>
        <label className="practice-field">
          문제셋
          <select
            value={workbookId}
            onChange={(event) => setWorkbookId(event.target.value)}
            required
            disabled={save.isPending}
          >
            {group.workbooks.map(({ id, title }) => (
              <option value={id} key={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <div className="group-practice-form-times">
          <label className="practice-field">
            시작 시각
            <input
              type="datetime-local"
              value={times.starts}
              onChange={(event) =>
                setTimes((current) => ({
                  ...current,
                  starts: event.target.value,
                }))
              }
              required
              disabled={save.isPending}
            />
          </label>
          <label className="practice-field">
            종료 시각
            <input
              type="datetime-local"
              value={times.ends}
              onChange={(event) =>
                setTimes((current) => ({
                  ...current,
                  ends: event.target.value,
                }))
              }
              required
              disabled={save.isPending}
            />
          </label>
        </div>
        <p className="practice-muted">입력 시간대 {localTimeZone}</p>
        {invalidDate && (
          <p className="group-practice-form-error" role="alert">
            선택한 시간대에 존재하는 시각을 입력해 주세요.
          </p>
        )}
        {wrongOrder && (
          <p className="group-practice-form-error" role="alert">
            종료 시각을 시작 시각 이후로 입력해 주세요.
          </p>
        )}
        {save.isError && (
          <ProblemsError
            error={save.error}
            message="연습을 저장하지 못했습니다"
          />
        )}
      </form>
    </ModalDialog>
  );
}
