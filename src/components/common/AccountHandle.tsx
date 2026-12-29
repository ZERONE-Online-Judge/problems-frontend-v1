import { profileBanner } from '@/domains/practice/accountProfile';
import ProfileAvatar from './ProfileAvatar';
import {
  createElement,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '@/shared/ui/Modal';
import ModalDialog from '@/shared/ui/ModalDialog';
import { requestProblems, type AvatarFields } from '@/domains/practice/api';
import { ProfileStatistics } from './ProfileStatistics';
import { Building2, GraduationCap, Users, X, ZoomIn } from 'lucide-react';
import {
  profilePath,
  type Profile,
  type Affiliation,
} from '@/domains/practice/publicProfile';
import { UserTier } from './UserTier';
import './AccountHandle.css';

export function BadgeName({
  handle,
  admin,
  tier,
  source,
  children,
}: {
  handle: string;
  admin?: boolean;
  tier?: string | null;
  source?: 'solved.ac';
  children: ReactNode;
}) {
  if (handle === 'admin') {
    return (
      <span className="solver-name">
        <img
          className="solver-tier-icon"
          src="/assets/zoj-shared/v5/zoj-mark.png"
          alt="ZOJ"
        />
        <span className="solver-nickname">{children}</span>
      </span>
    );
  }
  return (
    <span className="solver-name">
      <UserTier tier={tier} source={source} />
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

export function StatusMessage({ message }: { message?: string }) {
  return message ? (
    <span className="solver-status-message" dir="auto">
      {message}
    </span>
  ) : null;
}

export function AffiliationIcon({
  kind,
  size = 15,
}: {
  kind?: Affiliation['kind'];
  size?: number;
}) {
  const Icon =
    kind === 'company'
      ? Building2
      : kind === 'organization'
        ? Users
        : GraduationCap;
  return <Icon size={size} aria-hidden />;
}

export function Affiliations({ items }: { items?: Affiliation[] }) {
  if (!items?.length) return null;
  return (
    <span className="solver-affiliations">
      {items.map((item) => (
        <span className="solver-affiliation" key={item.id}>
          <AffiliationIcon kind={item.kind} />
          <bdi>{item.name}</bdi>
        </span>
      ))}
    </span>
  );
}

export function ProfileDialog({
  handle,
  close,
}: {
  handle: string;
  close: () => void;
}) {
  if (handle === 'admin') return null;
  return <PublicProfileDialog handle={handle} close={close} />;
}

function PhotoPreview({
  kind,
  src,
  close,
}: {
  kind: 'avatar' | 'banner';
  src: string;
  close: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = frame.current;
    if (!view || !zoomed) return;
    view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
    view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
  }, [zoomed]);

  return (
    <Modal
      aria-label={kind === 'avatar' ? '프로필 사진' : '배경 사진'}
      onClose={close}
    >
      <div className="solver-photo-frame" data-photo={kind} ref={frame}>
        <button
          type="button"
          className="solver-photo-zoom"
          aria-label="사진 확대"
          aria-pressed={zoomed}
          onClick={() => setZoomed(!zoomed)}
        >
          <img
            className="solver-photo-preview"
            src={src}
            referrerPolicy="no-referrer"
            alt=""
            onError={close}
          />
          {!zoomed && <ZoomIn aria-hidden size={20} />}
        </button>
      </div>
      <button
        type="button"
        className="solver-photo-close"
        aria-label="닫기"
        onClick={close}
      >
        <X aria-hidden />
      </button>
    </Modal>
  );
}

type AvatarProps = ComponentProps<typeof ProfileAvatar>;

export function PreviewAvatar(props: AvatarProps) {
  return <AvatarTrigger key={props.profile?.avatar_url} {...props} />;
}

function AvatarTrigger(props: AvatarProps) {
  const [avatar, setAvatar] = useState<string>();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="solver-avatar-trigger"
        disabled={!avatar}
        aria-hidden={!avatar}
        aria-label={props.handle + ' 님의 프로필 사진 크게 보기'}
        aria-haspopup="dialog"
        onLoadCapture={(event) => {
          // Only preview a photo validated and loaded by the shared avatar.
          if (event.target instanceof window.HTMLImageElement)
            setAvatar(event.target.currentSrc || event.target.src);
        }}
        onErrorCapture={() => setAvatar(undefined)}
        onClick={() => setOpen(true)}
      >
        <ProfileAvatar {...props} />
      </button>
      {open && avatar && (
        <PhotoPreview kind="avatar" src={avatar} close={() => setOpen(false)} />
      )}
    </>
  );
}

function ProfilePhotos({ profile }: { profile: Profile }) {
  const banner = profileBanner(profile.banner_url);
  const [open, setOpen] = useState(false);
  return (
    <>
      {banner && (
        <button
          type="button"
          className="solver-cover"
          aria-label="배경 사진 크게 보기"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          onErrorCapture={(event) => {
            event.currentTarget.hidden = true;
          }}
        >
          <img src={banner} alt="" />
        </button>
      )}
      <PreviewAvatar
        className="solver-avatar"
        handle={profile.handle}
        profile={profile}
      />
      {open && banner && (
        <PhotoPreview kind="banner" src={banner} close={() => setOpen(false)} />
      )}
    </>
  );
}

function PublicProfileDialog({
  handle,
  close,
}: {
  handle: string;
  close: () => void;
}) {
  const query = useQuery({
    queryKey: ['practice', 'public-profile', handle],
    queryFn: ({ signal }) =>
      requestProblems<Profile>(profilePath(handle), { signal }),
    staleTime: 0,
    retry: false,
  });
  const profile = query.data;
  return (
    <ModalDialog
      title={
        profile ? (
          <span className="solver-card">
            <ProfilePhotos
              key={JSON.stringify([profile.avatar_url, profile.banner_url])}
              profile={profile}
            />
            <span className="solver-identity">
              <BadgeName
                handle={profile.handle}
                admin={profile.service_admin}
                tier={profile.rating.tier}
              >
                @{profile.handle}
              </BadgeName>
              <StatusMessage message={profile.status_message} />
              <Affiliations items={profile.solved_ac?.affiliations} />
            </span>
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
  withAvatar = false,
}: {
  withAvatar?: boolean;
  user: AvatarFields & {
    service_admin?: boolean;
    user_tier?: string | null;
    user_tier_source?: 'solved.ac';
  };
  handle: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!handle) return null;
  if (handle === 'admin') {
    return (
      <span className={className}>
        <BadgeName handle={handle}>{children}</BadgeName>
      </span>
    );
  }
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
        {withAvatar && (
          <ProfileAvatar
            className="solver-avatar"
            handle={handle}
            profile={user}
          />
        )}
        <BadgeName
          handle={handle}
          admin={user.service_admin}
          tier={user.user_tier}
          source={user.user_tier_source}
        >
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
