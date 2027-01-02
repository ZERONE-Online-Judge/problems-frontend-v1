// Only reflow single-line archive citations. Leave free-form Markdown and HTML intact.
export function problemSourceParts(source: string) {
  const citation = /^(\[[^\r\n]+?\]\(https?:\/\/\S+\)) · (.+)$/iu.exec(
    source.trim(),
  );
  if (!citation) return null;

  const [, title, details] = citation;
  const license =
    /(?:^| · )(\[(?:CC-[\w.-]+|Apache-2\.0|Public-Domain-Mark-1\.0|UCPC 이용 조건)\]\(https?:\/\/\S+\))$/iu.exec(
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
export function sourceDisplay(
  path: SourcePath,
  selected?: SourceFilters,
  originalTitle?: string,
) {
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
  // Some archive IDs are just a slug of the title linked directly above the path.
  const titleKey = originalTitle?.toLowerCase().replace(/[^a-z0-9]/gu, '');
  const codes = sections
    .map((s) =>
      [
        !filters.season && s.season,
        !filters.stage && s.stage,
        !filters.division && s.division,
        s.code &&
        /^[a-z][a-z0-9_-]{2,}$/u.test(s.code) &&
        s.code.replace(/[_-]/gu, '') === titleKey
          ? undefined
          : s.code,
      ]
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean);
  if (codes.length) parts.push([...new Set(codes)].join(' / '));
  return { parts, url: sourceUrl(filters) };
}

// Compare whole credit fields, including their year and stage. Never shorten the
// actual author text, original title, license or a separate event's citation.
function citationKey(text: string) {
  return text
    .toLowerCase()
    .replace(
      /north central north america and southern california icpc regional contest/u,
      'icpc ncna / socal',
    )
    .replace(/icpc north american? qualifier(?: contest)?/u, 'icpc naq')
    .replace(/icpc north america championship/u, 'icpc nac')
    .replace(
      /icpc pacific northwest regional programming contest/u,
      'icpc pacific northwest',
    )
    .replace(
      /virginia tech high school programming contest/u,
      'virginia tech hs contest',
    )
    .replace(/calgary collegiate programming contest/u, 'calgary cpc')
    .replace(
      /atlantic canadian preliminary contest/u,
      'atlantic canadian prelim',
    )
    .replace(
      /northwestern europe (?:regional|programming) contest \(nwerc\)/u,
      'nwerc',
    )
    .replace(
      /united kingdom and ireland programming contest \(ukiepc\)/u,
      'ukiepc',
    )
    .replace(/baltic olympiad in informatics(?: \(boi\))?/u, 'boi')
    .replace(/^programmeringsolympiadens\b/u, 'swedish po')
    .replace(
      /^baylor competitive learning course$/u,
      'baylor competitive learning',
    )
    .replace(/ programming contest\b/u, ' contest')
    .replace(/practice session/u, 'practice')
    .replace(
      /^(.*?)\b((?:19|20)\d\d(?:[-–](?:19|20)\d\d)?)\b(.*)$/u,
      '$2 $1 $3',
    )
    .replace(/^(\d{4})–(\d{4})/u, '$1-$2')
    .replace(/[(),]| - /gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

function editionNames(path: SourcePath, label: string) {
  const year = yearLabel(path);
  const names = [label, [path.name, year].filter(Boolean).join(' ')];
  for (const section of path.sections) {
    if (section.stage) {
      names.push([path.name, year, section.stage].filter(Boolean).join(' '));
    }
  }
  return new Set(names.map(citationKey));
}

// Omit standalone contest labels and links already represented by the source path.
// Keep independent credits, licenses, original problem links and free-form text.
export function sourceCitation(
  text: string,
  path: SourcePath,
  label: string,
  originalTitle?: string,
) {
  if (/[\r\n]/.test(text)) return text;
  const year = yearLabel(path);
  const names = new Set([
    label,
    [path.name, year].filter(Boolean).join(' '),
    [year, path.name].filter(Boolean).join(' '),
  ]);
  // PLU archive links name the booklet. Keep the page URL and use the problem's own title.
  if (
    path.name === 'PLU' &&
    originalTitle?.trim() &&
    text.startsWith(
      `[${year} PLU High School Programming Contest](https://www.cs.plu.edu/`,
    ) &&
    !/[\r\n]/u.test(originalTitle)
  ) {
    const title = originalTitle.trim().replace(/[\\[\]_*~`$<>]/gu, '\\$&');
    text = '[' + title + text.slice(text.indexOf(']('));
  }
  const parts = problemSourceParts(text);
  if (parts) {
    const editions = editionNames(path, label);
    const details = parts.details.split(' · ').map((value) => {
      if (editions.has(citationKey(value))) return '';
      // A regional qualifier or practice date can be more specific than the path.
      if (year && path.name === 'ICPC NA Regional') {
        const region =
          /^(\d{4}) (?:ACM )?ICPC (.+) North America Regional(?: Contest)?$/u.exec(
            value,
          );
        if (region?.[1] === year) return region[2];
        const practice =
          /^(\d{4}) ICPC North America Regionals Practice \((.+)\)$/u.exec(
            value,
          );
        if (
          practice?.[1] === year &&
          path.sections.some((s) => s.event_type === 'practice')
        )
          return practice[2];
      }
      if (
        year &&
        path.name === 'Swedish PO' &&
        value.startsWith('Programmeringsolympiadens KATT ' + year + ' - ')
      )
        return value.replace(
          'Programmeringsolympiadens KATT ' + year + ' - ',
          'KATT ',
        );
      if (
        year &&
        path.name === 'Waterloo Contest' &&
        value.startsWith('Waterloo Programming Contest ' + year + '-')
      )
        return value.slice('Waterloo Programming Contest '.length);
      return value;
    });
    return [parts.title, ...details, parts.license].filter(Boolean).join(' · ');
  }
  if (names.has(text.trim())) return '';
  const link = /^\[([^\]]+)\]\(https?:\/\/[^\s]+\)$/.exec(text.trim());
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
    return '';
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
