export const problemsHandlePattern = /^[A-Za-z][A-Za-z0-9_]{2,23}$/;

export function generalLoginIdentity(identifier: string) {
  const value = identifier.trim();
  return problemsHandlePattern.test(value)
    ? { handle: value.toLowerCase() }
    : { email: value };
}
