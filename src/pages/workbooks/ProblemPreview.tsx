import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import ProblemAlgorithms from '@/components/problem/ProblemAlgorithms';
import ProblemStatement from '@/components/problem/ProblemStatement';
import StatementLanguageSelect from '@/components/problem/StatementLanguageSelect';
import { ProblemTier } from '@/components/problem/ProblemTier';
import {
  getPracticeProblem,
  type ProblemSummary,
} from '@/domains/practice/api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import { ProblemsError, ProblemsLoading } from '@/pages/problems/parts';
import ModalDialog from '@/shared/ui/ModalDialog';
import '@zoj/problem-workspace-ui/styles.css';
import '@/pages/problems/ProblemDetail.css';

export default function ProblemPreview({
  problem,
  token,
  onClose,
}: {
  problem: ProblemSummary;
  token: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string>();
  const query = useQuery({
    queryKey: ['practice', 'problem', problem.id, tokenQueryIdentity(token)],
    queryFn: ({ signal }) => getPracticeProblem(problem.id, signal, token),
  });
  const data = query.data;
  const original = data?.default_language || 'ko';
  const translations = data?.statement_translations ?? {};
  const languages = [...new Set([original, ...Object.keys(translations)])];
  const language =
    selected && languages.includes(selected) ? selected : original;
  const document =
    language === original ? data : (translations[language] ?? data);
  return (
    <ModalDialog
      size="xl"
      onClose={onClose}
      aria-label="문제 미리보기"
      eyebrow={'문제 ' + formatProblemNumber(problem.id)}
      icon={<ProblemTier value={problem.difficulty} />}
      title={document?.title || problem.title}
      description={
        data &&
        [
          data.time_limit_ms != null &&
            '시간 ' + data.time_limit_ms / 1000 + '초',
          data.memory_limit_mb != null &&
            '메모리 ' + data.memory_limit_mb.toLocaleString('ko-KR') + ' MB',
          data.interactive && '인터랙티브',
          data.score_mode === 'ioi' && '부분 점수',
        ]
          .filter(Boolean)
          .join(' · ')
      }
    >
      {query.isPending ? (
        <ProblemsLoading>지문을 불러오고 있습니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="지문을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        data &&
        document && (
          <>
            {languages.length > 1 && (
              <div className="zoj-workspace-font-toolbar">
                <StatementLanguageSelect
                  languages={languages}
                  selected={language}
                  onChange={setSelected}
                />
              </div>
            )}
            <ProblemStatement
              problem={data}
              document={document}
              language={language}
            />
            <ProblemAlgorithms key={data.id} tags={data.algorithms} preview />
          </>
        )
      )}
    </ModalDialog>
  );
}
