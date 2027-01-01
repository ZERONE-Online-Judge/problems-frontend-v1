import { protectFrontendWrite } from '@zoj/frontend-update-ui';
import { useSyncExternalStore } from 'react';
import { safeProblemsReturnPath } from '@/shared/lib/loginRedirect';

type Session = {
  accessToken: string;
  account: { id: string; email: string; displayName: string };
};

type SessionState = {
  session: Session | null;
  pending: boolean;
  error?: unknown;
};

type CentralSession = {
  access_token: string;
  account: { account_id: string; email: string; display_name: string };
};

type CentralErrorBody = {
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
};

type CentralErrorEnvelope = {
  error?: CentralErrorBody;
  detail?: string | CentralErrorBody;
};

const initial: SessionState = { session: null, pending: true };
let state = initial;
let operation = 0;
let logoutRequest: Promise<void> | undefined;
let restoring:
  | { operation: number; request: Promise<Session | null> }
  | undefined;

const listeners = new Set<() => void>();
const channelName = 'zoj-problems-session';
const logoutMessage = 'signed-out';
const ssoOrigin = import.meta.env.VITE_ZOJ_SSO_ORIGIN;
export const accountIdentityLabel = ssoOrigin
  ? 'ZOJ 아이디'
  : '문제집 아이디';

export class ProblemsCentralError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ProblemsCentralError';
  }
}

export function currentProblemsSession() {
  return state;
}

export function problemsSessionIdentity(token?: string | null) {
  if (!token) return 'anonymous';
  const session = state.session;
  return session?.accessToken === token
    ? session.account.id
    : 'previous-session';
}

export function subscribeProblemsSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(next: SessionState) {
  state = next;
  for (const listener of listeners) listener();
}

function invalidateProblemsSession() {
  if (state.session && typeof window !== 'undefined')
    window.dispatchEvent(new window.Event('zoj:session-lost'));
  operation += 1;
  if (state.session || state.pending || state.error)
    publish({ session: null, pending: false });
}

export function handleProblemsAccountSuspension(
  error: { status: number; code: string; details?: Record<string, unknown> },
  token?: string,
) {
  if (error.status !== 401 || error.code !== 'account_suspended') return false;
  const isCurrent = token
    ? state.session?.accessToken === token
    : state.session !== null || state.pending;
  if (!isCurrent) return true;

  invalidateProblemsSession();
  const reason = error.details?.reason;
  window.dispatchEvent(
    new CustomEvent('zoj:account-suspended', { detail: { reason } }),
  );
  return true;
}

async function central<T>(path: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  const release = protectFrontendWrite(init);
  try {
    const response = await fetch('/api/auth/general/' + path, {
      ...init,
      cache: 'no-store',
      redirect: 'error',
      headers,
      signal: init.signal ?? AbortSignal.timeout(8_000),
    });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const failure = raw as CentralErrorEnvelope | null;
      const error =
        failure?.error ??
        (typeof failure?.detail === 'string'
          ? { message: failure.detail }
          : failure?.detail);
      const code =
        error?.code === 'handle_taken'
          ? 'problems_id_taken'
          : error?.code === 'handle_already_set'
            ? 'problems_id_registered'
            : error?.code;
      throw new ProblemsCentralError(
        response.status,
        code ?? 'problems_auth_failed',
        error?.message ?? '계정 요청을 처리하지 못했습니다.',
        error?.details,
      );
    }
    if (raw === null || typeof raw !== 'object' || !('data' in raw)) {
      throw new ProblemsCentralError(
        502,
        'problems_auth_response_invalid',
        '계정 응답을 확인할 수 없습니다.',
      );
    }
    return raw.data as T;
  } finally {
    release();
  }
}

export function restoreProblemsSession(
  refreshAfterEnrollment = false,
): Promise<Session | null> {
  if (logoutRequest) return Promise.resolve(null);
  if (refreshAfterEnrollment) operation += 1;
  if (restoring?.operation === operation) return restoring.request;

  const expected = operation;
  const request = central<CentralSession>('problems-sso', {
    method: 'POST',
    credentials: 'same-origin',
  })
    .then((value) => {
      if (expected !== operation) return null;
      if (
        typeof value?.access_token !== 'string' ||
        !value.access_token ||
        typeof value.account?.account_id !== 'string' ||
        !value.account.account_id ||
        typeof value.account.email !== 'string' ||
        typeof value.account.display_name !== 'string'
      ) {
        throw new ProblemsCentralError(
          502,
          'problems_auth_response_invalid',
          '계정 응답을 확인할 수 없습니다.',
        );
      }
      const session: Session = {
        accessToken: value.access_token,
        account: {
          id: value.account.account_id,
          email: value.account.email,
          displayName: value.account.display_name,
        },
      };
      publish({ session, pending: false });
      return session;
    })
    .catch((error: unknown) => {
      if (expected !== operation) return null;
      if (error instanceof ProblemsCentralError && error.status === 401) {
        if (!handleProblemsAccountSuspension(error)) invalidateProblemsSession();
        return null;
      }
      publish({ session: state.session, pending: false, error });
      return null;
    })
    .finally(() => {
      if (restoring?.request === request) restoring = undefined;
    });
  restoring = { operation, request };
  return request;
}

// Capture ownership before sending. Focus or another request can renew the
// session while this request's 401 is still in flight.
export function prepareProblemsSessionRetry(token: string) {
  const owner =
    state.session?.accessToken === token ? state.session.account.id : undefined;
  const expected = operation;
  return async () => {
    const current = state.session;
    if (
      !owner ||
      current?.account.id !== owner ||
      expected !== operation ||
      logoutRequest
    )
      return;
    if (current.accessToken !== token) return current.accessToken;
    const session = await restoreProblemsSession();
    if (session?.account.id === owner && expected === operation)
      return session.accessToken;
  };
}

type AccountEndpoint = '/auth/general/problems-id';

export async function requestProblemsCentral<T>(
  path: AccountEndpoint,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const retryToken = prepareProblemsSessionRetry(accessToken);
  const headers = new Headers(init.headers);
  const request = (token: string) => {
    headers.set('Authorization', 'Bearer ' + token);
    return central<T>(path.replace('/auth/general/', ''), {
      ...init,
      credentials: ssoOrigin && init.method === 'PUT' ? 'same-origin' : 'omit',
      headers,
    }).catch((error: unknown) => {
      if (error instanceof ProblemsCentralError && !init.signal?.aborted)
        handleProblemsAccountSuspension(error, token);
      throw error;
    });
  };
  try {
    return await request(accessToken);
  } catch (error) {
    if (
      !(error instanceof ProblemsCentralError) ||
      error.status !== 401 ||
      error.code === 'account_suspended' ||
      init.signal?.aborted
    ) {
      throw error;
    }
    const refreshed = await retryToken();
    if (!refreshed || refreshed === accessToken || init.signal?.aborted)
      throw error;
    return request(refreshed);
  }
}

function logout() {
  if (logoutRequest) return logoutRequest;
  operation += 1;
  logoutRequest = central('problems-logout', {
    method: 'POST',
    credentials: 'same-origin',
  })
    .then(() => {
      publish({ session: null, pending: false });
      if (typeof window !== 'undefined')
        window.dispatchEvent(new window.Event('zoj:logout-complete'));
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(channelName);
        channel.postMessage(logoutMessage);
        channel.close();
      }
    })
    .finally(() => {
      logoutRequest = undefined;
    });
  return logoutRequest;
}

function ssoUrl(endpoint: '/login' | '/account', path: string, origin: string) {
  const url = new URL(endpoint, origin);
  url.searchParams.set('client', 'problems');
  url.searchParams.set('next', safeProblemsReturnPath(path) ?? '/');
  return url.toString();
}

export function zojSsoAccountUrl(path: string) {
  return ssoOrigin ? ssoUrl('/account', path, ssoOrigin) : undefined;
}

export function problemsLoginUrl(path: string) {
  if (ssoOrigin) return ssoUrl('/login', path, ssoOrigin);
  const origin = import.meta.env.VITE_ZOJ_ORIGIN || 'https://zoj.kr';
  const login = new URL('/login', origin);
  login.searchParams.set('service', 'problems');
  login.searchParams.set('moveTo', safeProblemsReturnPath(path) ?? '/');
  return login.toString();
}

export function subscribeProblemsSignOut() {
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(channelName);
  window.addEventListener('zoj:handle-session-ended', invalidateProblemsSession);
  channel?.addEventListener('message', (event) => {
    if (event.data !== logoutMessage) return;
    invalidateProblemsSession();
  });
  return () => {
    channel?.close();
    window.removeEventListener('zoj:handle-session-ended', invalidateProblemsSession);
  };
}

export function useProblemsSession() {
  const { session, pending, error } = useSyncExternalStore(
    subscribeProblemsSession,
    currentProblemsSession,
  );
  return {
    accessToken: session?.accessToken,
    account: session?.account,
    accountId: session?.account.id,
    pending,
    error,
    refresh: async () => (await restoreProblemsSession())?.accessToken,
    loginUrl: problemsLoginUrl,
    logout,
  };
}
