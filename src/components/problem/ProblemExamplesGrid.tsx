import { StatementExamples } from '@zoj/problem-workspace-ui';
import type { ProblemExample } from '@/domains/problemManagement/types';
import MarkdownPreview from '@/shared/ui/MarkdownPreview';
import { SvgIcon } from '@/utils/Icons';

type ProblemExamplesGridProps = {
  examples: ProblemExample[];
};

export default function ProblemExamplesGrid({
  examples,
}: ProblemExamplesGridProps) {
  return (
    <StatementExamples
      examples={examples}
      copyIcon={<SvgIcon name="clipboard" size={14} />}
      renderNote={(note) => <MarkdownPreview statement={note} />}
    />
  );
}
