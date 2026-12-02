import { useQueryClient } from '@tanstack/react-query';
import { createElement, type ReactNode, useEffect } from 'react';
import {
  currentProblemsSession,
  restoreProblemsSession,
  subscribeProblemsSession,
  subscribeProblemsSignOut,
  zojSsoAccountUrl,
} from './session';

export function ProblemsSessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  useEffect(() => {
    let accountId = currentProblemsSession().session?.account.id;
    const unsubscribe = subscribeProblemsSession(() => {
      const next = currentProblemsSession().session?.account.id;
      if (accountId && accountId !== next) client.clear();
      accountId = next;
    });
    const restoreWhenVisible = () => {
      if (!document.hidden) void restoreProblemsSession();
    };
    const refreshAccount = () => {
      void restoreProblemsSession(true).then(() =>
        client.invalidateQueries({ queryKey: ['practice', 'account'] }),
      );
    };
    const unsubscribeSignOut = subscribeProblemsSignOut();
    void restoreProblemsSession();
    window.addEventListener('focus', restoreWhenVisible);
    window.addEventListener('zoj:handle-enrolled', refreshAccount);
    document.addEventListener('visibilitychange', restoreWhenVisible);
    return () => {
      unsubscribeSignOut?.();
      unsubscribe();
      window.removeEventListener('focus', restoreWhenVisible);
      window.removeEventListener('zoj:handle-enrolled', refreshAccount);
      document.removeEventListener('visibilitychange', restoreWhenVisible);
    };
  }, [client]);
  const accountUrl = zojSsoAccountUrl('/');
  return (
    <>
      {accountUrl && createElement('zoj-handle-enrollment', {
        client: 'problems',
        'sso-origin': new URL(accountUrl).origin,
      })}
      {children}
    </>
  );
}
