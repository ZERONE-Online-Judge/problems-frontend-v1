import { createElement, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Trophy, CheckCircle2 } from 'lucide-react';
import ModalDialog from '@/shared/ui/ModalDialog';
import {
  problemPath,
  requestProblems,
  type ProblemDifficulty,
} from '@/domains/practice/api';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import { ProblemTier } from '@/components/problem/ProblemTier';
import './AccountHandle.css';

type Profile = {
  handle: string;
  service_admin: boolean;
  avatar_emoji: string | null;
  avatar_url: string | null;
  solved_count: number;
  rank: number | null;
  problems: (ProblemDifficulty & { id: string; title: string })[];
};

function BadgeName({
  admin,
  children,
}: {
  admin?: boolean;
  children: ReactNode;
}) {
  if (!admin) return <>{children}</>;
  return (
    <span className="practice-operator-handle">
      <span>{children}</span>
      {createElement('zoj-service-master-badge')}
    </span>
  );
}

const pageSize = 10;

function ProfileDialog({
  handle,
  close,
}: {
  handle: string;
  close: () => void;
}) {
  const [page, setPage] = useState(0);
  const [failedPhoto, setFailedPhoto] = useState('');
  const query = useQuery({
    queryKey: ['practice', 'public-profile', handle, page],
    queryFn: ({ signal }) =>
      requestProblems<Profile>(
        '/public/profiles/' +
          encodeURIComponent(handle) +
          '?limit=' +
          pageSize +
          '&offset=' +
          page * pageSize,
        { signal },
      ),
    retry: false,
    placeholderData: (previous) => previous,
  });
  const profile = query.data;
  const pages = Math.ceil((profile?.solved_count ?? 0) / pageSize);
  return (
    <ModalDialog
      title="문제집 프로필"
      onClose={close}
      className="solver-profile"
    >
      {query.isPending && <p role="status">프로필을 불러오고 있습니다.</p>}
      {query.isError && (
        <div role="alert">
          <p>프로필을 불러올 수 없습니다.</p>
          <button
            className="zoj-modal-button"
            type="button"
            onClick={() => void query.refetch()}
          >
            다시 시도
          </button>
        </div>
      )}
      {profile && (
        <>
          <div className="solver-card">
            <div className="solver-avatar" aria-hidden="true">
              {profile.avatar_url && failedPhoto !== profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setFailedPhoto(profile.avatar_url ?? '')}
                />
              ) : (
                profile.avatar_emoji || profile.handle.slice(0, 1).toUpperCase()
              )}
            </div>
            <strong>
              <BadgeName admin={profile.service_admin}>
                @{profile.handle}
              </BadgeName>
            </strong>
          </div>
          <dl className="solver-counts">
            <div>
              <dt>
                <CheckCircle2 size={16} aria-hidden="true" />푼 문제
              </dt>
              <dd>{profile.solved_count.toLocaleString('ko-KR')}개</dd>
            </div>
            <div>
              <dt>
                <Trophy size={16} aria-hidden="true" />
                전체 순위
              </dt>
              <dd>
                {profile.rank === null
                  ? '—'
                  : profile.rank.toLocaleString('ko-KR') + '위'}
              </dd>
            </div>
          </dl>
          <p className="solver-note">
            공개 문제를 푼 개수로 순위를 매깁니다. 같은 개수는 공동 순위입니다.
          </p>
          <div className="solver-list-heading">
            <h3>푼 문제</h3>
            {pages > 1 && (
              <nav aria-label="푼 문제 페이지">
                <button
                  type="button"
                  aria-label="이전 페이지"
                  disabled={!page || query.isPlaceholderData}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <span aria-live="polite">
                  {page + 1} / {pages}
                </span>
                <button
                  type="button"
                  aria-label="다음 페이지"
                  disabled={page + 1 >= pages || query.isPlaceholderData}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>
          {profile.solved_count ? (
            <ol aria-busy={query.isPlaceholderData} className="solver-list">
              {profile.problems.map((problem) => (
                <li key={problem.id}>
                  <Link to={problemPath(problem.id)} onClick={close}>
                    <span>{formatProblemNumber(problem.id)}</span>
                    <ProblemTier problem={problem} />
                    <span>{problem.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="solver-empty">아직 푼 공개 문제가 없습니다.</p>
          )}
        </>
      )}
    </ModalDialog>
  );
}

export default function AccountHandle({
  user,
  handle,
  children,
  className,
}: {
  user: { service_admin?: boolean };
  handle: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!handle) return null;
  return (
    <>
      <button
        type="button"
        className={['solver-handle', className].filter(Boolean).join(' ')}
        title={handle + ' 님의 프로필'}
        aria-haspopup="dialog"
        aria-label={handle + ' 님의 프로필'}
        onClick={() => setOpen(true)}
      >
        <BadgeName admin={user.service_admin}>{children}</BadgeName>
      </button>
      {open && (
        <ProfileDialog
          key={handle}
          handle={handle}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
