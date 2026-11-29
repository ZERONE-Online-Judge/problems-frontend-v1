export function safeLoginRedirectTarget(value: string | null) {
  if (
    !value?.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return null;
  }
  const origin = 'https://problems.zoj.kr';
  const url = new URL(value, origin);
  if (url.origin !== origin) return null;
  return url.pathname + url.search + url.hash;
}

export function safeProblemsReturnPath(value: string | null) {
  const target = safeLoginRedirectTarget(value);
  return target && /^\/(?:[?#]|$|problems(?:[/?#]|$))/.test(target)
    ? target
    : null;
}
