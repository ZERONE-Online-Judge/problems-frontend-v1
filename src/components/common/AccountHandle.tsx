import { createElement, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import ModalDialog from '@/shared/ui/ModalDialog';
import { requestProblems } from '@/domains/practice/api';
import { ProfileStatistics } from './ProfileStatistics';
import { profilePath, type Profile } from '@/domains/practice/publicProfile';
import { UserTier } from './UserTier';
import './AccountHandle.css';

export function BadgeName({
  admin,
  tier,
  children,
}: {
  admin?: boolean;
  tier?: string | null;
  children: ReactNode;
}) {
  return (
    <span className="solver-name">
      <UserTier tier={tier} />
      <span className={admin ? 'practice-operator-handle' : 'solver-nickname'}>
        {admin ? (
          <>
            <span>{children}</span>
            {createElement('zoj-service-master-badge')}
          </>
        ) : (
          children
        )}
      </span>
    </span>
  );
}

function ProfileDialog({
  handle,
  close,
}: {
  handle: string;
  close: () => void;
}) {
  const [failedPhoto, setFailedPhoto] = useState('');
  const query = useQuery({
    queryKey: ['practice', 'public-profile', handle],
    queryFn: ({ signal }) =>
      requestProblems<Profile>(profilePath(handle), { signal }),
    retry: false,
  });
  const profile = query.data;
  return (
    <ModalDialog
      title={
        profile ? (
          <span className="solver-card">
            <span className="solver-avatar" aria-hidden="true">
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
            </span>
            <BadgeName admin={profile.service_admin} tier={profile.rating.tier}>
              @{profile.handle}
            </BadgeName>
          </span>
        ) : (
          '문제집 프로필'
        )
      }
      aria-label={handle + ' 님의 문제집 프로필'}
      size="xl"
      customBody
      onClose={close}
      className="solver-profile"
    >
      {query.isPending && (
        <p className="solver-message" role="status">
          프로필을 불러오고 있습니다.
        </p>
      )}
      {query.isError && !profile && (
        <div className="solver-message" role="alert">
          <p>프로필을 불러올 수 없습니다.</p>
          <button
            className="zoj-modal-action"
            type="button"
            onClick={() => void query.refetch()}
          >
            다시 시도
          </button>
        </div>
      )}
      {profile && <ProfileStatistics profile={profile} close={close} />}
    </ModalDialog>
  );
}

export default function AccountHandle({
  user,
  handle,
  children,
  className,
}: {
  user: { service_admin?: boolean; user_tier?: string | null };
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
        aria-description={
          user.user_tier ? '사용자 티어 ' + user.user_tier : undefined
        }
        onClick={() => setOpen(true)}
      >
        <BadgeName admin={user.service_admin} tier={user.user_tier}>
          {children}
        </BadgeName>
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
