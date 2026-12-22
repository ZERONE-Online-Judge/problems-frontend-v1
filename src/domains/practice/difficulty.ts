export const tiers = [
  '브론즈',
  '실버',
  '골드',
  '플래티넘',
  '다이아',
  '루비',
  '마스터',
];
export const ranks = ['V', 'IV', 'III', 'II', 'I'];
export const topLevel = tiers.length * ranks.length;
export type TierRange = { min?: number; max?: number };

export function grade(level: number) {
  if (!level) return '미정';
  return tiers[Math.floor((level - 1) / 5)] + ' ' + ranks[(level - 1) % 5];
}

export function tierRange(search: URLSearchParams): TierRange | undefined {
  function read(key: string) {
    const raw = search.get(key);
    if (!raw || !/^\d{1,2}$/.test(raw) || Number(raw) > topLevel)
      return undefined;
    return Number(raw);
  }
  const min = read('min_level'),
    max = read('max_level');
  if (min === 0 && max === 0) return { min, max };
  if (min === 0 || max === 0 || (!min && !max)) return undefined;
  return min && max && min > max ? { min: max, max: min } : { min, max };
}

export function rangeLabel({ min, max }: TierRange) {
  if (min === 0) return '미정';
  if (!min) return max ? grade(max) + ' 이하' : '전체 난이도';
  if (!max) return grade(min) + ' 이상';
  if (min === max) return grade(min);
  if (min % 5 === 1 && max === min + 4) return tiers[(min - 1) / 5] + ' 전체';
  return grade(min) + ' ~ ' + grade(max);
}
