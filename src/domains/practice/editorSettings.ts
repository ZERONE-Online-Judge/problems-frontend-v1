import { protectFrontendWrite } from '@zoj/frontend-update-ui';
import type { EditorTheme } from '@zoj/code-editor/theme';
import type { PersonalEditor } from './accountProfile';

export type Starter = PersonalEditor['templates'][string][number];
export type Language = { id: string; label: string; templates: Starter[] };
export type Palette = {
  label: string;
  background: string;
  foreground: string;
  gutter: string;
  line: string;
  keyword: string;
  number: string;
  semantic: { zojVariable: string; zojFunction: string; zojFlow: string };
};
export type Catalog = {
  languages: Language[];
  palettes: Record<Exclude<EditorTheme, 'system'>, Palette>;
};

const origin = import.meta.env.VITE_ZOJ_SSO_ORIGIN;

export async function loadEditorCatalog({
  signal,
}: {
  signal: AbortSignal;
}): Promise<Catalog> {
  async function read(name: string) {
    const result = await fetch(
      new URL('/static/editor-' + name + '.json', origin),
      { signal, credentials: 'omit', cache: 'no-cache' },
    );
    if (!result.ok) throw Error('코드 입력기 정보를 불러오지 못했습니다.');
    return result.json();
  }
  const [languages, palettes] = await Promise.all([
    read('defaults'),
    read('themes'),
  ]);
  return { languages, palettes };
}

export function editorDraft(state: PersonalEditor, languages: Language[]) {
  const ids = new Set(languages.map(({ id }) => id));
  const order = [...new Set([...state.order, ...ids])].filter((id) =>
    ids.has(id),
  );
  return {
    ...state,
    order,
    theme: state.theme ?? 'dark',
    favorites: order.filter((id) => state.favorites.includes(id)),
  };
}

// Swap within the active group without disturbing the hidden group's positions.
export function moveLanguage(order: string[], id: string, target: string) {
  return order.map((item) =>
    item === id ? target : item === target ? id : item,
  );
}

export function sameTemplates(a: Starter[], b: Starter[]) {
  return (
    a.length === b.length &&
    a.every(({ id, label, code }, index) => {
      const other = b[index];
      return id === other.id && label === other.label && code === other.code;
    })
  );
}

export function prepareEditorSave(
  state: PersonalEditor,
  languages: Language[],
) {
  const templates: PersonalEditor['templates'] = {};
  for (const language of languages) {
    const entries = state.templates[language.id];
    if (!entries) continue;
    const names = new Set<string>();
    const cleaned = entries.map((item) => ({
      ...item,
      label: item.label.trim(),
    }));
    for (const [index, item] of cleaned.entries()) {
      const name = item.label.toLowerCase();
      const labelInvalid = !name || names.has(name);
      if (labelInvalid || !item.code.trim() || item.code.length > 32768) {
        return {
          invalid: {
            id: language.id,
            index,
            labelInvalid,
            message: labelInvalid
              ? '템플릿 이름을 비워 두거나 중복해서 사용할 수 없습니다.'
              : !item.code.trim()
                ? '템플릿 코드를 입력해 주세요.'
                : '템플릿 코드는 32,768자까지 저장할 수 있습니다.',
          },
        };
      }
      names.add(name);
    }
    if (!sameTemplates(cleaned, language.templates))
      templates[language.id] = cleaned;
  }
  return {
    data: {
      ...state,
      favorites: state.order.filter((id) => state.favorites.includes(id)),
      templates,
    },
  };
}

export async function savePersonalEditor(
  data: PersonalEditor,
): Promise<PersonalEditor> {
  const init: RequestInit = {
    method: 'PUT',
    credentials: 'include',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  };
  const release = protectFrontendWrite(init);
  try {
    const response = await fetch(new URL('/api/account/editor', origin), init);
    const result = await response.json();
    if (!response.ok || result.data?.account_id !== data.account_id) {
      throw Error(result.error?.message || '설정을 저장하지 못했습니다.');
    }
    return result.data;
  } finally {
    release();
  }
}
