import { useQuery } from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { getProblemManagementAccess } from '@/domains/practice/api';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import type { ProblemsAccess } from '@/pages/problems/parts';

const contentPermissions = new Set([
  'problems.content.view',
  'problems.content.update',
  'problems.judge.view',
  'problems.judge.update',
  'problems.rejudge',
]);

export default function ProblemManagementLink({
  access,
  problemId,
  className = 'practice-detail-secondary',
}: {
  access: ProblemsAccess;
  problemId?: string;
  className?: string;
}) {
  const management = useQuery({
    queryKey: [
      'practice',
      'management-access',
      tokenQueryIdentity(access.token),
    ],
    queryFn: ({ signal }) => getProblemManagementAccess(access.token!, signal),
    enabled: Boolean(access.token && !access.pending && !access.error),
    staleTime: 30_000,
    retry: false,
    placeholderData: undefined,
  });
  if (!access.token || access.pending || access.error) return null;
  const permissions = management.data?.permissions ?? [];
  const canManage = permissions.some((permission) =>
    contentPermissions.has(permission),
  );
  const canReview = permissions.some((permission) =>
    permission.startsWith('problems.review.'),
  );
  if (!canManage && !canReview) return null;
  const path = canManage
    ? '/problems/manage' +
      (problemId ? '/' + encodeURIComponent(problemId) : '')
    : '/problems/review';
  return (
    <a className={className} href={'https://admin.zoj.kr' + path}>
      {canManage ? (problemId ? '문제 운영' : '문제집 운영') : '문제 공개 검토'}
      <InterfaceIcon name="arrowRight" size={15} />
    </a>
  );
}
