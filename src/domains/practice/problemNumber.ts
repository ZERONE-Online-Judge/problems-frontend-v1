// Preserve the original identifier in routes, bookmarks and API calls.
export function formatProblemNumber(id: string) {
  return /^\d+$/.test(id) ? id.padStart(5, '0') : id;
}

export function solvedProblemUrl(id?: number | null) {
  return id && Number.isSafeInteger(id) && id > 0
    ? `https://solved.ac/ko/p/${id}`
    : undefined;
}
