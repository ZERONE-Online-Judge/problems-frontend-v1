import { useQuery } from '@tanstack/react-query';
import type { SubmissionTemplateKind } from '@zoj/code-editor';

const origin = import.meta.env.VITE_ZOJ_SSO_ORIGIN;
export const solvedLogo = origin
  ? new URL('/static/solved-ac.svg', origin).href
  : undefined;

export type PersonalEditor = {
  account_id: string;
  revision: number;
  theme?: import('@zoj/code-editor/theme').EditorTheme;
  order: string[];
  favorites: string[];
  templates: Record<
    string,
    { id: SubmissionTemplateKind; label: string; code: string }[]
  >;
};

type Contest = {
  title: string;
  start: string;
  division: string;
  medal: 'gold' | 'silver' | 'bronze' | null;
  teams: number;
  rank: number;
  score: number;
  scoring: 'ioi' | 'icpc';
};

async function load<T>(
  path: string,
  signal: AbortSignal,
  credentials: RequestCredentials,
): Promise<T> {
  const response = await fetch(new URL(path, origin), {
    signal,
    credentials,
    cache: 'no-store',
  });
  if (!response.ok) throw Error('계정 정보를 불러오지 못했습니다.');
  return (await response.json()).data;
}

export const editorQueryKey = (owner: string) =>
  ['practice', 'personal-editor', owner] as const;

export function usePersonalEditor(owner: string) {
  return useQuery({
    queryKey: editorQueryKey(owner),
    enabled: Boolean(
      origin && owner && !['anonymous', 'previous-session'].includes(owner),
    ),
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const data = await load<PersonalEditor>(
        '/api/account/editor',
        signal,
        'include',
      );
      if (data.account_id !== owner)
        throw Error('로그인 계정이 변경되었습니다.');
      return data;
    },
  });
}

export function usePublicContests(handle: string) {
  return useQuery({
    queryKey: ['practice', 'contest-history', handle],
    retry: false,
    queryFn: ({ signal }) =>
      load<{ contests: Contest[] }>(
        '/api/public/contest-history/' + encodeURIComponent(handle),
        signal,
        'omit',
      ),
  });
}

export function profileBanner(url?: string | null) {
  if (url && origin) {
    try {
      const image = new URL(url);
      if (
        image.origin === new URL(origin).origin &&
        !image.username &&
        !image.password &&
        !image.search &&
        !image.hash &&
        /^\/api\/public\/banners\/[\w-]+\/[a-f0-9]{64}\.webp$/.test(
          image.pathname,
        )
      )
        return image.href;
    } catch {
      /* Fall back to the shared illustration. */
    }
  }
  return origin ? new URL('/static/profile-sky.svg', origin).href : undefined;
}
