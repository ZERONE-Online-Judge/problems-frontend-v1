import { languageProfile } from '../../shared/judgeCatalog.ts';
export function editorLanguageForJudgeLanguage(language: string) {
  return (
    languageProfile(language)?.monacoLanguage ??
    ({ c17: 'c', java17: 'java', python3: 'python' } as Record<string, string>)[
      language
    ] ??
    'plaintext'
  );
}
