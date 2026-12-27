import { requestProblems, type AvatarFields } from './api';
import type { Workbook } from './workbooks';

export const groupsPath = '/problems/groups';
export const groupPath = (id: string) =>
  groupsPath + '/' + encodeURIComponent(id);

export const groupLimits = { name: 100, description: 2000 } as const;

export type GroupVisibility = 'public' | 'private';
export type GroupRole = 'owner' | 'admin' | 'member';
export type GroupScope = 'public' | 'mine';
export type GroupInput = {
  name: string;
  description: string;
  visibility: GroupVisibility;
};

export type GroupSummary = GroupInput & {
  id: string;
  owner_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  member_count: number;
  workbook_count: number;
  role: GroupRole | null;
  created_at: string;
  updated_at: string;
};

export type GroupMember = {
  handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  role: GroupRole;
  joined_at: string;
};

export type Group = GroupSummary & {
  members: GroupMember[];
  workbooks: Workbook[];
  sent_invitations?: (AvatarFields & {
    id: string;
    target_handle: string;
    target_tier?: string | null;
    target_tier_source?: 'solved.ac';
    inviter_handle: string;
    inviter_tier?: string | null;
    inviter_tier_source?: 'solved.ac';
    status: 'pending' | 'accepted' | 'declined';
    created_at: string;
  })[];
};

export type GroupInvitation = {
  id: string;
  group_id: string;
  group_name: string;
  inviter_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  created_at: string;
  status: 'pending';
};

export type GroupPost = {
  id: string;
  title: string;
  body: string;
  author_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  created_at: string;
  can_delete: boolean;
  can_edit?: boolean;
  edited_at?: string | null;
};

export type GroupComment = {
  id: string;
  author_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  body: string;
  created_at: string;
  can_delete: boolean;
};

export type GroupMemberProgress = {
  handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  attempted_count: number;
  solved_count: number;
  last_activity_at: string | null;
};

export type GroupProgressData = {
  problem_count: number;
  items: GroupMemberProgress[];
};

export type GroupPracticeInput = {
  workbook_id: string;
  name: string;
  starts_at: string;
  ends_at: string;
};

export type GroupPracticeState = 'scheduled' | 'running' | 'ended';

export type GroupPracticeSummary = GroupPracticeInput & {
  id: string;
  workbook_title: string;
  created_at: string;
  state: GroupPracticeState;
  can_manage: boolean;
};

export type GroupPracticeDetail = GroupPracticeSummary & {
  progress: GroupProgressData;
};

export function canManageGroup(role?: GroupRole | null) {
  return role === 'owner' || role === 'admin';
}

export const groupRoleLabels: Record<GroupRole, string> = {
  owner: '그룹장',
  admin: '관리자',
  member: '멤버',
};

export const groupVisibilityLabels: Record<GroupVisibility, string> = {
  public: '공개',
  private: '초대 전용',
};

const groupResource = (id: string) => '/groups/' + encodeURIComponent(id);
const inboxResource = '/groups/invitations';
const postResource = (id: string, postId: string) =>
  groupResource(id) + '/posts/' + encodeURIComponent(postId);
const practiceResource = (groupId: string, practiceId?: string) =>
  groupResource(groupId) +
  '/practices' +
  (practiceId ? '/' + encodeURIComponent(practiceId) : '');

export function listGroups(
  signal: AbortSignal,
  options: {
    scope: GroupScope;
    keyword: string;
    offset: number;
    limit: number;
    token?: string;
  },
) {
  const params = new URLSearchParams({
    scope: options.scope,
    offset: String(options.offset),
    limit: String(options.limit),
  });
  if (options.keyword) params.set('q', options.keyword);
  return requestProblems<{ items: GroupSummary[]; total: number }>(
    '/groups?' + params,
    { signal, token: options.token },
  );
}

export function getGroup(id: string, signal: AbortSignal, token?: string) {
  return requestProblems<Group>(groupResource(id), { signal, token });
}

export function saveGroup(token: string, input: GroupInput, id?: string) {
  return requestProblems<Group>(id ? groupResource(id) : '/groups', {
    method: id ? 'PUT' : 'POST',
    token,
    body: input,
  });
}

export function deleteGroup(token: string, id: string) {
  return requestProblems<void>(groupResource(id), { method: 'DELETE', token });
}

export function joinGroup(token: string, id: string) {
  return requestProblems<Group>(groupResource(id) + '/join', {
    method: 'POST',
    token,
  });
}

export type GroupCounts = { mine: number; invitations: number };

export function getGroupCounts(token: string, signal: AbortSignal) {
  return requestProblems<GroupCounts>('/groups/counts', { token, signal });
}

export function transferGroup(token: string, id: string, handle: string) {
  return requestProblems<Group>(
    groupResource(id) + '/members/' + encodeURIComponent(handle) + '/ownership',
    { method: 'PUT', token },
  );
}

export function removeGroupMember(token: string, id: string, handle: string) {
  return requestProblems<void>(
    groupResource(id) + '/members/' + encodeURIComponent(handle),
    { method: 'DELETE', token },
  );
}

export function setGroupMemberRole(
  token: string,
  id: string,
  handle: string,
  role: Exclude<GroupRole, 'owner'>,
) {
  return requestProblems<Group>(
    groupResource(id) + '/members/' + encodeURIComponent(handle) + '/role',
    { method: 'PUT', token, body: { role } },
  );
}

export function cancelGroupInvitation(
  token: string,
  group: string,
  id: string,
) {
  return requestProblems<void>(
    groupResource(group) + '/invitations/' + encodeURIComponent(id),
    {
      method: 'DELETE',
      token,
    },
  );
}

export function inviteGroupMember(
  token: string,
  id: string,
  identifier: string,
) {
  return requestProblems<{
    id: string;
    target_handle: string;
    status: 'pending';
    mail_queued?: boolean | null;
  }>(groupResource(id) + '/invitations', {
    method: 'POST',
    token,
    body: { identifier },
  });
}

export function getGroupInvitations(token: string, signal: AbortSignal) {
  return requestProblems<{ items: GroupInvitation[] }>(inboxResource, {
    signal,
    token,
  });
}

export function respondToGroupInvitation(
  token: string,
  id: string,
  decision: 'accept' | 'decline',
) {
  return requestProblems<{ group_id: string; status: 'accepted' | 'declined' }>(
    inboxResource + '/' + encodeURIComponent(id),
    { method: 'POST', token, body: { decision } },
  );
}

export function listGroupPosts(
  token: string,
  id: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
) {
  const query = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  return requestProblems<{ items: GroupPost[]; total: number }>(
    groupResource(id) + '/posts?' + query,
    { signal, token },
  );
}

export function createGroupPost(
  token: string,
  id: string,
  title: string,
  body: string,
) {
  return requestProblems<GroupPost>(groupResource(id) + '/posts', {
    method: 'POST',
    token,
    body: { title, body },
  });
}

export function deleteGroupPost(token: string, id: string, postId: string) {
  return requestProblems<void>(postResource(id, postId), {
    method: 'DELETE',
    token,
  });
}

export function updateGroupPost(
  token: string,
  id: string,
  postId: string,
  title: string,
  body: string,
) {
  return requestProblems<GroupPost>(postResource(id, postId), {
    method: 'PUT',
    token,
    body: { title, body },
  });
}

export function listGroupComments(
  token: string,
  id: string,
  postId: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
) {
  const query = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  return requestProblems<{ items: GroupComment[]; total: number }>(
    postResource(id, postId) + '/comments?' + query,
    { token, signal },
  );
}

export function createGroupComment(
  token: string,
  id: string,
  postId: string,
  body: string,
) {
  return requestProblems<GroupComment>(postResource(id, postId) + '/comments', {
    method: 'POST',
    token,
    body: { body },
  });
}

export function deleteGroupComment(
  token: string,
  id: string,
  postId: string,
  commentId: string,
) {
  return requestProblems<void>(
    postResource(id, postId) + '/comments/' + encodeURIComponent(commentId),
    {
      method: 'DELETE',
      token,
    },
  );
}

export function getGroupWorkbookProgress(
  token: string,
  id: string,
  workbookId: string,
  signal: AbortSignal,
) {
  return requestProblems<GroupProgressData>(
    `${groupResource(id)}/workbooks/${encodeURIComponent(workbookId)}/progress`,
    { signal, token },
  );
}

export function listGroupPractices(
  token: string,
  groupId: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
) {
  const query = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  return requestProblems<{ items: GroupPracticeSummary[]; total: number }>(
    practiceResource(groupId) + '?' + query,
    { token, signal },
  );
}

export function getGroupPractice(
  token: string,
  groupId: string,
  practiceId: string,
  signal: AbortSignal,
) {
  return requestProblems<GroupPracticeDetail>(
    practiceResource(groupId, practiceId),
    { token, signal },
  );
}

export function saveGroupPractice(
  token: string,
  groupId: string,
  input: GroupPracticeInput,
  practiceId?: string,
) {
  return requestProblems<GroupPracticeDetail>(
    practiceResource(groupId, practiceId),
    {
      token,
      method: practiceId ? 'PUT' : 'POST',
      body: input,
    },
  );
}

export function deleteGroupPractice(
  token: string,
  groupId: string,
  practiceId: string,
) {
  return requestProblems<void>(practiceResource(groupId, practiceId), {
    token,
    method: 'DELETE',
  });
}

export function copyGroupWorkbook(
  token: string,
  groupId: string,
  workbook: Workbook,
  direction: 'import' | 'export',
  visibility: Workbook['visibility'],
) {
  return requestProblems<Workbook>(
    groupResource(groupId) + '/workbook-copies',
    {
      method: 'POST',
      token,
      body: {
        workbook_id: workbook.id,
        updated_at: workbook.updated_at,
        direction,
        visibility,
      },
    },
  );
}
