import { usePracticeSettings } from '@/domains/practice/usePracticeSettings';
import { resolveStatementLanguage } from './statementLanguages';

export function useStatementLanguage(languages: string[], fallback: string) {
  const { settings, update } = usePracticeSettings();
  return [
    resolveStatementLanguage(settings.statement_language, languages, fallback),
    (language: string) => update({ statement_language: language }),
  ] as const;
}
