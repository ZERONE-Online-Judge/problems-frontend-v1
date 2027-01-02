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

test('collapse only aliases of the displayed edition and round', () => {
  const heading = '[Problem](https://example.org/p)';
  const license =
    '[Public-Domain-Mark-1.0](https://creativecommons.org/about/pdm)';
  for (const [name, stage, alias] of [
    ['Google Code Jam', 'Round 1B', 'Google Code Jam 2008 Round 1B'],
    ['BOI', 'Day 2', 'Baltic Olympiad in Informatics (BOI) 2008, Day 2'],
    ['Swedish PO', 'Onlinekval', 'Programmeringsolympiadens onlinekval 2008'],
    ['ICPC NAQ', 'Qualifier', '2008 ICPC North America Qualifier'],
  ]) {
    const path = {
      series_id: 1,
      name,
      year: 2008,
      end_year: null,
      sections: [{ stage }],
    };
    const credit = [heading, 'Author', alias, license].join(' · ');
    const result = sourceCitation(credit, path, '2008 ' + name);
    assert.deepEqual(problemSourceParts(result), {
      title: heading,
      details: 'Author',
      license,
    });
    const other = credit.replace('2008', '2009');
    assert.equal(sourceCitation(other, path, '2008 ' + name), other);
    const jury = credit.replace(alias, alias + ' Jury');
    assert.equal(sourceCitation(jury, path, '2008 ' + name), jury);
  }
});

test('link the original problem title to its PLU booklet page', () => {
  const path = {
    series_id: 1,
    name: 'PLU',
    year: 2014,
    end_year: null,
    sections: [],
  };
  const url = '(https://www.cs.plu.edu/contest.pdf#page=3)';
  const original = '[2014 PLU High School Programming Contest]' + url;
  assert.equal(
    sourceCitation(original, path, '2014 PLU', 'Cats'),
    '[Cats]' + url,
  );
  assert.equal(sourceCitation(original, path, '2014 PLU'), original);
});

test('preserve extra location, round, year and author information', () => {
  const path = {
    series_id: 1,
    name: 'ICPC NA Regional',
    year: 2017,
    end_year: null,
    sections: [],
  };
  const heading = '[Problem](https://example.org/p) · Marc Furon · ';
  const original =
    heading + '2017 ACM ICPC North Central North America Regional Contest';
  assert.equal(
    sourceCitation(original, path, '2017 ICPC NA Regional'),
    heading + 'North Central',
  );
  const other = original.replace('2017', '2021');
  assert.equal(sourceCitation(other, path, '2017 ICPC NA Regional'), other);
  const plu = { ...path, name: 'PLU' };
  const book =
    '(https://www.cs.plu.edu/contest.pdf#page=3) · © A+ Computer Science';
  assert.equal(
    sourceCitation(
      '[2017 PLU High School Programming Contest]' + book,
      plu,
      '2017 PLU',
      'Cats',
    ),
    '[Cats]' + book,
  );
});

test('hide archive slugs only when the title is already shown', () => {
  const path = {
    series_id: 1,
    name: 'Google Code Jam',
    year: 2008,
    end_year: null,
    sections: [{ stage: 'APAC Semifinal', code: 'apocalypse_soon' }],
  };
  const parts = ['Google Code Jam', '2008', 'APAC Semifinal'];
  assert.deepEqual(
    sourceDisplay(path, undefined, 'Apocalypse Soon').parts,
    parts,
  );
  assert.deepEqual(sourceDisplay(path).parts, [...parts, 'apocalypse_soon']);
  path.sections[0].code = 'A';
  assert.deepEqual(sourceDisplay(path, undefined, 'A').parts, [...parts, 'A']);
});
