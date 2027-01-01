// Only reflow single-line archive citations. Leave free-form Markdown and HTML intact.
export function problemSourceParts(source: string) {
  const citation = /^(\[[^\r\n]+?\]\(https?:\/\/\S+\)) · (.+)$/iu.exec(
    source.trim(),
  );
  if (!citation) return null;

  const [, title, details] = citation;
  const license =
    /(?:^| · )(\[(?:CC-[\w.-]+|Apache-2\.0|UCPC 이용 조건)\]\(https?:\/\/\S+\))$/iu.exec(
      details,
    );
  return {
    title,
    details: details.slice(0, license?.index),
    license: license?.[1],
  };
}

export const sectionKeys = [
  'season',
  'stage',
  'division',
  'event_type',
] as const;
export type SectionKey = (typeof sectionKeys)[number];
export type SourceSection = Partial<Record<SectionKey, string>>;
export type SourceFilters = { series: string; year?: string } & SourceSection;
export type SourceYear = { year: number | null; end_year: number | null };
export type SourcePath = SourceYear & {
  series_id: number;
  name: string;
  sections: (SourceSection & { code?: string })[];
};

export function yearLabel({ year, end_year }: SourceYear) {
  return year ? String(year) + (end_year ? '–' + end_year : '') : '';
}

export function sourceUrl(filters: SourceFilters) {
  return '/problems/sources?' + new URLSearchParams(filters);
}

// A cross-listed problem may have a different code in each division.
export function sourceDisplay(path: SourcePath, selected?: SourceFilters) {
  const filters: SourceFilters = { series: String(path.series_id) };
  if (path.year) filters.year = String(path.year);
  const sections = path.sections.filter((part) =>
    sectionKeys.every((key) => !selected?.[key] || part[key] === selected[key]),
  );
  const parts = [path.name, yearLabel(path)].filter(Boolean);
  for (const key of sectionKeys) {
    const value = sections[0]?.[key];
    if (value && sections.every((s) => s[key] === value)) {
      filters[key] = value;
      if (key !== 'event_type' && !parts.includes(value)) parts.push(value);
    }
  }
  const codes = sections
    .map((s) =>
      [
        !filters.season && s.season,
        !filters.stage && s.stage,
        !filters.division && s.division,
        s.code,
      ]
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean);
  if (codes.length) parts.push([...new Set(codes)].join(' / '));
  return { parts, url: sourceUrl(filters) };
}

// Only omit exact, standalone archive labels already shown by the structured path.
// Never rewrite a URL, attribution link, author line or multi-line Markdown.
export function sourceCitation(text: string, path: SourcePath, label: string) {
  if (/[\r\n]/.test(text)) return text;
  const year = yearLabel(path);
  const names = new Set([
    label,
    [path.name, year].filter(Boolean).join(' '),
    [year, path.name].filter(Boolean).join(' '),
  ]);
  const parts = problemSourceParts(text);
  if (parts) {
    const details = parts.details
      .split(' · ')
      .filter((value) => !names.has(value));
    return [parts.title, ...details, parts.license].filter(Boolean).join(' · ');
  }
  if (names.has(text.trim())) return '';
  const link = /^\[([^\]]+)\]\((https?:\/\/[^\s]+)\)$/.exec(text.trim());
  if (
    link &&
    (names.has(link[1]) ||
      path.sections.some(
        (s) =>
          s.code &&
          [label, s.division, s.code + '번 문제']
            .filter(Boolean)
            .join(' · ') === link[1],
      ))
  )
    return '[원문 보기](' + link[2] + ')';
  // Older imports put the original division codes in a single inline credit.
  if (year && path.sections.length && path.sections.every((s) => s.code)) {
    const entry = [
      path.name,
      year,
      path.sections
        .map((s) => [s.division, s.code].filter(Boolean).join(' '))
        .join(' · '),
    ].join(' ');
    const credit = ' · ' + entry + ' · ';
    if (text.includes(credit)) return text.replace(credit, ' · ');
  }
  return text;
}
