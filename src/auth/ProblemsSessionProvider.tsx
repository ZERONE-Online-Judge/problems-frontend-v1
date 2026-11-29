import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect } from 'react';
import {
  currentProblemsSession,
  restoreProblemsSession,
  subscribeProblemsSession,
  subscribeProblemsSignOut,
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
    const unsubscribeSignOut = subscribeProblemsSignOut();
    void restoreProblemsSession();
    window.addEventListener('focus', restoreWhenVisible);
    document.addEventListener('visibilitychange', restoreWhenVisible);
    return () => {
      unsubscribeSignOut?.();
      unsubscribe();
      window.removeEventListener('focus', restoreWhenVisible);
      document.removeEventListener('visibilitychange', restoreWhenVisible);
    };
  }, [client]);
  return children;
}
