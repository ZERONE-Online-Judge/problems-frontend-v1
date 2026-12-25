import { createElement } from 'react';
import type { AvatarFields } from '@/domains/practice/api';

// The shared SSO element owns URL validation and photo → emoji → initial fallback.
export default function ProfileAvatar({
  handle,
  profile,
  className,
}: {
  handle: string;
  profile?: AvatarFields | null;
  className: string;
}) {
  return createElement('zoj-avatar', {
    class: className,
    handle,
    emoji: profile?.avatar_emoji || undefined,
    'avatar-url': profile?.avatar_url || undefined,
    'data-tint': (handle.charCodeAt(0) || 0) % 4,
    'aria-hidden': 'true',
  });
}
