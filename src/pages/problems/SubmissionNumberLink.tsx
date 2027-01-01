import { Link } from 'react-router-dom';

export function SubmissionNumberLink({ value }: { value?: number }) {
  if (!value) return <>—</>;
  return (
    <Link
      to={`/problems/status?submission_id=${value}`}
      title={`제출 #${value} 보기`}
    >
      {value}
    </Link>
  );
}
