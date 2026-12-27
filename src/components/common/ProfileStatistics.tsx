import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { problemPath, requestProblems } from '@/domains/practice/api';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import { submissionLanguageFamilies } from '@/domains/practice/submissionFilters';
import { submissionStatusLabel } from '@/domains/submissionScoreboard/status';
import { ProfileContests } from './ProfileContests';
import { ProfileActivity } from './ProfileActivity';
import { SolvedRatingSummary } from './SolvedAccount';
import { ProfileRating, RatingSummary, TopProblems } from './ProfileRating';
import { ProblemsPager } from './ProblemsPager';
import {
  profilePath,
  pageSize,
  type Pages,
  type Profile,
} from '@/domains/practice/publicProfile';

const verdicts = [
  'accepted',
  'partial',
  'wrong_answer',
  'time_limit_exceeded',
  'memory_limit_exceeded',
  'output_limit_exceeded',
  'runtime_error',
  'compile_error',
];

function Verdicts({ profile: p }: { profile: Profile }) {
  return (
    <section className="solver-verdicts">
      <h3>제출 결과</h3>
      <dl>
        {verdicts.map((key) => (
          <div key={key} data-verdict={key}>
            <dt>
              {key === 'partial' ? '부분 정답' : submissionStatusLabel(key)}
            </dt>
            <dd>{(p.verdict_counts[key] ?? 0).toLocaleString('ko-KR')}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Languages({
  profile,
  close,
}: {
  profile: Profile;
  close: () => void;
}) {
  return (
    <section className="solver-languages">
      <h3>언어별 통계</h3>
      {!profile.languages.length ? (
        <p className="solver-empty">아직 제출 기록이 없습니다.</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>언어</th>
                <th>제출</th>
                <th>정답</th>
                <th>푼 문제</th>
                <th>정답률</th>
              </tr>
            </thead>
            <tbody>
              {profile.languages.map((row) => {
                const label = submissionLanguageFamilies.find(
                  (l) => l.value === row.family,
                )?.label;
                const params = new URLSearchParams({
                  handle: profile.handle,
                  language_family: row.family,
                });
                return (
                  <tr key={row.family}>
                    <th scope="row">
                      {label ? (
                        <Link to={'/problems/status?' + params} onClick={close}>
                          {label}
                        </Link>
                      ) : (
                        '기타'
                      )}
                      <div className="solver-track">
                        <span
                          style={{
                            width:
                              (row.submission_count /
                                profile.submission_count) *
                                100 +
                              '%',
                          }}
                        />
                      </div>
                    </th>
                    <td>{row.submission_count.toLocaleString('ko-KR')}</td>
                    <td>{row.accepted_count.toLocaleString('ko-KR')}</td>
                    <td>{row.solved_count.toLocaleString('ko-KR')}</td>
                    <td>
                      {(
                        (100 * row.accepted_count) /
                        row.submission_count
                      ).toFixed(1)}
                      %
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="solver-note">
            막대는 전체 제출에서 해당 언어가 차지하는 비율입니다. 한 문제를 여러
            언어로 맞히면 각 언어에 한 번씩 집계합니다.
          </p>
        </>
      )}
    </section>
  );
}

function ProblemLists({
  profile,
  close,
}: {
  profile: Profile;
  close: () => void;
}) {
  const [solvedPage, setSolvedPage] = useState(0);
  const [unsolvedPage, setUnsolvedPage] = useState(0);
  const first = solvedPage === 0 && unsolvedPage === 0;
  const query = useQuery({
    queryKey: [
      'practice',
      'profile-problems',
      profile.handle,
      solvedPage,
      unsolvedPage,
    ],
    queryFn: ({ signal }) =>
      requestProblems<Pages>(
        profilePath(profile.handle) +
          '&problems_only=true&unsolved_offset=' +
          unsolvedPage * pageSize +
          '&offset=' +
          solvedPage * pageSize,
        { signal },
      ),
    enabled: !first,
    placeholderData: (prev) => prev ?? profile,
    retry: false,
  });
  const data = first ? profile : (query.data ?? profile);
  return (
    <div className="solver-lists">
      {!first && query.isError ? (
        <div role="alert">
          문제 목록을 불러올 수 없습니다.{' '}
          <button type="button" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      ) : (
        [true, false].map((solved) => {
          const problems = solved ? data.problems : data.unsolved_problems;
          const total = solved ? data.solved_count : data.unsolved_count;
          const title = solved ? '푼 문제' : '시도했지만 풀지 못한 문제';
          return (
            <section key={title} data-solved={solved}>
              <h3>
                {title} <span>{total.toLocaleString('ko-KR')}개</span>
              </h3>
              {total ? (
                <ol
                  className="solver-list"
                  aria-busy={!first && query.isFetching}
                >
                  {problems.map((problem) => (
                    <li key={problem.id}>
                      <Link
                        to={problemPath(problem.id)}
                        onClick={close}
                        title={problem.title}
                      >
                        <span>{formatProblemNumber(problem.id)}</span>
                        <ProblemTier problem={problem} />
                        <span>{problem.title}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="solver-empty">
                  {solved
                    ? '아직 푼 공개 문제가 없습니다.'
                    : '아직 해결하지 못한 문제가 없습니다.'}
                </p>
              )}
              <ProblemsPager
                label={title + ' 페이지'}
                page={solved ? solvedPage : unsolvedPage}
                count={problems.length}
                pageSize={pageSize}
                total={total}
                disabled={!first && query.isPlaceholderData}
                onPageChange={solved ? setSolvedPage : setUnsolvedPage}
              />
            </section>
          );
        })
      )}
    </div>
  );
}

const sections = ['개요', '레이팅', '언어', '대회'] as const;

export function ProfileStatistics({
  profile: p,
  close,
}: {
  profile: Profile;
  close: () => void;
}) {
  const [section, setSection] = useState<(typeof sections)[number]>('개요');
  return (
    <>
      <nav className="solver-tabs" aria-label="프로필 메뉴">
        {sections.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={section === name}
            onClick={() => setSection(name)}
          >
            {name}
          </button>
        ))}
        <Link
          className="solver-all"
          to={'/problems/status?handle=' + encodeURIComponent(p.handle)}
          onClick={close}
        >
          제출 현황 <ArrowUpRight size={16} aria-hidden />
        </Link>
      </nav>
      <div className="solver-content" key={section}>
        {p.solved_ac ? (
          <SolvedRatingSummary data={p.solved_ac} />
        ) : (
          <RatingSummary rating={p.rating} />
        )}
        {section === '개요' && (
          <>
            <dl className="solver-counts">
              <div>
                <dt>해결 수 순위</dt>
                <dd>{p.rank ? p.rank.toLocaleString('ko-KR') + '위' : '—'}</dd>
              </div>
              <div>
                <dt>푼 문제</dt>
                <dd>{p.solved_count.toLocaleString('ko-KR')}개</dd>
              </div>
              <div>
                <dt>미해결</dt>
                <dd>{p.unsolved_count.toLocaleString('ko-KR')}개</dd>
              </div>
              <div>
                <dt>제출</dt>
                <dd>{p.submission_count.toLocaleString('ko-KR')}건</dd>
              </div>
            </dl>
            <div className="solver-overview">
              <ProfileActivity
                today={p.today}
                streak={p.streak}
                activity={p.activity}
              />
              <Verdicts profile={p} />
            </div>
            <ProblemLists profile={p} close={close} />
            <p className="solver-note">
              공개 문제에서 채점이 끝난 제출만 집계합니다. 푼 문제 수가 같으면
              공동 순위입니다.
            </p>
          </>
        )}
        {section === '레이팅' &&
          (p.solved_ac ? (
            <div className="solver-rating-details">
              <p className="solver-note">
                레이팅은 solved.ac에서 계산합니다. 아래 목록은 ZOJ에서 해결한
                문제를 ZOJ 난이도순으로 보여줍니다.
              </p>
              <TopProblems
                problems={p.rating.top_problems}
                close={close}
                linked
              />
            </div>
          ) : (
            <ProfileRating rating={p.rating} today={p.today} close={close} />
          ))}
        {section === '대회' && <ProfileContests handle={p.handle} />}
        {section === '언어' && <Languages profile={p} close={close} />}
      </div>
    </>
  );
}
