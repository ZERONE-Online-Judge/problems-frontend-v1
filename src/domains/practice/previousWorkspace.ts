import { problemPath, requestProblems } from './api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { defaults } from './usePracticeSettings';
import { isApiClientError } from '@/shared/api/errors';
import {
  ACTIVE_LANGUAGE_IDS,
  isActiveLanguage,
} from '../../shared/judgeCatalog.ts';
import type { Previous } from './accountDocument';
import type { PracticeSettings } from './usePracticeSettings';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';

export type PracticeDraft = {
  revision: number;
  language: JudgeLanguage | null;
  code: string;
};

function previous<T>(value: T, entries: [string, string][]): Previous<T> {
  return {
    value,
    remove: () => {
      try {
        for (const [key, raw] of entries)
          if (window.localStorage.getItem(key) === raw)
            window.localStorage.removeItem(key);
      } catch {
        /* The server copy is already committed. */
      }
    },
  };
}

export function previousDraft(
  problemId: string,
  identity: string,
  current: PracticeDraft,
) {
  if (identity === 'anonymous' || identity === 'previous-session') return;
  try {
    const key =
      'zoj.practiceDraft.' +
      encodeURIComponent(identity) +
      '.' +
      encodeURIComponent(problemId);
    const raw = window.localStorage.getItem(key);
    if (!raw) return;
    const old = JSON.parse(raw);
    if (typeof old?.code !== 'string' || !isActiveLanguage(old.language))
      return;
    const copy = previous<PracticeDraft>(
      { revision: 0, code: old.code, language: old.language },
      [[key, raw]],
    );
    if (
      !current.revision ||
      current.code !== old.code ||
      current.language !== old.language
    )
      return copy;
    copy.remove();
  } catch {
    /* Never discard an unreadable draft. */
  }
}

export function previousSettings(identity: string, current: PracticeSettings) {
  if (
    identity === 'anonymous' ||
    identity === 'previous-session' ||
    current.revision
  )
    return;
  // Only keys containing this authenticated account ID have an unambiguous owner.
  const entries: [string, string][] = [];
  const id = encodeURIComponent(identity);
  try {
    function get(key: string) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) entries.push([key, raw]);
      return raw;
    }
    const code_public = get('zoj.practiceCodePublic.' + id) === 'true';
    const accepted_only =
      get('zoj.practiceCodePublicOnlyWhenAccepted.' + id) === 'true';
    const templates: PracticeSettings['templates'] = {};
    for (const lang of ACTIVE_LANGUAGE_IDS) {
      const kind = get('zoj:submission-template:v1:' + id + ':' + lang);
      if (kind === 'basic' || kind === 'fast') templates[lang] = kind;
    }
    if (entries.length)
      return previous(
        { ...current, code_public, accepted_only, templates },
        entries,
      );
  } catch {
    /* Browsers may disable storage. */
  }
}

// Bring over other problems from this browser on sign-in. Revision zero makes
// imports create-only, even if a different device saves while this is running.
export async function importPreviousWorkspace(
  token: string,
  signal: AbortSignal,
) {
  const identity = tokenQueryIdentity(token);
  if (identity === 'anonymous' || identity === 'previous-session') return;
  const prefix = 'zoj.practiceDraft.' + encodeURIComponent(identity) + '.';
  const ids: string[] = [];
  try {
    const storage = window.localStorage;
    if (!storage.length) return;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (/^[1-9]\d{0,17}$/.test(id)) ids.push(id);
    }
  } catch {
    return;
  }
  async function transfer(
    path: string,
    copy?: Previous<PracticeDraft | PracticeSettings>,
  ) {
    if (!copy || signal.aborted) return;
    try {
      const response = await requestProblems<{ revision: number }>(path, {
        token,
        signal,
        method: 'PUT',
        body: copy.value,
      });
      if (Number.isSafeInteger(response.revision) && response.revision > 0)
        copy.remove();
    } catch (error) {
      // A conflict or inaccessible problem stays on this device for recovery.
      if (!isApiClientError(error) || ![404, 409, 422].includes(error.status))
        throw error;
    }
  }
  try {
    await transfer(
      '/me/practice-settings',
      previousSettings(identity, defaults),
    );
    for (const id of ids) {
      if (signal.aborted) return;
      await transfer(
        problemPath(id) + '/draft',
        previousDraft(id, identity, { revision: 0, language: null, code: '' }),
      );
    }
  } catch {
    /* Retry on the next visit, without removing the original. */
  }
}
