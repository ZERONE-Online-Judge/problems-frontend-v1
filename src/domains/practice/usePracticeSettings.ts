import { createContext, useContext } from 'react';
export type PracticeSettings = {
  revision: number;
  code_public: boolean;
  accepted_only: boolean;
  statement_language: string;
  statement_font: number | null;
  editor_font: number;
  editor_height: number | null;
  layout: { ratio: number; statementHeight: number } | null;
  templates: Record<string, import('@zoj/code-editor').SubmissionTemplateKind>;
};
export const defaults: PracticeSettings = {
  revision: 0,
  code_public: false,
  accepted_only: false,
  statement_language: '',
  statement_font: null,
  editor_font: 14,
  editor_height: null,
  layout: null,
  templates: {},
};
export const Context = createContext<{
  settings: PracticeSettings;
  update: (patch: Partial<PracticeSettings>) => void;
  pending: boolean;
}>({ settings: defaults, update: () => {}, pending: false });
export function usePracticeSettings() {
  return useContext(Context);
}
