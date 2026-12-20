import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import './CollectionCard.css';

function Cover({ group }: { group: boolean }) {
  return (
    <svg
      className="collection-cover"
      viewBox="0 0 130 95"
      aria-hidden="true"
      fill="none"
    >
      <ellipse
        cx="68"
        cy="80"
        rx="42"
        ry="7"
        fill="currentColor"
        opacity=".10"
      />
      {group ? (
        <>
          <ellipse
            cx="67"
            cy="51"
            rx="59"
            ry="17"
            transform="rotate(-28 67 51)"
            stroke="currentColor"
            strokeDasharray="4 4"
            opacity=".55"
          />
          <circle cx="113" cy="19" r="4" fill="currentColor" />
          <path
            d="M15 65Q15 43 34 43T53 65Z"
            fill="currentColor"
            opacity=".39"
          />
          <circle cx="34" cy="31" r="10" fill="currentColor" opacity=".5" />
          <path
            d="M75 69Q75 43 95 43T115 69Z"
            fill="currentColor"
            opacity=".64"
          />
          <circle cx="95" cy="30" r="11" fill="currentColor" opacity=".73" />
          <path
            d="M36 79Q36 45 64 45T92 79Z"
            stroke="var(--wash)"
            strokeWidth="4"
            fill="currentColor"
          />
          <circle
            cx="64"
            cy="27"
            r="16"
            fill="currentColor"
            stroke="var(--wash)"
            strokeWidth="4"
          />
          <path
            d="m56 63 6 6 11-13"
            stroke="white"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <g strokeLinejoin="round">
          <path d="M18 53 72 29l42 25v9L59 87 18 62Z" fill="currentColor" />
          <path d="m59 78 55-24v6L59 84Z" fill="white" opacity=".94" />
          <path d="m18 53 41 25v9L18 62Z" fill="#1b1e50" opacity=".25" />
          <path d="M14 39 63 13l48 21v11L61 71 14 50Z" fill="currentColor" />
          <path d="m61 60 50-26v8L61 68Z" fill="white" />
          <path d="M14 39 63 13l48 21L61 60Z" fill="white" opacity=".6" />
          <path d="M25 29 81 8l38 23v9L62 61 25 38Z" fill="currentColor" />
          <path d="M62 52 119 31v6L62 58Z" fill="white" />
          <path d="M25 29 62 52v9L25 38Z" fill="#1b1e50" opacity=".25" />
          <path d="m51 45 56-21" stroke="white" strokeWidth="2" opacity=".38" />
          <path
            d="m52 28 27-10M60 32l16-6"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="m77 49 8-3v15l-4-2-4 6Z" fill="#ffbd5b" />
        </g>
      )}
    </svg>
  );
}
type Props = {
  to: string;
  title: string;
  description: string;
  label: ReactNode;
  byline: ReactNode;
  group?: boolean;
  children: ReactNode;
};
export function CollectionCard({
  to,
  title,
  description,
  label,
  byline,
  children,
  group = false,
}: Props) {
  return (
    <li>
      <div className="collection-tile solver-link-card">
        <div className="collection-band">
          <span>{label}</span>
          <Cover group={group} />
        </div>
        <div className="collection-info">
          <div className="collection-title">
            <Link to={to} className="solver-card-link">
              <strong>{title}</strong>
            </Link>
            <ArrowUpRight size={19} />
          </div>
          {description && <p>{description}</p>}
          <div className="collection-owner">{byline}</div>
          <div className="collection-stats">{children}</div>
        </div>
      </div>
    </li>
  );
}
