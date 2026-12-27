import ProfileAvatar from '@/components/common/ProfileAvatar';
import SubmissionTime from '@/components/problem/SubmissionTime';
import AccountHandle from '@/components/common/AccountHandle';
import './PracticeComposer.css';
import { CollectionCard } from '@/components/problem/CollectionCard';
import { MailPlus, Users, LockKeyhole, Globe2, BookOpen } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { problemsLoginUrl } from '@/auth/session';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  canManageGroup,
  cancelGroupInvitation,
  deleteGroup,
  getGroup,
  getGroupInvitations,
  groupLimits,
  groupPath,
  groupRoleLabels,
  groupsPath,
  groupVisibilityLabels,
  inviteGroupMember,
  joinGroup,
  listGroups,
  removeGroupMember,
  respondToGroupInvitation,
  saveGroup,
  setGroupMemberRole,
  transferGroup,
  type GroupCounts as AccountGroupCounts,
  type Group,
  type GroupInvitation,
  type GroupMember,
  type GroupScope,
  type GroupSummary,
  type GroupVisibility,
} from '@/domains/practice/groups';
import GroupWorkbookCopy from './GroupWorkbookCopy';
import {
  workbookPath,
  workbooksPath,
  type Workbook,
} from '@/domains/practice/workbooks';
import PageNotice from '@/shared/ui/PageNotice';
import useConfirmation from '@/shared/ui/useConfirmation';
import { GroupBoard, GroupProgress } from './GroupActivities';
import GroupPractice from './GroupPractice';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
  type ProblemsAccess,
} from './parts';
import './Groups.css';

const pageSize = 20;
const groupQueryKey = ['practice', 'groups'] as const;
const groupScopes = [
  { value: 'mine', label: '내 그룹' },
  { value: 'public', label: '공개 그룹' },
] as const;
const groupTabs = [
  { value: 'workbooks', label: '문제셋' },
  { value: 'practice', label: '연습' },
  { value: 'progress', label: '진행 현황' },
  { value: 'board', label: '게시판' },
  { value: 'members', label: '멤버' },
  { value: 'settings', label: '설정' },
] as const;

export function GroupsIndex({
  access,
  counts,
}: {
  access: ProblemsAccess;
  counts?: AccountGroupCounts;
}) {
  const [search] = useSearchParams();
  // Existing invitation emails link to ?scope=invitations.
  const scope = search.get('scope') === 'public' ? 'public' : 'mine';

  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <h1>그룹</h1>
        <Link
          className="practice-button practice-button--primary"
          to={groupsPath + '/new'}
        >
          그룹 만들기
        </Link>
      </header>
      <section className="practice-card practice-group-pane collection-page">
        <nav className="practice-inner-nav" aria-label="그룹 목록">
          {groupScopes.map(({ value, label }) => (
            <Link
              key={value}
              to={value === 'mine' ? groupsPath : `${groupsPath}?scope=public`}
              aria-current={scope === value ? 'page' : undefined}
            >
              {label}
              {counts && value === 'mine' && (
                <span className="group-nav-count">{counts.mine}</span>
              )}
            </Link>
          ))}
        </nav>
        {scope === 'public' ? (
          <GroupRows key="public" scope="public" token={access.token} />
        ) : (
          <ProblemsGate access={access} action="내 그룹 보기">
            {(token) => (
              <>
                <InvitationRows token={token} />
                <GroupRows key="mine" scope="mine" token={token} />
              </>
            )}
          </ProblemsGate>
        )}
      </section>
    </>
  );
}

function GroupRows({ scope, token }: { scope: GroupScope; token?: string }) {
  const [page, setPage] = useState(0);
  const [keyword, setKeyword] = useState('');
  const query = useQuery({
    queryKey: [
      ...groupQueryKey,
      scope,
      tokenQueryIdentity(token),
      keyword,
      page,
    ],
    queryFn: ({ signal }) =>
      listGroups(signal, {
        scope,
        keyword,
        offset: page * pageSize,
        limit: pageSize,
        token,
      }),
  });

  return (
    <>
      <header className="practice-section-heading practice-group-list-heading">
        <div className="practice-heading-group">
          <h2>{scope === 'mine' ? '내 그룹' : '공개 그룹'}</h2>
          {query.data && (
            <span className="practice-count">
              {query.data.total.toLocaleString('ko-KR')}개
            </span>
          )}
        </div>
        <ProblemsSearch
          label="그룹 이름 검색"
          onSearch={(value) => {
            setKeyword(value);
            setPage(0);
          }}
        />
      </header>
      {query.isPending ? (
        <ProblemsLoading>그룹을 불러오는 중입니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="그룹 목록을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length > 0 ? (
            <ul className="collection-grid">
              {query.data.items.map((group) => (
                <GroupRow key={group.id} group={group} />
              ))}
            </ul>
          ) : (
            <p className="practice-state" role="status">
              {keyword
                ? '검색 조건에 맞는 그룹이 없습니다.'
                : scope === 'mine'
                  ? '가입한 그룹이 없습니다.'
                  : '공개된 그룹이 없습니다.'}
            </p>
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

function GroupBadge({ group }: { group: GroupSummary }) {
  return (
    <span
      className="practice-chip practice-group-badge"
      data-visibility={group.visibility}
    >
      {groupVisibilityLabels[group.visibility]}
    </span>
  );
}

function GroupCounts({ group }: { group: GroupSummary }) {
  return (
    <div className="practice-group-counts">
      <span>
        <InterfaceIcon name="people" size={15} /> 멤버{' '}
        <strong>{group.member_count.toLocaleString('ko-KR')}</strong>명
      </span>
      <span>
        <InterfaceIcon name="list" size={15} /> 문제셋{' '}
        <strong>{group.workbook_count.toLocaleString('ko-KR')}</strong>개
      </span>
    </div>
  );
}

function GroupRow({ group }: { group: GroupSummary }) {
  const Icon = group.visibility === 'public' ? Globe2 : LockKeyhole;
  return (
    <CollectionCard
      group
      to={groupPath(group.id)}
      title={group.name}
      description={group.description}
      label={
        <>
          <Icon size={15} />
          {groupVisibilityLabels[group.visibility]}
        </>
      }
      byline={
        <>
          <span>
            그룹장{' '}
            <AccountHandle user={group} handle={group.owner_handle}>
              @{group.owner_handle}
            </AccountHandle>
          </span>
          {group.role && <span>{groupRoleLabels[group.role]}</span>}
        </>
      }
    >
      <span>
        <Users size={16} />
        멤버 {group.member_count.toLocaleString('ko-KR')}명
      </span>
      <span>
        <BookOpen size={16} />
        문제셋 {group.workbook_count.toLocaleString('ko-KR')}개
      </span>
    </CollectionCard>
  );
}

function InvitationRows({ token }: { token: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const query = useQuery({
    queryKey: [...groupQueryKey, 'invitations', tokenQueryIdentity(token)],
    queryFn: ({ signal }) => getGroupInvitations(token, signal),
    refetchInterval: 60_000,
  });
  const response = useMutation({
    mutationFn: ({
      invitation,
      decision,
    }: {
      invitation: GroupInvitation;
      decision: 'accept' | 'decline';
    }) => respondToGroupInvitation(token, invitation.id, decision),
    onSuccess: (result, request) => {
      void client.invalidateQueries({ queryKey: groupQueryKey });
      if (result.status === 'accepted') {
        navigate(groupPath(result.group_id));
      } else {
        setStatus(`${request.invitation.group_name} 그룹 초대를 거절했습니다.`);
      }
    },
  });

  if (query.isPending)
    return <ProblemsLoading>받은 초대를 불러오는 중입니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <ProblemsError
        error={query.error}
        message="받은 초대를 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <>
      {status && (
        <div className="practice-group-notice">
          <PageNotice status="ready" message={status} />
        </div>
      )}
      {response.isError && (
        <ProblemsError
          error={response.error}
          message="초대에 응답하지 못했습니다"
        />
      )}
      {query.data.items.length > 0 && (
        <section className="practice-group-inbox" aria-label="받은 초대">
          <h2>
            받은 초대{' '}
            <span className="group-nav-count is-invited">
              {query.data.items.length}
            </span>
          </h2>
          <ul className="practice-group-rows">
            {query.data.items.map((invitation) => (
              <li className="practice-group-action-row" key={invitation.id}>
                <div className="practice-group-row-body">
                  <strong>{invitation.group_name}</strong>
                  <span className="practice-post-meta">
                    <AccountHandle
                      user={invitation}
                      handle={invitation.inviter_handle}
                    >
                      @{invitation.inviter_handle}
                    </AccountHandle>{' '}
                    님의 초대 <ProblemsDate value={invitation.created_at} />
                  </span>
                </div>
                <div className="practice-toolbar">
                  <button
                    type="button"
                    className="practice-button practice-button--compact"
                    disabled={response.isPending}
                    onClick={() =>
                      response.mutate({ invitation, decision: 'decline' })
                    }
                  >
                    거절
                  </button>
                  <button
                    type="button"
                    className="practice-button practice-button--primary practice-button--compact"
                    disabled={response.isPending}
                    onClick={() =>
                      response.mutate({ invitation, decision: 'accept' })
                    }
                  >
                    수락
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function GroupCreate({ access }: { access: ProblemsAccess }) {
  return (
    <>
      <header className="practice-page-heading">
        <GroupsBack />
        <h1>그룹 만들기</h1>
      </header>
      <section className="practice-card practice-group-form-card">
        <ProblemsGate access={access} action="그룹 만들기">
          {(token) => (
            <GroupForm key={tokenQueryIdentity(token)} token={token} />
          )}
        </ProblemsGate>
      </section>
    </>
  );
}

function GroupsBack() {
  return (
    <Link to={groupsPath} className="practice-back">
      <InterfaceIcon name="arrowLeft" size={15} /> 그룹 목록
    </Link>
  );
}

function GroupForm({
  token,
  group,
  onDelete,
  deleting,
}: {
  token: string;
  group?: Group;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [visibility, setVisibility] = useState<GroupVisibility>(
    group?.visibility ?? 'private',
  );
  const update = useMutation({
    mutationFn: () =>
      saveGroup(
        token,
        { name: name.trim(), description: description.trim(), visibility },
        group?.id,
      ),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: groupQueryKey });
      void client.invalidateQueries({ queryKey: ['practice', 'workbooks'] });
      if (!group) navigate(groupPath(result.id), { replace: true });
    },
  });
  return (
    <form
      className="practice-form practice-composer group-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !update.isPending && !deleting) update.mutate();
      }}
    >
      <div className="group-editor-fields">
        <div className="group-editor-info">
          <label className="practice-field">
            그룹 이름
            <input
              value={name}
              placeholder="그룹 이름을 입력하세요"
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={groupLimits.name}
              disabled={update.isPending}
            />
          </label>
          <label className="practice-field">
            <span>
              그룹 소개 <span className="practice-muted">(선택)</span>
            </span>
            <textarea
              value={description}
              placeholder="어떤 그룹인지 간단히 소개해 주세요"
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              maxLength={groupLimits.description}
              disabled={update.isPending}
            />
          </label>
        </div>
        <fieldset className="group-access" disabled={update.isPending}>
          <legend>공개 범위</legend>
          {(['private', 'public'] as const).map((mode) => {
            const Icon = mode === 'private' ? LockKeyhole : Globe2;
            return (
              <label key={mode} className="group-access-choice">
                <Icon size={20} aria-hidden="true" />
                <span>
                  <strong>{groupVisibilityLabels[mode]}</strong>
                  <small>
                    {mode === 'private'
                      ? '초대를 수락한 사람만 가입할 수 있어요.'
                      : '누구나 그룹을 찾아 가입할 수 있어요.'}
                  </small>
                </span>
                <input
                  type="radio"
                  name="visibility"
                  value={mode}
                  checked={visibility === mode}
                  onChange={() => setVisibility(mode)}
                />
              </label>
            );
          })}
        </fieldset>
      </div>
      {update.isError && (
        <ProblemsError
          error={update.error}
          message="그룹을 저장하지 못했습니다"
        />
      )}
      {update.isSuccess && group && (
        <PageNotice status="ready" message="그룹 설정을 저장했습니다." />
      )}
      <div className="practice-toolbar group-settings-actions">
        {group && onDelete && (
          <button
            type="button"
            className="practice-button practice-button--danger"
            disabled={deleting || update.isPending}
            onClick={onDelete}
          >
            그룹 삭제
          </button>
        )}
        {!group && (
          <Link className="practice-button" to={groupsPath}>
            취소
          </Link>
        )}
        <button
          type="submit"
          className="practice-button practice-button--primary"
          disabled={!name.trim() || update.isPending || deleting}
        >
          {update.isPending ? '저장 중' : group ? '설정 저장' : '그룹 만들기'}
        </button>
      </div>
    </form>
  );
}

export function GroupDetail({ access }: { access: ProblemsAccess }) {
  const { groupId = '' } = useParams();
  const query = useQuery({
    queryKey: [
      ...groupQueryKey,
      'detail',
      tokenQueryIdentity(access.token),
      groupId,
    ],
    queryFn: ({ signal }) => getGroup(groupId, signal, access.token),
    enabled: !access.pending,
  });
  if (query.isPending)
    return <ProblemsLoading>그룹을 불러오는 중입니다.</ProblemsLoading>;
  if (query.isError) {
    return (
      <>
        <GroupsBack />
        <ProblemsError
          error={query.error}
          message="그룹을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }
  return (
    <GroupContent
      key={groupId + ':' + tokenQueryIdentity(access.token)}
      group={query.data}
      access={access}
    />
  );
}

function GroupContent({
  group,
  access,
}: {
  group: Group;
  access: ProblemsAccess;
}) {
  const token = access.token;
  const client = useQueryClient();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirmation();
  const [search] = useSearchParams();
  const path = groupPath(group.id);
  const owner = group.role === 'owner';
  const tabs = groupTabs.filter(
    ({ value }) =>
      value === 'workbooks' ||
      (value === 'settings' ? owner : Boolean(group.role)),
  );
  const tab =
    tabs.find(({ value }) => value === search.get('tab'))?.value ?? 'workbooks';
  const actions = useMutation({
    mutationFn: async (action: 'join' | 'leave' | 'delete') => {
      if (!token) return;
      if (action === 'join') await joinGroup(token, group.id);
      if (action === 'leave') await removeGroupMember(token, group.id, 'me');
      if (action === 'delete') await deleteGroup(token, group.id);
    },
    onSuccess: (_, action) => {
      void client.invalidateQueries({ queryKey: groupQueryKey });
      void client.invalidateQueries({ queryKey: ['practice', 'workbooks'] });
      void client.invalidateQueries({ queryKey: ['practice', 'overview'] });
      if (action !== 'join')
        navigate(`${groupsPath}?scope=mine`, { replace: true });
    },
  });

  async function leaveGroup() {
    if (
      await confirm(`${group.name} 그룹에서 탈퇴할까요?`, {
        title: '그룹 탈퇴',
        confirmLabel: '탈퇴',
      })
    )
      actions.mutate('leave');
  }

  async function requestDeletion() {
    if (
      await confirm(
        '‘' +
          group.name +
          '’ 그룹을 삭제할까요? 멤버와 게시판은 복구할 수 없습니다. 그룹 문제셋은 작성자의 비공개 문제셋으로 남습니다.',
        { title: '그룹 삭제', confirmLabel: '그룹 삭제' },
      )
    )
      actions.mutate('delete');
  }

  return (
    <>
      <section className="practice-card practice-group-hero">
        <header className="practice-group-hero-heading">
          <GroupsBack />
          <div className="practice-group-title">
            <h1>{group.name}</h1>
            <GroupBadge group={group} />
          </div>
          {group.description && (
            <p className="practice-user-text practice-group-hero-copy">
              {group.description}
            </p>
          )}
          <div className="practice-group-hero-meta">
            <span>
              그룹장{' '}
              <AccountHandle user={group} handle={group.owner_handle}>
                @{group.owner_handle}
              </AccountHandle>
            </span>
            <GroupCounts group={group} />
          </div>
        </header>
        {!group.role &&
          group.visibility === 'public' &&
          (token && access.profile?.handle ? (
            <button
              type="button"
              className="practice-button practice-button--primary"
              disabled={actions.isPending}
              onClick={() => actions.mutate('join')}
            >
              {actions.isPending ? '가입 중' : '그룹 가입'}
            </button>
          ) : (
            <LinkOrLogin token={token} path={path} />
          ))}
        {group.role && !owner && token && (
          <button
            type="button"
            className="practice-button"
            disabled={actions.isPending}
            onClick={() => void leaveGroup()}
          >
            그룹 탈퇴
          </button>
        )}
      </section>
      {dialog}
      {actions.isError && (
        <ProblemsError
          error={actions.error}
          message="그룹 요청을 처리하지 못했습니다"
        />
      )}
      <section className="practice-card practice-group-pane">
        {tabs.length > 1 && (
          <nav className="practice-inner-nav group-tabs" aria-label="그룹 메뉴">
            {tabs.map(({ value, label }) => (
              <Link
                key={value}
                to={value === 'workbooks' ? path : `${path}?tab=${value}`}
                aria-current={tab === value ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {tab === 'workbooks' && (
          <GroupWorkbooks key={group.id} group={group} token={token} />
        )}
        {tab === 'practice' && token && (
          <GroupPractice group={group} token={token} />
        )}
        {tab === 'progress' && token && (
          <GroupProgress group={group} token={token} />
        )}
        {tab === 'board' && token && <GroupBoard group={group} token={token} />}
        {tab === 'members' && token && (
          <GroupMembers group={group} token={token} />
        )}
        {tab === 'settings' && token && owner && (
          <div>
            <header className="practice-section-heading">
              <h2>그룹 설정</h2>
            </header>
            <GroupForm
              key={group.id}
              group={group}
              token={token}
              onDelete={() => void requestDeletion()}
              deleting={actions.isPending}
            />
          </div>
        )}
      </section>
    </>
  );
}

function LinkOrLogin({ token, path }: { token?: string; path: string }) {
  return token ? (
    <Link
      className="practice-button practice-button--primary"
      to={'/problems/account?next=' + encodeURIComponent(path)}
    >
      아이디 등록 후 가입
    </Link>
  ) : (
    <a
      className="practice-button practice-button--primary"
      href={problemsLoginUrl(path)}
    >
      로그인하고 가입
    </a>
  );
}

function GroupWorkbooks({ group, token }: { group: Group; token?: string }) {
  const [copy, setCopy] = useState<Workbook | 'import'>();
  const manage = token && canManageGroup(group.role);
  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>그룹 문제셋</h2>
          <span className="practice-count">
            {group.workbooks.length.toLocaleString('ko-KR')}개
          </span>
        </div>
        {manage && (
          <div className="practice-toolbar">
            <button
              type="button"
              className="practice-button practice-button--compact"
              onClick={() => setCopy('import')}
            >
              공개 문제셋 가져오기
            </button>
            <Link
              className="practice-button practice-button--primary practice-button--compact"
              to={
                workbooksPath + '/new?group_id=' + encodeURIComponent(group.id)
              }
            >
              문제셋 만들기
            </Link>
          </div>
        )}
      </header>
      {manage && token && copy && (
        <GroupWorkbookCopy
          token={token}
          group={group}
          source={copy}
          onClose={() => setCopy(undefined)}
        />
      )}
      {group.workbooks.length ? (
        <ul className="practice-group-rows">
          {group.workbooks.map((workbook) => (
            <li className="group-workbook-row" key={workbook.id}>
              <Link
                className="practice-group-list-link"
                to={workbookPath(workbook.id)}
              >
                <div className="practice-group-row-body">
                  <div className="practice-group-title">
                    <strong>{workbook.title}</strong>
                    <span
                      className="practice-chip"
                      data-visibility={workbook.visibility}
                    >
                      {workbook.visibility === 'private' ? '그룹 전용' : '공개'}
                    </span>
                  </div>
                  {workbook.description && (
                    <p className="practice-group-description">
                      {workbook.description}
                    </p>
                  )}
                </div>
                <span className="practice-group-workbook-count">
                  {workbook.my_progress && workbook.problem_count > 0 ? (
                    <span className="group-workbook-progress">
                      <span>
                        내 해결{' '}
                        <strong>
                          {workbook.my_progress.solved_count} /{' '}
                          {workbook.problem_count}
                        </strong>{' '}
                        {Math.floor(
                          (100 * workbook.my_progress.solved_count) /
                            workbook.problem_count,
                        )}
                        %
                      </span>
                      <progress
                        aria-label={workbook.title + ' 풀이 진행률'}
                        max={workbook.problem_count}
                        value={workbook.my_progress.solved_count}
                      />
                    </span>
                  ) : (
                    <>
                      문제 <strong>{workbook.problem_count}</strong>개
                    </>
                  )}
                </span>
                <InterfaceIcon
                  name="arrowRight"
                  size={16}
                  className="practice-group-arrow"
                />
              </Link>
              {manage && (
                <button
                  type="button"
                  className="practice-button practice-button--compact"
                  aria-label={workbook.title + ' 내보내기'}
                  onClick={() => setCopy(workbook)}
                >
                  내보내기
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="practice-state" role="status">
          볼 수 있는 그룹 문제셋이 없습니다.
        </p>
      )}
    </>
  );
}

function GroupMembers({ group, token }: { group: Group; token: string }) {
  const client = useQueryClient();
  const { confirm, dialog } = useConfirmation();
  const [identifier, setIdentifier] = useState('');
  const owner = group.role === 'owner';
  const manage = canManageGroup(group.role);
  const membership = useMutation({
    mutationFn: async ({
      handle,
      role,
    }: {
      handle: string;
      role?: 'admin' | 'member' | 'owner';
    }) => {
      if (role === 'owner') await transferGroup(token, group.id, handle);
      else if (role) await setGroupMemberRole(token, group.id, handle, role);
      else await removeGroupMember(token, group.id, handle);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: groupQueryKey });
    },
  });
  const invitation = useMutation({
    mutationFn: (value: string) => inviteGroupMember(token, group.id, value),
    onSuccess: () => {
      setIdentifier('');
      void client.invalidateQueries({
        queryKey: [
          ...groupQueryKey,
          'detail',
          tokenQueryIdentity(token),
          group.id,
        ],
      });
    },
  });

  async function delegate(handle: string) {
    if (
      await confirm(
        `@${handle} 님에게 그룹장을 위임할까요? 위임하면 나는 일반 멤버가 되며 그룹을 관리하거나 삭제할 수 없습니다.`,
        {
          title: '그룹장 위임',
          confirmLabel: '위임하기',
        },
      )
    )
      membership.mutate({ handle, role: 'owner' });
  }

  async function removeMember(handle: string) {
    if (
      await confirm(`@${handle} 님을 그룹에서 내보낼까요?`, {
        title: '멤버 내보내기',
        confirmLabel: '내보내기',
      })
    )
      membership.mutate({ handle });
  }

  async function changeRole(member: GroupMember) {
    const role = member.role === 'admin' ? 'member' : 'admin';
    const label = role === 'admin' ? '관리자로 지정' : '관리자 해제';
    if (
      await confirm(
        `@${member.handle} 님의 역할을 ${groupRoleLabels[role]}로 바꿀까요?`,
        {
          title: label,
          confirmLabel: label,
          tone: 'primary',
        },
      )
    )
      membership.mutate({ handle: member.handle, role });
  }

  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2>멤버</h2>
          <span className="practice-count">
            {group.member_count.toLocaleString('ko-KR')}명
          </span>
        </div>
      </header>
      {dialog}
      {membership.isError && (
        <ProblemsError
          error={membership.error}
          message="멤버 변경을 저장하지 못했습니다"
        />
      )}
      <ul className="practice-group-rows">
        {group.members.map((member) => (
          <li className="practice-group-action-row" key={member.handle}>
            <div className="practice-group-row-body">
              <div className="practice-group-title">
                <strong>
                  <AccountHandle user={member} handle={member.handle}>
                    @{member.handle}
                  </AccountHandle>
                </strong>
                <span className="practice-chip">
                  {groupRoleLabels[member.role]}
                </span>
              </div>
              <span className="practice-post-meta">
                가입 <ProblemsDate value={member.joined_at} />
              </span>
            </div>
            <div className="practice-toolbar">
              {owner && member.role !== 'owner' && (
                <button
                  type="button"
                  className="practice-button practice-button--compact"
                  disabled={membership.isPending}
                  onClick={() => void changeRole(member)}
                >
                  {member.role === 'admin' ? '관리자 해제' : '관리자로 지정'}
                </button>
              )}
              {owner && member.role !== 'owner' && (
                <button
                  type="button"
                  className="practice-button practice-button--compact"
                  disabled={membership.isPending}
                  onClick={() => void delegate(member.handle)}
                >
                  그룹장 위임
                </button>
              )}
              {member.role !== 'owner' &&
                (owner || (manage && member.role === 'member')) && (
                  <button
                    type="button"
                    className="practice-button practice-button--compact"
                    disabled={membership.isPending}
                    onClick={() => void removeMember(member.handle)}
                  >
                    내보내기
                  </button>
                )}
            </div>
          </li>
        ))}
      </ul>
      {manage && (
        <form
          className="practice-form practice-group-invite"
          onSubmit={(event) => {
            event.preventDefault();
            if (identifier.trim() && !invitation.isPending)
              invitation.mutate(identifier.trim().replace(/^@(?=[^@]+$)/, ''));
          }}
        >
          <h3>
            <MailPlus size={18} aria-hidden />
            멤버 초대
          </h3>
          <div className="practice-group-invite-row">
            <label className="practice-field">
              <span className="sr-only">이메일 또는 아이디</span>
              <input
                placeholder="초대할 사람의 이메일 또는 아이디"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                maxLength={254}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={invitation.isPending}
              />
            </label>
            <button
              type="submit"
              className="practice-button practice-button--primary"
              disabled={!identifier.trim() || invitation.isPending}
            >
              {invitation.isPending ? '초대 중' : '초대 보내기'}
            </button>
          </div>
          {invitation.isError && (
            <ProblemsError
              error={invitation.error}
              message="초대를 보내지 못했습니다"
            />
          )}
          {invitation.isSuccess && (
            <PageNotice
              status="ready"
              message={
                invitation.data.mail_queued === false
                  ? '그룹 초대는 저장했지만 메일을 접수하지 못했습니다.'
                  : invitation.data.mail_queued === null
                    ? '이미 응답을 기다리는 초대가 있습니다.'
                    : `@${invitation.data.target_handle} 님에게 그룹 초대를 보냈습니다.`
              }
            />
          )}
        </form>
      )}
      {(manage || !!group.sent_invitations?.length) && (
        <SentInvitations
          group={group}
          token={token}
          onCancelled={() => invitation.reset()}
        />
      )}
    </>
  );
}

type OutgoingInvite = NonNullable<Group['sent_invitations']>[number];

function SentInvitations({
  group,
  token,
  onCancelled,
}: {
  group: Group;
  token: string;
  onCancelled: () => void;
}) {
  const { confirm, dialog } = useConfirmation();
  const client = useQueryClient();
  const [revoked, setRevoked] = useState<string[]>([]);
  const visible = (group.sent_invitations ?? []).filter(
    (entry) => !revoked.includes(entry.id),
  );
  const waiting = visible.filter((entry) => entry.status === 'pending');
  const history = visible.filter((entry) => entry.status !== 'pending');
  const cancel = useMutation({
    mutationFn: (id: string) => cancelGroupInvitation(token, group.id, id),
    onSuccess: (_, id) => {
      setRevoked((old) => [...old, id]);
      onCancelled();
    },
    onSettled: () =>
      client.invalidateQueries({
        queryKey: [
          ...groupQueryKey,
          'detail',
          tokenQueryIdentity(token),
          group.id,
        ],
      }),
  });
  async function requestCancel(item: OutgoingInvite) {
    if (
      await confirm(
        '@' +
          item.target_handle +
          ' 님의 초대를 취소할까요? 이미 보낸 메일은 남지만 이 초대는 더 이상 수락할 수 없습니다.',
        { title: '그룹 초대 취소', confirmLabel: '초대 취소' },
      )
    )
      cancel.mutate(item.id);
  }
  function list(entries: OutgoingInvite[]) {
    return (
      <ul className="sent-invitations-list">
        {entries.map((item) => (
          <li key={item.id}>
            <ProfileAvatar
              handle={item.target_handle}
              profile={item}
              className="invitation-avatar"
            />
            <div className="invitation-person">
              <strong>
                <AccountHandle
                  user={{
                    user_tier: item.target_tier,
                    user_tier_source: item.target_tier_source,
                  }}
                  handle={item.target_handle}
                >
                  @{item.target_handle}
                </AccountHandle>
              </strong>
              <div className="invitation-meta">
                <span>
                  <AccountHandle
                    user={{
                      user_tier: item.inviter_tier,
                      user_tier_source: item.inviter_tier_source,
                    }}
                    handle={item.inviter_handle}
                  >
                    @{item.inviter_handle}
                  </AccountHandle>{' '}
                  님이 초대
                </span>
                <SubmissionTime label="초대 시간" value={item.created_at} />
              </div>
            </div>
            <span className="invitation-state" data-status={item.status}>
              {
                { pending: '응답 대기', accepted: '수락', declined: '거절' }[
                  item.status
                ]
              }
            </span>
            {item.status === 'pending' && (
              <button
                type="button"
                className="practice-button practice-button--compact"
                aria-label={'@' + item.target_handle + ' 초대 취소'}
                disabled={cancel.isPending}
                onClick={() => void requestCancel(item)}
              >
                {cancel.isPending && cancel.variables === item.id
                  ? '취소 중'
                  : '초대 취소'}
              </button>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section className="sent-invitations" aria-label="보낸 초대">
      <h3>
        보낸 초대 <span>대기 {waiting.length}명</span>
      </h3>
      {dialog}
      {cancel.isError && (
        <ProblemsError
          error={cancel.error}
          message="초대를 취소하지 못했습니다"
        />
      )}
      {cancel.isSuccess && (
        <span role="status" className="sr-only">
          초대를 취소했습니다.
        </span>
      )}
      {waiting.length ? (
        list(waiting)
      ) : (
        <p className="practice-muted">응답을 기다리는 초대가 없습니다.</p>
      )}
      {!!history.length && (
        <details>
          <summary>응답 완료 {history.length}명</summary>
          {list(history)}
        </details>
      )}
    </section>
  );
}
