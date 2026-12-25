import { useState } from 'react';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { requestProblems } from '@/domains/practice/api';

export default function EditorEditButton({
  problemId,
  token,
  className = 'practice-detail-secondary',
}: {
  problemId: string;
  token: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function openEditor() {
    setError('');
    setPending(true);
    try {
      const result = await requestProblems<{ token: string }>(
        '/problems/' + encodeURIComponent(problemId) + '/editor-transfer',
        { token, method: 'POST' },
      );
      const url = new URL(
        '/problems/source',
        import.meta.env.VITE_ZOJ_EDITOR_URL || 'https://editor.zoj.kr',
      );
      url.hash = new URLSearchParams({ transfer: result.token }).toString();
      window.location.assign(url.href);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : '에디터를 열지 못했습니다.',
      );
      setPending(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => void openEditor()}
      >
        {pending ? '준비 중…' : '에디터에서 수정'}{' '}
        <InterfaceIcon name="arrowUpRight" size={15} />
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
