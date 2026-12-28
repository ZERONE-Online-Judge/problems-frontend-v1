import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { requestProblems } from './api';

const guestKey = 'zoj.problems.community.seen.v1';
const badgeKey = (token?: string) => [
  'practice',
  'community-unseen',
  tokenQueryIdentity(token),
];
const guestFallback = new Set<string>();

function guestHistory(): Set<string> {
  try {
    const ids = JSON.parse(localStorage.getItem(guestKey) ?? '[]');
    if (Array.isArray(ids)) return new Set([...ids, ...guestFallback]);
  } catch {
    // Private browsing can disable storage.
  }
  return guestFallback;
}

async function hasUnseen(token: string | undefined, signal: AbortSignal) {
  const path = '/community/unseen';
  if (token) {
    return (await requestProblems<{ unseen: boolean }>(path, { token, signal }))
      .unseen;
  }
  const seen = guestHistory();
  let after = '';
  do {
    const page = await requestProblems<{
      post_ids: string[];
      next: string | null;
    }>(path + (after ? '?after=' + encodeURIComponent(after) : ''), { signal });
    if (page.post_ids.some((id) => !seen.has(id))) return true;
    after = page.next ?? '';
  } while (after);
  return false;
}

export function useCommunityBadge(token: string | undefined, ready: boolean) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: badgeKey(token),
    queryFn: ({ signal }) => hasUnseen(token, signal),
    enabled: ready,
    staleTime: 0,
    refetchInterval: 60_000,
    retry: false,
  });
  useEffect(() => {
    if (token) return;
    const sync = (event: StorageEvent) => {
      if (event.key === guestKey)
        void client.invalidateQueries({ queryKey: badgeKey() });
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [client, token]);
  return ready && query.data === true;
}

// Only acknowledge IDs from a successfully rendered community page, never a
// timestamp or the whole feed. Search and pagination may skip newer posts.
export function useSeenPosts(token: string | undefined, ids: string[]) {
  const client = useQueryClient();
  const batch = ids.join(',');
  useEffect(() => {
    if (!batch) return;
    const post_ids = batch.split(',');
    const refresh = () =>
      client.invalidateQueries({ queryKey: badgeKey(token) });
    if (token) {
      void requestProblems('/community/seen', {
        method: 'PUT',
        token,
        body: { post_ids },
        keepalive: true,
      })
        .then(refresh)
        .catch(() => {
          // A failed acknowledgement must not hide the badge or block reading.
        });
      return;
    }
    const seen = guestHistory();
    post_ids.forEach((id) => seen.add(id));
    try {
      localStorage.setItem(guestKey, JSON.stringify([...seen]));
    } catch {
      post_ids.forEach((id) => guestFallback.add(id));
    }
    void refresh();
  }, [client, token, batch]);
}
