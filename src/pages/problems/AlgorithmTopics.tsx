import CatalogHeading from '@/pages/problems/CatalogHeading';
import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Braces,
  CheckCircle2,
  ChevronRight,
  Compass,
  Database,
  Layers,
  Network,
  Pi,
  Search,
  Triangle,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { requestPublicProblems } from '@/domains/practice/api';
import { ProblemsError, ProblemsLoading, type ProblemsAccess } from './parts';
import '../workbooks/WorkbookSteps.css';
import './AlgorithmTopics.css';

type Topic = {
  id: string;
  section: string;
  title: string;
  description: string;
  keywords: string[];
  problem_count: number;
  solved_count?: number;
};

const icons: Record<string, LucideIcon> = {
  '기초·구현': Braces,
  '탐색·최적화': Compass,
  '자료 구조': Database,
  '동적 계획법': Layers,
  '그래프·트리': Network,
  문자열: Type,
  '수학·게임': Pi,
  기하: Triangle,
};
const number = new Intl.NumberFormat('ko-KR');
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s._·–—-]+/g, '');

function subscribe(refresh: () => void) {
  window.addEventListener('zoj:languagechange', refresh);
  return () => window.removeEventListener('zoj:languagechange', refresh);
}

function matches(topic: Topic, term: string, language: string) {
  if (!term) return true;
  if (['dp', 'dynamicprogramming', '다이나믹프로그래밍'].includes(term))
    return topic.section === '동적 계획법';
  // Avoid matching a short abbreviation across words, e.g. LIS in linked list.
  const short = /^[a-z]{2,3}$/.test(term);
  const words = [topic.section, topic.title, ...topic.keywords];
  const translate = (
    window as Window & { zojTranslate?: (text: string) => string }
  ).zojTranslate;
  if (language !== 'ko' && translate)
    words.push(translate(topic.section), translate(topic.title));
  return words.some((word) =>
    short
      ? normalize(word) === term ||
        word
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .includes(term)
      : normalize(word).includes(term),
  );
}

function TopicLink({ topic }: { topic: Topic }) {
  const { solved_count: solved, problem_count: count } = topic;
  return (
    <Link
      className="topic-link"
      to={
        '/problems?' +
        new URLSearchParams({ topic: topic.id, sort: 'difficulty_asc' })
      }
    >
      <strong>{topic.title}</strong>
      <span className="topic-count" data-complete={solved === count}>
        {solved === count && <CheckCircle2 size={15} aria-label="완료" />}
        {solved !== undefined && (
          <>
            <b>{number.format(solved)}</b> /{' '}
          </>
        )}
        {number.format(count)}문제
        <ChevronRight size={16} aria-hidden />
      </span>
      <p>{topic.description}</p>
      {solved !== undefined && (
        <progress
          value={solved}
          max={count}
          aria-label={topic.title + ' 해결한 문제'}
        />
      )}
    </Link>
  );
}

export default function AlgorithmTopics({
  access,
}: {
  access: ProblemsAccess;
}) {
  const [search, setSearch] = useSearchParams();
  const query = useQuery({
    queryKey: [
      'practice',
      'algorithm-topics',
      tokenQueryIdentity(access.token),
    ],
    queryFn: ({ signal }) =>
      requestPublicProblems<{ items: Topic[] }>('/algorithm-topics', {
        signal,
        token: access.token,
      }),
    refetchOnMount: 'always',
  });
  const language = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang,
    () => 'ko',
  );
  const keyword = (search.get('q') ?? '').slice(0, 80);
  const [entry, setEntry] = useState(keyword);
  const [previous, sync] = useState(keyword);
  if (previous !== keyword) {
    sync(keyword);
    setEntry(keyword);
  }

  const description = '연습할 주제를 고르면 쉬운 문제부터 볼 수 있습니다.';
  if (query.isPending || query.isError)
    return (
      <>
        <CatalogHeading description={description} />
        {query.isPending ? (
          <ProblemsLoading>알고리즘 주제를 불러오고 있습니다.</ProblemsLoading>
        ) : (
          <ProblemsError
            error={query.error}
            message="알고리즘 주제를 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    );
  const topics = query.data.items;
  const sections = [...new Set(topics.map((t) => t.section))];
  const section = search.get('section');
  const active = section && sections.includes(section) ? section : '';
  const term = normalize(entry);
  const visible = topics.filter(
    (topic) =>
      (!active || topic.section === active) && matches(topic, term, language),
  );
  function filter(field: string, text: string, replace = false) {
    const next = new URLSearchParams();
    if (field) next.set('section', field);
    if (text) next.set('q', text);
    setSearch(next, { replace });
  }
  const personal = topics.some((t) => t.solved_count !== undefined);
  return (
    <div className="learning-path algorithm-topics">
      <CatalogHeading description={description}>
        <div className="topic-search" role="search">
          <Search size={18} aria-hidden />
          <input
            type="search"
            aria-label="알고리즘 검색"
            placeholder="알고리즘 이름, 영문, 약어 검색"
            maxLength={80}
            value={entry}
            onChange={(e) => {
              setEntry(e.target.value);
              filter(active, e.target.value, true);
            }}
          />
          {entry && (
            <button
              type="button"
              aria-label="검색어 지우기"
              onClick={() => filter(active, '', true)}
            >
              <X size={17} aria-hidden />
            </button>
          )}
        </div>
      </CatalogHeading>
      <nav
        className="learning-filters topic-filters"
        aria-label="알고리즘 분야"
      >
        {['', ...sections].map((s) => (
          <button
            type="button"
            key={s}
            aria-pressed={s === active}
            onClick={() => {
              if (s !== active) filter(s, entry);
            }}
          >
            {s || '전체 분야'}
          </button>
        ))}
      </nav>
      <div className="learning-summary">
        <span role="status">
          {new Set(visible.map((t) => t.section)).size}개 분야 ·{' '}
          {visible.length}개 주제
        </span>
        <span>
          {personal
            ? '내가 푼 문제 / 전체'
            : '로그인하면 내 진도를 볼 수 있습니다.'}
        </span>
      </div>
      {!visible.length && (
        <div className="practice-card practice-state">
          <p>
            {topics.length
              ? '조건에 맞는 주제가 없습니다.'
              : '현재 공개된 주제가 없습니다.'}
          </p>
          {topics.length > 0 && (
            <button
              type="button"
              className="practice-button"
              onClick={() => filter('', '')}
            >
              전체 주제 보기
            </button>
          )}
        </div>
      )}
      {sections.map((name) => {
        const list = visible.filter((t) => t.section === name);
        if (!list.length) return null;
        const Icon = icons[name] ?? Layers;
        return (
          <section
            className="practice-card learning-chapter topic-section"
            key={name}
          >
            <header>
              <Icon size={20} aria-hidden />
              <h2>{name}</h2>
              <span>{list.length}개 주제</span>
            </header>
            <ul>
              {list.map((topic) => (
                <li key={topic.id}>
                  <TopicLink topic={topic} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
