export const statementLanguageLabels: Record<string, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
  ru: 'Русский',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
};
export const statementLanguageLabel = (language: string) =>
  statementLanguageLabels[language] || language;
export function resolveStatementLanguage(
  preferred: string,
  languages: string[],
  fallback: string,
) {
  return languages.includes(preferred)
    ? preferred
    : languages.includes(fallback)
      ? fallback
      : languages[0] || fallback;
}
