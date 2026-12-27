import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { grade, ranks, tiers } from '@/domains/practice/difficulty';
import { problemsPages } from '@/shared/lib/pageTitle';
import './TierGuide.css';

function catalog(min: number, max = min) {
  return (
    problemsPages.catalog.path +
    '?sort=difficulty_asc&min_level=' +
    min +
    '&max_level=' +
    max
  );
}

export default function TierGuide() {
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div>
          <h1>티어 안내</h1>
          <p>티어는 문제의 난이도를 나타냅니다.</p>
        </div>
        <Link className="practice-button" to="/problems?sort=difficulty_asc">
          난이도순으로 보기 <ArrowRight size={16} aria-hidden />
        </Link>
      </header>
      <div className="tier-guide">
        <section className="practice-card tier-ladder">
          <h2>티어 순서</h2>
          <p>
            브론즈 V부터 마스터 I까지 {tiers.length * ranks.length}단계입니다.
            각 줄에서 V부터 I까지 오른쪽으로 갈수록 어려워집니다. 브론즈 I
            다음은 실버 V입니다.
          </p>
          <table>
            <caption className="sr-only">
              티어별 난이도와 등급별 문제 목록
            </caption>
            <thead>
              <tr>
                <th scope="col">티어</th>
                {ranks.map((rank) => (
                  <th key={rank} scope="col">
                    {rank}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tiers.map((tier, index) => {
                const start = index * ranks.length + 1;
                return (
                  <tr key={tier}>
                    <th scope="row">
                      <Link
                        to={catalog(start, start + ranks.length - 1)}
                        aria-label={tier + ' 전체 문제'}
                      >
                        {tier} <ChevronRight aria-hidden size={14} />
                      </Link>
                    </th>
                    {ranks.map((rank, column) => {
                      const level = start + column;
                      const difficulty = grade(level);
                      return (
                        <td key={rank}>
                          <Link
                            to={catalog(level)}
                            aria-label={difficulty + ' 문제 보기'}
                          >
                            <ProblemTier problem={{ difficulty }} />
                          </Link>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p>
            티어 이름을 누르면 해당 티어 전체를, 방패를 누르면 해당 등급의
            문제를 볼 수 있습니다.
          </p>
        </section>
        <div className="tier-notes">
          <section className="practice-card">
            <h2>아이콘 읽는 법</h2>
            <div className="tier-example">
              <ProblemTier problem={{ difficulty: '골드 III' }} />
              <div>
                <h3>확정 티어</h3>
                <p>
                  방패의 색과 모양은 티어를, 로마 숫자는 등급을 뜻합니다. 이
                  방패는 골드 III입니다.
                </p>
              </div>
            </div>
            <div className="tier-example">
              <ProblemTier
                problem={{
                  difficulty: '골드 III',
                  difficulty_provisional: true,
                }}
              />
              <div>
                <h3>임시 티어</h3>
                <p>
                  시계가 붙은 방패는 solved.ac에서 난이도가 정해지기 전에 ZOJ가
                  배정한 임시 티어입니다.
                </p>
              </div>
            </div>
            <div className="tier-example">
              <ProblemTier problem={{ difficulty: null }} />
              <div>
                <h3>미정</h3>
                <p>
                  아직 티어가 없습니다. 난이도순으로 정렬하면 목록 끝에
                  표시됩니다.
                </p>
              </div>
            </div>
          </section>
          <section className="practice-card">
            <h2>티어는 어떻게 정하나요?</h2>
            <h3>처음 배정할 때</h3>
            <p>
              ZOJ에서 먼저 배정한 난이도는 모두 임시 티어로 표시합니다. 아직
              배정된 난이도가 없으면 미정으로 표시합니다.
            </p>
            <h3>solved.ac에서 기여하기</h3>
            <p>
              문제를 처음 해결하면 정답 안내에서 바로 기여할 수 있습니다. 이전에
              푼 문제는 문제 지문이나 내 제출 위의 기여 버튼을 눌러 주세요. 계정
              연동 후 풀이 기록이 반영되기까지 시간이 걸릴 수 있습니다.
            </p>
            <p>
              기여한 난이도는 제안입니다. solved.ac에서 문제 레벨을 정하면 ZOJ가
              약 3분마다 변경 사항을 확인해 자동으로 반영하고 시계 표시를
              뗍니다.
            </p>
            <small>
              해당 문제의 출제자와 심사자에게는 기여 버튼이 표시되지 않습니다.
            </small>
          </section>
        </div>
      </div>
    </>
  );
}
