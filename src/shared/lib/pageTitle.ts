import { matchPath } from 'react-router-dom';

export const problemsPages = {
  help: { path: '/help', title: '도움말' },
  judge: { path: '/judge-status', title: '지원 언어' },
  contact: { path: '/support/contact', title: '문의' },
  catalog: { path: '/problems', title: '문제 목록' },
  steps: { path: '/problems/steps', title: '단계별로 풀기' },
  algorithms: { path: '/problems/algorithms', title: '알고리즘별로 풀기' },
  sources: { path: '/problems/sources', title: '출처별로 풀기' },
  tiers: { path: '/problems/tiers', title: '티어 안내' },
  publish: { path: '/problems/publish', title: '문제 제안' },
  rankings: { path: '/problems/rankings', title: '랭킹' },
  status: { path: '/problems/status', title: '제출 현황' },
  groups: { path: '/problems/groups', title: '그룹' },
  groupCreate: { path: '/problems/groups/new', title: '그룹 만들기' },
  group: { path: '/problems/groups/:groupId', title: '그룹' },
  account: { path: '/problems/account', title: '내 계정' },
  submissions: { path: '/problems/submissions', title: '내 제출' },
  community: { path: '/problems/community', title: '커뮤니티' },
  editor: { path: '/problems/editor', title: '코드 입력기' },
  communityCompose: { path: '/problems/community/new', title: '글쓰기' },
  communityThread: { path: '/problems/community/:postId', title: '커뮤니티' },
  review: { path: '/problems/review', title: '문제 공개 심사' },
  reviewDetail: {
    path: '/problems/review/:problemId',
    title: '문제 공개 심사',
  },
  workbooks: { path: '/problems/workbooks', title: '문제셋' },
  workbookCreate: { path: '/problems/workbooks/new', title: '문제셋 만들기' },
  workbookEdit: {
    path: '/problems/workbooks/:workbookId/edit',
    title: '문제셋 수정',
  },
  workbook: { path: '/problems/workbooks/:workbookId', title: '문제셋' },
  problem: { path: '/problems/:problemId', title: '문제' },
} as const;

export function problemsPageTitle(pathname: string) {
  const page =
    pathname === '/'
      ? problemsPages.catalog
      : Object.values(problemsPages).find(({ path }) =>
          matchPath({ path, end: true }, pathname),
        );
  return `ZOJ Problems | ${page?.title ?? '페이지를 찾을 수 없습니다'}`;
}
