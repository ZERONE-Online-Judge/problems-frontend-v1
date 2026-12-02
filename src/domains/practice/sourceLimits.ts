/** Match Editor temporary verification and the Problems API's UTF-8 limit. */
export const SUBMISSION_SOURCE_LIMIT = 1024 * 1024;
export const SOURCE_LIMIT_MESSAGE =
  '소스 코드는 UTF-8 기준 1 MiB까지 제출할 수 있습니다.';

export function sourceBytes(source: string): number {
  return new TextEncoder().encode(source).byteLength;
}

export function checkSubmissionSource(source: string): string | null {
  return sourceBytes(source) > SUBMISSION_SOURCE_LIMIT
    ? SOURCE_LIMIT_MESSAGE
    : null;
}

export async function readSubmissionFile(file: File): Promise<string> {
  if (file.size > SUBMISSION_SOURCE_LIMIT)
    throw new Error(SOURCE_LIMIT_MESSAGE);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new Error('UTF-8 텍스트 소스 파일을 선택해 주세요.');
  }
  if (text.includes('\0')) throw new Error('텍스트 소스 파일을 선택해 주세요.');
  const error = checkSubmissionSource(text);
  if (error) throw new Error(error);
  return text;
}
