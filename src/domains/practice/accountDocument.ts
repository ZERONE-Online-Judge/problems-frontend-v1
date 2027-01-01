import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { requestProblems } from './api';
import { isApiClientError } from '@/shared/api/errors';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';

export type Previous<T> = { value: T; remove: () => void };
type Options<T> = {
  path: string;
  token?: string;
  initial: T;
  delay: number;
  previous: (identity: string, current: T) => Previous<T> | undefined;
};
type State<T> = {
  value: T;
  previous?: Previous<T>;
  status: 'loading' | 'loadError' | 'ready' | 'saving' | 'error' | 'conflict';
};
// A quick tab switch can remount the editor while its final PUT is still running.
const pending = new Map<string, Promise<void>>();

class AccountDocument<T extends { revision: number }> {
  private state: State<T>;
  private listeners = new Set<() => void>();
  private read?: AbortController;
  private timer?: ReturnType<typeof setTimeout>;
  private writing = false;
  private firstEdit = 0;
  private key: string;
  private identity: string;
  constructor(
    private options: Options<T>,
    private client: QueryClient,
  ) {
    this.identity = tokenQueryIdentity(options.token);
    this.key = JSON.stringify([this.identity, options.path]);
    this.state = {
      value: options.initial,
      status: options.token ? 'loading' : 'ready',
    };
  }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private recoveryKey() {
    return ['practice', 'unsynced', this.key];
  }
  private publish(change: Partial<State<T>>) {
    this.state = { ...this.state, ...change };
    // Keep failed edits reachable across in-app tab changes in the current
    // session only. The account provider clears this memory on sign-out.
    if (
      this.options.token &&
      tokenQueryIdentity(this.options.token) === this.identity
    ) {
      if (this.state.status === 'error' || this.state.status === 'conflict')
        this.client.setQueryData(this.recoveryKey(), this.state);
      else if (this.state.status === 'ready')
        this.client.removeQueries({
          queryKey: this.recoveryKey(),
          exact: true,
        });
    }
    for (const notify of this.listeners) notify();
  }
  start = (token?: string) => {
    this.options.token = token;
    if (!token) return;
    if (this.state.status === 'loading') void this.readDocument(true);
    const hide = () => {
      if (document.hidden) this.flush();
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (this.dirty()) {
        this.flush();
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('pagehide', this.flush);
    window.addEventListener('beforeunload', warn);
    document.addEventListener('visibilitychange', hide);
    return () => {
      this.read?.abort();
      this.flush();
      window.removeEventListener('pagehide', this.flush);
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', hide);
    };
  };
  load = () => this.readDocument(false);
  overwrite = async (
    confirm: () => Promise<boolean>,
    replacement?: Partial<T>,
  ) => {
    const { token, path } = this.options;
    if (!token || this.writing || this.state.status !== 'conflict') return false;
    this.read?.abort();
    this.read = new AbortController();
    const { signal } = this.read;
    // Pin the server revision before confirmation. A later edit on another
    // device must cause another conflict, even for an explicit overwrite.
    const { revision } = await requestProblems<T>(path, { token, signal });
    if (signal.aborted) return false;
    if (!Number.isSafeInteger(revision) || revision < 0)
      throw Error('Invalid revision');
    if (!(await confirm()) || signal.aborted || this.state.status !== 'conflict')
      return false;
    this.publish({
      value: { ...this.state.value, ...replacement, revision },
      status: 'saving',
    });
    this.flush();
    return true;
  };
  private async readDocument(recover: boolean) {
    const { token, path, previous } = this.options;
    if (!token || this.writing) return;
    this.read?.abort();
    this.read = new AbortController();
    const { signal } = this.read;
    this.publish({ status: 'loading' });
    try {
      await pending.get(this.key);
      if (signal.aborted) return;
      const unsaved =
        recover && this.client.getQueryData<State<T>>(this.recoveryKey());
      if (unsaved) {
        this.publish(unsaved);
        return;
      }
      const value = await requestProblems<T>(path, { token, signal });
      if (signal.aborted) return;
      if (!Number.isSafeInteger(value.revision))
        throw Error('Invalid revision');
      const old = previous(this.identity, value);
      this.publish({ value, previous: old, status: 'ready' });
      if (old && value.revision === 0) this.restorePrevious();
    } catch {
      if (!signal.aborted) this.publish({ status: 'loadError' });
    }
  }
  restorePrevious = () => {
    const old = this.state.previous;
    if (!old) return;
    this.update({ ...old.value, revision: this.state.value.revision });
    this.flush();
  };
  dirty = () => ['saving', 'conflict', 'error'].includes(this.state.status);
  update = (patch: Partial<T>) => {
    const { status, value } = this.state;
    if (status === 'loading' || status === 'loadError') return;
    const next = { ...value, ...patch };
    if (!this.options.token || status === 'conflict') {
      this.publish({ value: next });
      return;
    }
    this.publish({ value: next, status: 'saving' });
    if (this.writing) return;
    this.firstEdit ||= Date.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(
      this.flush,
      Math.min(
        this.options.delay,
        Math.max(0, this.firstEdit + 4000 - Date.now()),
      ),
    );
  };
  flush = () => {
    if (!this.options.token || this.writing || this.state.status !== 'saving')
      return;
    clearTimeout(this.timer);
    this.firstEdit = 0;
    this.writing = true;
    const request = this.save().finally(() => {
      this.writing = false;
      if (pending.get(this.key) === request) pending.delete(this.key);
    });
    pending.set(this.key, request);
  };
  retry = () => {
    if (this.state.status === 'error') {
      this.publish({ status: 'saving' });
      this.flush();
    }
  };
  private async save() {
    const { path } = this.options;
    try {
      // Coalesce edits made in flight, using the last acknowledged revision.
      while (this.state.status === 'saving') {
        const sent = this.state.value;
        const { revision } = await requestProblems<{ revision: number }>(path, {
          token: this.options.token,
          method: 'PUT',
          body: sent,
          keepalive:
            new TextEncoder().encode(JSON.stringify(sent)).length < 48 * 1024,
        });
        if (!Number.isSafeInteger(revision) || revision < 1)
          throw Error('Invalid revision');
        const { value, previous } = this.state;
        const imported =
          previous &&
          Object.entries(previous.value).every(
            ([k, v]) =>
              k === 'revision' ||
              JSON.stringify(sent[k as keyof T]) === JSON.stringify(v),
          );
        if (imported) previous.remove();
        this.publish({
          value: { ...value, revision },
          status: sent === value ? 'ready' : 'saving',
          previous: imported ? undefined : previous,
        });
      }
    } catch (error) {
      this.publish({
        status:
          isApiClientError(error) && error.status === 409
            ? 'conflict'
            : 'error',
      });
    }
  }
}

// The owner mounts a new instance for every account and document key.
export function useAccountDocument<T extends { revision: number }>(
  options: Options<T>,
) {
  const client = useQueryClient();
  const [document] = useState(() => new AccountDocument(options, client));
  const state = useSyncExternalStore(document.subscribe, document.snapshot);
  useEffect(() => document.start(options.token), [document, options.token]);
  useFrontendUpdateBlocker(document.dirty(), 'operation');
  return {
    ...state,
    update: document.update,
    overwrite: document.overwrite,
    load: document.load,
    retry: document.retry,
    restorePrevious: document.restorePrevious,
    flush: document.flush,
  };
}
