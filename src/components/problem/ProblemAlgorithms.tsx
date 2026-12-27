import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import type { Algorithm } from '@/domains/practice/api';
import './ProblemAlgorithms.css';

export default function ProblemAlgorithms({
  tags,
  preview = false,
  partnerTags = [],
}: {
  tags?: Algorithm[];
  preview?: boolean;
  partnerTags?: string[];
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const extra = partnerTags.filter(
    (tag) =>
      !tags?.some((item) => item.id === tag || item.aliases?.includes(tag)),
  );
  if (!tags?.length && !extra.length) return null;
  const Icon = visible ? EyeOff : Eye;
  const action = visible ? '알고리즘 분류 숨기기' : '알고리즘 분류 보기';
  return (
    <section className="problem-algorithms" lang="ko">
      <h2>
        <button
          type="button"
          aria-expanded={visible}
          aria-controls={id}
          aria-label={action}
          title={action}
          onClick={() => setVisible(!visible)}
        >
          알고리즘 분류
          <Icon size={19} aria-hidden="true" />
        </button>
      </h2>
      <ul id={id} hidden={!visible}>
        {visible &&
          tags?.map(({ id, label }) => (
            <li key={id}>
              {preview ? (
                <span>{label}</span>
              ) : (
                <Link to={'/problems?algorithm=' + encodeURIComponent(id)}>
                  {label}
                </Link>
              )}
            </li>
          ))}
        {visible &&
          extra.map((tag) => (
            <li key={`solved-${tag}`}>
              <span title="solved.ac">{tag}</span>
            </li>
          ))}
      </ul>
    </section>
  );
}
