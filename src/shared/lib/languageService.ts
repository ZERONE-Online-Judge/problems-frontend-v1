import {
  type LanguageServiceBinding,
  type LanguageServiceSession,
} from '@zoj/code-editor';
import {
  currentProblemsSession,
  problemsSessionIdentity,
} from '@/auth/session';
import { requestProblems } from '@/domains/practice/api';
import { languageProfile } from '@/shared/judgeCatalog';

export function problemsLanguageService({
  problemId,
  profileId,
  token,
  enabled,
}: {
  problemId: string;
  profileId: string;
  token: string;
  enabled: boolean;
}): LanguageServiceBinding | undefined {
  if (import.meta.env.VITE_LSP_ENABLED !== 'true' || !enabled) return undefined;
  const profile = languageProfile(profileId);
  const identity = problemsSessionIdentity(token);
  if (!profile || identity === 'previous-session' || identity === 'anonymous')
    return undefined;
  return {
    identity,
    contextKey: JSON.stringify(['problems', problemId]),
    profileId: profile.id,
    languageId: profile.monacoLanguage,
    sourceName: profile.sourceName,
    async createSession({ profileId, sessionId, signal }) {
      const session = currentProblemsSession().session;
      if (!session || session.account.id !== identity)
        throw new Error('Language service account changed');
      signal.throwIfAborted();
      return requestProblems<LanguageServiceSession>(
        `/problems/${encodeURIComponent(problemId)}/language-service/session`,
        {
          token: session.accessToken,
          method: 'POST',
          signal,
          body: { profileId, ...(sessionId ? { sessionId } : {}) },
        },
      );
    },
  };
}

// Account settings have no problem ID or Problems access token. The embedded
// editor authenticates the current account on both initial and renewed leases.
export function templateLanguageService(
  owner: string,
  profileId: string,
  documentId: number,
): LanguageServiceBinding | undefined {
  if (import.meta.env.VITE_LSP_ENABLED !== 'true') return undefined;
  const profile = languageProfile(profileId);
  if (!profile) return undefined;
  return {
    identity: owner,
    contextKey: JSON.stringify(['template', documentId]),
    profileId: profile.id,
    languageId: profile.monacoLanguage,
    sourceName: profile.sourceName,
    async createSession({ sessionId, signal }) {
      const response = await fetch('/api/auth/general/problems-template-lsp', {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        signal,
        headers: { 'Content-Type': 'application/json', 'X-ZOJ-Account': owner },
        body: JSON.stringify({ profileId: profile.id, sessionId }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw Object.assign(
          new Error('Template language service unavailable'),
          {
            status: response.status,
            code: error?.detail?.code,
          },
        );
      }
      return response.json();
    },
  };
}
