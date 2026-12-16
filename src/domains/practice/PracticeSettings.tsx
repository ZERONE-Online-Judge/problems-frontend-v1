import {
  Context,
  defaults,
  type PracticeSettings,
} from './usePracticeSettings';
import { useMemo, type ReactNode } from 'react';
import {
  WorkspacePreferenceProvider,
  WORKSPACE_STATEMENT_FONT_SIZE_KEY,
  WORKSPACE_EDITOR_FONT_SIZE_KEY,
  WORKSPACE_LAYOUT_KEY,
  WORKSPACE_EDITOR_HEIGHT_KEY,
  type WorkspacePreferences,
} from '@zoj/problem-workspace-ui';
import { useAccountDocument } from './accountDocument';
import { previousSettings } from './previousWorkspace';

const fields: Record<string, keyof PracticeSettings> = {
  [WORKSPACE_STATEMENT_FONT_SIZE_KEY]: 'statement_font',
  [WORKSPACE_EDITOR_FONT_SIZE_KEY]: 'editor_font',
  [WORKSPACE_LAYOUT_KEY]: 'layout',
  [WORKSPACE_EDITOR_HEIGHT_KEY]: 'editor_height',
};

export function PracticeSettingsProvider({
  token,
  children,
}: {
  token?: string;
  children: ReactNode;
}) {
  const {
    value: settings,
    status,
    update,
    load,
    retry,
  } = useAccountDocument({
    token,
    path: '/me/practice-settings',
    initial: defaults,
    delay: 150,
    previous: previousSettings,
  });
  const preferences = useMemo<WorkspacePreferences>(
    () => ({
      read: (key) => settings[fields[key]],
      write: (key, value) => {
        if (fields[key]) update({ [fields[key]]: value });
      },
    }),
    [settings, update],
  );
  const pending = status === 'loading' || status === 'loadError';
  return (
    <Context.Provider value={{ settings, update, pending }}>
      <WorkspacePreferenceProvider value={preferences}>
        {(status === 'loadError' ||
          status === 'error' ||
          status === 'conflict') && (
          <p role="alert" className="practice-sync-warning">
            {status === 'conflict'
              ? '다른 화면에서 풀이 설정이 변경됐습니다.'
              : status === 'loadError'
                ? '풀이 설정을 불러오지 못했습니다.'
                : '풀이 설정을 저장하지 못했습니다.'}
            <button type="button" onClick={status === 'error' ? retry : load}>
              {status === 'conflict' ? '서버 설정 불러오기' : '다시 시도'}
            </button>
          </p>
        )}
        {children}
      </WorkspacePreferenceProvider>
    </Context.Provider>
  );
}
