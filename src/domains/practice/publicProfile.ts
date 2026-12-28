import type { ProblemDifficulty } from './api';

export type ProfileDay = { date: string; submissions: number; solved: number };

export type SolvedProblem = ProblemDifficulty & { id: string; title: string };
export type Point = { date: string; score: number };
export type Rating = {
  tier: string;
  score: number;
  floor: number;
  next_tier: string | null;
  next_score: number | null;
  base: number;
  bonus: number;
  top_problems: SolvedProblem[];
  history: Point[];
};

type Language = {
  family: string;
  submission_count: number;
  accepted_count: number;
  solved_count: number;
};
export type Pages = {
  solved_count: number;
  problems: SolvedProblem[];
  unsolved_count: number;
  unsolved_problems: SolvedProblem[];
};
export type Affiliation = {
  id: string;
  name: string;
  kind: 'company' | 'school' | 'organization';
};
export type SolvedRating = {
  affiliations?: Affiliation[];
  handle: string;
  tier: string;
  score: number;
  checked: number;
};
export type Profile = Pages & {
  solved_ac?: SolvedRating;
  handle: string;
  status_message?: string;
  service_admin: boolean;
  avatar_emoji: string | null;
  banner_url?: string | null;
  avatar_url: string | null;
  rank: number | null;
  zoj_rank: number | null;
  solved_ac_rank: number | null;
  rating: Rating;
  activity: ProfileDay[];
  today: string;
  streak: { current: number; longest: number };
  submission_count: number;
  verdict_counts: Record<string, number>;
  languages: Language[];
};
export const pageSize = 10;
export const profilePath = (handle: string) =>
  '/public/profiles/' + encodeURIComponent(handle) + '?limit=' + pageSize;
