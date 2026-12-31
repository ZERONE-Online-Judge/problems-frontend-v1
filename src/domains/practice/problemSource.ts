// Only reflow single-line archive citations. Leave free-form Markdown and HTML intact.
export function problemSourceParts(source: string) {
  const citation = /^(\[[^\r\n]+?\]\(https?:\/\/\S+\)) · (.+)$/iu.exec(
    source.trim(),
  );
  if (!citation) return null;

  const [, title, details] = citation;
  const license =
    /(?:^| · )(\[(?:CC-[\w.-]+|UCPC 이용 조건)\]\(https?:\/\/\S+\))$/iu.exec(
      details,
    );
  return {
    title,
    details: details.slice(0, license?.index),
    license: license?.[1],
  };
}
