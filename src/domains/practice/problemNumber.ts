// Preserve the original identifier in routes, bookmarks and API calls.
export function formatProblemNumber(id: string) {
  return /^\d+$/.test(id) ? id.padStart(5, '0') : id;
}
