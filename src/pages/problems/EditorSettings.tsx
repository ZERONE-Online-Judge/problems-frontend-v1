import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LanguageServiceSwitch,
  type SubmissionTemplateKind,
} from '@zoj/code-editor';
import type { EditorTheme } from '@zoj/code-editor/theme';
import {
  editorQueryKey,
  usePersonalEditor,
  type PersonalEditor,
} from '@/domains/practice/accountProfile';
import {
  editorDraft,
  loadEditorCatalog,
  moveLanguage,
  prepareEditorSave,
  sameTemplates,
  savePersonalEditor,
  type Catalog,
  type Starter,
  type Palette,
} from '@/domains/practice/editorSettings';
import { templateLanguageService } from '@/shared/lib/languageService';
import CodeEditor from '@/shared/ui/CodeEditor';
import {
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  type ProblemsAccess,
} from './parts';
import './EditorSettings.css';

export default function EditorSettings({
  access,
  owner,
}: {
  access: ProblemsAccess;
  owner: string;
}) {
  return (
    <ProblemsGate access={access} action="코드 입력기 설정">
      {() => <SettingsLoader owner={owner} />}
    </ProblemsGate>
  );
}

function SettingsLoader({ owner }: { owner: string }) {
  const settings = usePersonalEditor(owner);
  const catalog = useQuery({
    queryKey: ['practice', 'editor-catalog'],
    queryFn: loadEditorCatalog,
    staleTime: Infinity,
  });
  if (!settings.data || !catalog.data) {
    if (settings.error || catalog.error)
      return (
        <ProblemsError
          error={settings.error || catalog.error}
          message="코드 입력기 설정을 불러오지 못했습니다."
          onRetry={() => {
            void settings.refetch();
            void catalog.refetch();
          }}
        />
      );
    return (
      <ProblemsLoading>코드 입력기 설정을 불러오는 중입니다.</ProblemsLoading>
    );
  }
  return <EditorForm initial={settings.data} catalog={catalog.data} />;
}

function themeColors(p: Palette) {
  return {
    '--code-bg': '#' + p.background,
    '--code-fg': '#' + p.foreground,
    '--code-gutter': '#' + p.gutter,
    '--code-line': '#' + p.line,
    '--code-keyword': '#' + p.keyword,
    '--code-flow': '#' + p.semantic.zojFlow,
    '--code-fn': '#' + p.semantic.zojFunction,
    '--code-variable': '#' + p.semantic.zojVariable,
    '--code-number': '#' + p.number,
  } as CSSProperties;
}

function Themes({
  palettes,
  selected,
  choose,
}: {
  palettes: Catalog['palettes'];
  selected: EditorTheme;
  choose: (id: EditorTheme) => void;
}) {
  const [dark, setDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setDark(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return (
    <section className="practice-card editor-appearance">
      <h2 id="editor-theme-title">코드 에디터 테마</h2>
      <p>문제집과 대회, 출제 에디터에서 같은 테마를 사용합니다.</p>
      <div
        id="editor-themes"
        role="radiogroup"
        aria-labelledby="editor-theme-title"
      >
        {([...Object.keys(palettes), 'system'] as EditorTheme[]).map((id) => {
          const palette =
            palettes[id === 'system' ? (dark ? 'dark' : 'light') : id];
          return (
            <label
              key={id}
              className="theme-option"
              style={themeColors(palette)}
            >
              <input
                type="radio"
                name="editor-theme"
                value={id}
                checked={id === selected}
                onChange={() => choose(id)}
              />
              <span className="theme-example" aria-hidden="true">
                <code>
                  <i>1</i>
                  <b>def</b> <strong>add</strong>(<em>a</em>, <em>b</em>):
                </code>
                <code>
                  <i>2</i>
                  {'  '}
                  <b>return</b> <em>a</em> + <em>b</em>
                </code>
                <code>
                  <i>3</i>
                  <em>x</em> = <strong>add</strong>(<u>2</u>, <u>3</u>)
                </code>
              </span>
              <span className="theme-label">
                {id === 'system' ? 'System' : palette.label}
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

function useUnsavedSettings(dirty: boolean, pending: boolean) {
  useEffect(() => {
    if (!dirty && !pending) return;
    function unload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    // React Router handles internal links without firing beforeunload.
    function navigate(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event
        .composedPath()
        .find((item) => item instanceof HTMLAnchorElement);
      if (
        !link ||
        link.closest('zoj-site-nav') ||
        link.target ||
        link.hasAttribute('download') ||
        link.origin !== location.origin ||
        link.pathname === location.pathname
      )
        return;
      if (
        !window.confirm(
          '저장하지 않은 설정이 있습니다. 변경 사항을 버리고 이동할까요?',
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener('beforeunload', unload);
    if (dirty) document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty, pending]);
}

type Options = Pick<PersonalEditor, 'order' | 'favorites' | 'theme'>;
type Templates = PersonalEditor['templates'];

function useEditorSaves(initial: PersonalEditor) {
  const client = useQueryClient();
  const confirmed = useRef(initial);
  // Both actions PUT a full document with a revision. Serialize them per
  // account and merge only the requested fields into the last successful PUT.
  const shared = {
    scope: { id: 'personal-editor:' + initial.account_id },
    networkMode: 'always' as const,
    retry: false,
    gcTime: 0,
  };
  async function write(patch: Options | { templates: Templates }) {
    const saved = await savePersonalEditor({ ...confirmed.current, ...patch });
    confirmed.current = saved;
    const queryKey = editorQueryKey(saved.account_id);
    await client.cancelQueries({ queryKey });
    client.setQueryData(queryKey, saved);
    return saved;
  }
  const options = useMutation({
    ...shared,
    mutationFn: (values: Options) => write(values),
  });
  const templates = useMutation({
    ...shared,
    mutationFn: (items: Templates) => write({ templates: items }),
  });
  return { options, templates };
}

function errorMessage(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError)
    ? error.message
    : '설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}

function EditorForm({
  initial,
  catalog,
}: {
  initial: PersonalEditor;
  catalog: Catalog;
}) {
  const saves = useEditorSaves(initial);
  const [draft, setDraft] = useState(() =>
    editorDraft(initial, catalog.languages),
  );
  const [language, setLanguage] = useState(
    () => draft.favorites[0] ?? draft.order[0],
  );
  const [index, setIndex] = useState(0);
  const [savedTemplates, setSavedTemplates] = useState(initial.templates);
  const dirty = catalog.languages.some(
    ({ id, templates }) =>
      !sameTemplates(
        draft.templates[id] ?? templates,
        savedTemplates[id] ?? templates,
      ),
  );
  const [notice, setNotice] = useState<{ error: boolean; message: string }>();
  const nameField = useRef<HTMLInputElement>(null);
  const codePanel = useRef<HTMLDivElement>(null);
  useUnsavedSettings(dirty || saves.options.isError, saves.options.isPending);
  const languages = new Map(catalog.languages.map((row) => [row.id, row]));
  const current = languages.get(language)!;
  const entries = draft.templates[language] ?? current.templates;
  const entry = entries[index];
  const binding = templateLanguageService(
    initial.account_id,
    language,
    draft.order.length * index + catalog.languages.indexOf(current) + 1,
  );

  function updateOptions(patch: Partial<Options>) {
    const { theme, order, favorites } = { ...draft, ...patch };
    const values = {
      theme: theme ?? 'dark',
      order,
      favorites: order.filter((id) => favorites.includes(id)),
    };
    setDraft((prev) => ({ ...prev, ...values }));
    saves.options.mutate(values);
  }
  function updateTemplates(templates: Templates) {
    setNotice(undefined);
    setDraft((prev) => ({ ...prev, templates }));
  }
  function replaceTemplates(items: Starter[]) {
    updateTemplates({ ...draft.templates, [language]: items });
  }
  function edit(patch: Partial<Starter>) {
    replaceTemplates(
      entries.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  function add() {
    const suffix = [1, 2, 3, 4, 5].find(
      (n) => !entries.some((item) => item.id === 'custom' + n),
    );
    if (!suffix || entries.length >= 5) return;
    replaceTemplates([
      ...entries,
      {
        id: ('custom' + suffix) as SubmissionTemplateKind,
        label: '내 코드 ' + suffix,
        code: '',
      },
    ]);
    setIndex(entries.length);
    requestAnimationFrame(() => nameField.current?.select());
  }
  function toggleFavorite(id: string, starred: boolean) {
    updateOptions({
      favorites: starred
        ? draft.favorites.filter((item) => item !== id)
        : [...draft.favorites, id],
    });
    requestAnimationFrame(() => {
      const star = document.getElementById('editor-star-' + id);
      star?.focus({ preventScroll: true });
      star?.scrollIntoView({ block: 'nearest' });
    });
  }
  async function saveTemplates() {
    const { data, invalid } = prepareEditorSave(draft, catalog.languages);
    if (invalid) {
      setLanguage(invalid.id);
      setIndex(invalid.index);
      setNotice({ error: true, message: invalid.message });
      requestAnimationFrame(() =>
        (invalid.labelInvalid
          ? nameField.current
          : codePanel.current?.querySelector('textarea')
        )?.focus(),
      );
      return;
    }
    setNotice(undefined);
    try {
      const saved = await saves.templates.mutateAsync(data.templates);
      setSavedTemplates(saved.templates);
      setDraft((prev) =>
        prev.templates === draft.templates
          ? { ...prev, templates: saved.templates }
          : prev,
      );
      setNotice({ error: false, message: '템플릿을 저장했습니다.' });
    } catch (error) {
      setNotice({ error: true, message: errorMessage(error) });
    }
  }

  return (
    <>
      <header className="practice-page-heading">
        <h1>코드 입력기</h1>
        <p>
          테마와 언어 즐겨찾기, 순서는 자동으로 저장됩니다. 템플릿을 수정한
          뒤에는 아래의 저장 버튼을 눌러 주세요.
        </p>
      </header>
      {saves.options.isError && (
        <div className="editor-notice editor-row" role="alert">
          {errorMessage(saves.options.error)}
          <button
            type="button"
            className="practice-button practice-button--compact"
            onClick={() => saves.options.mutate(saves.options.variables!)}
          >
            다시 시도
          </button>
        </div>
      )}
      <div className="editor-panels">
        <Themes
          palettes={catalog.palettes}
          selected={draft.theme}
          choose={(theme) => updateOptions({ theme })}
        />
        <section className="practice-card">
          <h2>제출 언어 순서</h2>
          <p>
            별표한 언어는 목록 위에 표시됩니다. 화살표로 각 목록의 순서를 바꿀
            수 있습니다.
          </p>
          <div id="editor-languages">
            {[true, false].map((starred) => {
              const group = draft.order.filter(
                (id) => draft.favorites.includes(id) === starred,
              );
              if (!group.length) return null;
              return (
                <div key={String(starred)}>
                  {draft.favorites.length > 0 && (
                    <h3>
                      {starred ? '즐겨찾기' : '다른 언어'} {group.length}
                    </h3>
                  )}
                  {group.map((id, i) => {
                    const title = languages.get(id)!.label;
                    return (
                      <div key={id} className="editor-language">
                        <button
                          type="button"
                          className="star"
                          id={'editor-star-' + id}
                          aria-pressed={starred}
                          aria-label={title + ' 즐겨찾기'}
                          onClick={() => toggleFavorite(id, starred)}
                        >
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            fill={starred ? 'currentColor' : 'none'}
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="m12 2 3.1 6.5 7.1 1-5.1 5 1.2 7L12 18.2l-6.3 3.3 1.2-7-5.1-5 7.1-1Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="language-name"
                          aria-pressed={id === language}
                          onClick={() => {
                            setLanguage(id);
                            setIndex(0);
                          }}
                        >
                          {title}
                        </button>
                        {[-1, 1].map((step) => (
                          <button
                            type="button"
                            key={step}
                            aria-label={
                              title + (step < 0 ? ' 위로' : ' 아래로')
                            }
                            disabled={!group[i + step]}
                            onClick={() =>
                              updateOptions({
                                order: moveLanguage(
                                  draft.order,
                                  id,
                                  group[i + step],
                                ),
                              })
                            }
                          >
                            {step < 0 ? '↑' : '↓'}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>
        <section className="practice-card template-box">
          <div className="editor-row">
            <h2>{current.label} 템플릿</h2>
            <button
              type="button"
              className="practice-button practice-button--compact"
              onClick={() => {
                const templates = { ...draft.templates };
                delete templates[language];
                updateTemplates(templates);
                setIndex(0);
              }}
            >
              기본값 복원
            </button>
          </div>
          <div className="editor-templates">
            {entries.map((item, i) => (
              <button
                type="button"
                key={item.id}
                className="practice-button"
                aria-pressed={index === i}
                onClick={() => setIndex(i)}
              >
                {item.label || '이름 없음'}
              </button>
            ))}
            <button
              type="button"
              className="practice-button"
              disabled={entries.length >= 5}
              onClick={add}
            >
              + 추가
            </button>
          </div>
          <p>
            기본과 빠른 입출력을 포함해 최대 5개까지 저장할 수 있습니다. (
            {entries.length}/5)
          </p>
          {entry && (
            <div ref={codePanel}>
              <label className="editor-label">
                템플릿 이름
                <input
                  ref={nameField}
                  maxLength={32}
                  autoComplete="off"
                  value={entry.label}
                  onChange={(e) => edit({ label: e.target.value })}
                />
              </label>
              <div className="editor-row">
                <strong>코드</strong>
                {binding && <LanguageServiceSwitch />}
              </div>
              <CodeEditor
                key={language + ':' + entry.id}
                language={language}
                languageService={binding}
                value={entry.code}
                preference={draft.theme}
                height={360}
                scrollAtEdges
                onChange={(code) => edit({ code })}
              />
              {entry.code.length > 32768 && (
                <p role="alert">
                  템플릿 코드는 32,768자까지 저장할 수 있습니다.
                </p>
              )}
            </div>
          )}
          <div className="template-actions">
            {entry && (
              <button
                type="button"
                className="practice-button practice-button--danger"
                onClick={() => {
                  replaceTemplates(entries.filter((_, i) => i !== index));
                  setIndex(Math.max(0, index - 1));
                }}
              >
                템플릿 삭제
              </button>
            )}
            <button
              type="button"
              className="practice-button practice-button--primary"
              disabled={!dirty || saves.templates.isPending}
              onClick={saveTemplates}
            >
              {saves.templates.isPending ? '저장 중…' : '저장'}
            </button>
          </div>
          {notice && (notice.error || !dirty) && (
            <p
              className="editor-notice"
              role={notice.error ? 'alert' : 'status'}
            >
              {notice.message}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
