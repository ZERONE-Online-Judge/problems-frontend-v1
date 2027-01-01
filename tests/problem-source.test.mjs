import assert from 'node:assert/strict';
import test from 'node:test';
import {
  problemSourceParts,
  sourceCitation,
  sourceDisplay,
} from '../src/domains/practice/problemSource.ts';

test('keep title and license links whole and preserve attribution order', () => {
  const title = '[Cup · A](https://example.org/problem_(1))';
  const details = 'Johan Sannemo · Principles of Algorithmic Problem Solving';
  const license =
    '[CC-BY-SA-3.0](https://creativecommons.org/licenses/by-sa/3.0/)';
  assert.deepEqual(problemSourceParts([title, details, license].join(' · ')), {
    title,
    details,
    license,
  });
  assert.equal(problemSourceParts(title + ' · ' + details).details, details);
  assert.equal(problemSourceParts(title + ' · ' + license).details, '');
  assert.equal(problemSourceParts(title), null);
  assert.equal(problemSourceParts(title + ' · author\nNotes'), null);
  assert.equal(problemSourceParts('Cup · <a href="/problem">Source</a>'), null);
});

test('a problem shared by two divisions has one path with the exact original codes', () => {
  const path = {
    series_id: 3,
    name: 'CCC',
    year: 2016,
    end_year: null,
    sections: [
      { division: 'Junior', code: 'J5' },
      { division: 'Senior', code: 'S2' },
    ],
  };
  assert.deepEqual(sourceDisplay(path), {
    parts: ['CCC', '2016', 'Junior J5 / Senior S2'],
    url: '/problems/sources?series=3&year=2016',
  });
  assert.deepEqual(sourceDisplay(path, { series: '3', division: 'Senior' }), {
    parts: ['CCC', '2016', 'Senior', 'S2'],
    url: '/problems/sources?series=3&year=2016&division=Senior',
  });
  const title = '[Tandem Bicycle](https://example.org/ccc)';
  const license = '[CC-BY-NC-4.0](https://example.org/terms)';
  assert.equal(
    sourceCitation(
      [title, 'University of Waterloo', 'CCC 2016', license].join(' · '),
      path,
      '2016 CCC',
    ),
    [title, 'University of Waterloo', license].join(' · '),
  );
  assert.deepEqual(
    sourceDisplay({ ...path, year: 2025, end_year: 2026, sections: [] }).parts,
    ['CCC', '2025–2026'],
  );
});

test('omit redundant contest links and keep independent titles and credits', () => {
  const path = {
    series_id: 1,
    name: 'HEPC',
    year: 2026,
    end_year: null,
    sections: [{ division: 'COSS', code: 'A' }],
  };
  assert.equal(
    sourceCitation(
      '[2026 HEPC · COSS · A번 문제](https://contest.zoj.kr/contests/1/problems/2?divisionId=3)',
      path,
      '2026 HEPC',
    ),
    '',
  );
  assert.equal(
    sourceCitation(
      '[2026 HEPC](https://contest.zoj.kr/contests/1)',
      path,
      '2026 HEPC',
    ),
    '',
  );
  const original = '[Original title](https://example.org/1)';
  assert.equal(sourceCitation(original, path, '2026 HEPC'), original);
  const prose = '2026 HEPC\n[제작자](https://example.org/person)';
  assert.equal(sourceCitation(prose, path, '2026 HEPC'), prose);
  assert.equal(sourceCitation('2026 HEPC', path, '2026 HEPC'), '');
});

test('older HTML credits keep authors and outbound links without repeating the path', () => {
  const path = {
    series_id: 1,
    name: 'HEPC',
    year: 2025,
    end_year: null,
    sections: [
      { division: 'COSS', code: 'D' },
      { division: 'Open', code: 'J' },
    ],
  };
  const link = '<a href="https://example.org/archive">원문</a>';
  assert.equal(
    sourceCitation(
      '학교 · HEPC 2025 COSS D · Open J · 출제 writer · ' + link,
      path,
      '2025 HEPC',
    ),
    '학교 · 출제 writer · ' + link,
  );
  assert.deepEqual(
    sourceDisplay({
      ...path,
      name: 'ZOAC',
      sections: [{ division: 'ZOAC', code: 'B' }],
    }).parts,
    ['ZOAC', '2025', 'B'],
  );
});
