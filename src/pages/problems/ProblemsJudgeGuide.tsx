import { JudgeGuideCommon } from '@zoj/judge-guide-ui';
import '@zoj/judge-guide-ui/styles.css';
import { Link } from 'react-router-dom';
import { problemsPages } from '@/shared/lib/pageTitle';

export default function ProblemsJudgeGuide() {
  return (
    <div className="problems-judge-guide">
      <header className="practice-page-heading">
        <h1>{problemsPages.judge.title}</h1>
      </header>
      <JudgeGuideCommon />
      <section className="practice-card problems-judge-help">
        <h2>문제를 풀 때 확인하세요</h2>
        <p>
          지원 언어와 시간·메모리 제한, 언어별 보정, 점수 방식은 문제마다 다를
          수 있습니다.
        </p>
        <p>
          제출 현황에서 채점 진행 상황과 결과를 볼 수 있습니다. 테스트 수와 개별
          테스트의 입력·정답·실패 위치는 공개하지 않습니다.
        </p>
        <div className="practice-toolbar">
          <Link className="practice-button" to="/problems/status">
            제출 현황
          </Link>
          <Link className="practice-button" to="/support/contact">
            문제집 문의
          </Link>
        </div>
      </section>
    </div>
  );
}
