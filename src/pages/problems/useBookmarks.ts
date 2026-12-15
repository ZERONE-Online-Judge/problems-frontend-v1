import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requestProblems } from '@/domains/practice/api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
export function useBookmarks(token?: string) {
  const client = useQueryClient();
  const key = ['practice', 'bookmarks', tokenQueryIdentity(token)];
  const query = useQuery({
    queryKey: key,
    enabled: !!token,
    queryFn: ({ signal }) =>
      requestProblems<string[]>('/me/bookmarks', { token, signal }),
  });
  const saved = query.data ?? [];
  const mutation = useMutation({
    mutationFn: (id: string) =>
      requestProblems<string[]>(
        '/problems/' + encodeURIComponent(id) + '/bookmark',
        { token, method: saved.includes(id) ? 'DELETE' : 'PUT' },
      ),
    onSuccess: (next) => {
      client.setQueryData(key, next);
      void client.invalidateQueries({ queryKey: ['practice', 'workbooks'] });
    },
  });
  return {
    saved,
    change: mutation.mutate,
    error: mutation.error || query.error,
    disabled: !token || !query.isSuccess || mutation.isPending,
  };
}
