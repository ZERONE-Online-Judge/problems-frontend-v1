import { useId } from 'react';
import Select from '@/shared/ui/Select';
import { statementLanguageLabel } from '@/domains/problemManagement/statementLanguages';

export default function StatementLanguageSelect({
  languages,
  selected,
  defaultLanguage,
  onChange,
}: {
  languages: string[];
  selected: string;
  defaultLanguage: string;
  onChange: (language: string) => void;
}) {
  const id = useId();
  if (languages.length < 2) return null;
  return (
    <div className="zoj-workspace-font-control practice-detail-language">
      <label htmlFor={id}>지문 언어</label>
      <Select
        id={id}
        aria-label="지문 언어"
        value={selected}
        onChange={(e) => onChange(e.target.value)}
      >
        {languages.map((language) => (
          <option key={language} value={language}>
            {statementLanguageLabel(language)}
            {language === defaultLanguage ? ' · 기본' : ''}
          </option>
        ))}
      </Select>
    </div>
  );
}
