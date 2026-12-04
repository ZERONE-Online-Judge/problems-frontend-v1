import { JudgeGuideCommon } from '@zoj/judge-guide-ui';
import '@zoj/judge-guide-ui/styles.css';
import { Link } from 'react-router-dom';

export default function ProblemsJudgeGuide() {
  return (
    <div className="problems-judge-guide">
      <header className="practice-page-heading">
        <p>ZOJ PROBLEMS</p>
        <h1>채점 안내</h1>
        <p>
          공용 채점 환경, 언어별 제한과 현재 장비에서 확인한 실행 기록을
          안내합니다.
        </p>
      </header>
      <JudgeGuideCommon />
      <section className="practice-card problems-judge-help">
        <h2>문제를 풀 때 확인하세요</h2>
        <p>
          문제마다 지원 언어, 기본 시간·메모리, 자동 보정과 점수 방식이 다를 수
          있습니다. 제출 전 문제의 지원 언어·채점 설정을 확인하세요.
        </p>
        <p>
          제출 현황에는 대기·준비·채점 상태와 최종 결과를 표시합니다. 테스트
          수와 개별 테스트의 입력·정답·실패 위치는 공개하지 않습니다.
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
