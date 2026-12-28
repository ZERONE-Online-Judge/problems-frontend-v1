import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { BookOpenCheck } from 'lucide-react';
import ModalDialog from '@/shared/ui/ModalDialog';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getCommunityGuide,
  acceptCommunityGuide,
} from '@/domains/practice/api';
import { ProblemsError, ProblemsLoading } from './parts';

const rules = [
  [
    '서로를 존중해 주세요',
    '풀이에 대한 의견이 다를 때는 코드와 근거를 중심으로 이야기해 주세요. 욕설, 혐오 표현, 괴롭힘과 위협은 금지합니다.',
  ],
  [
    '스스로 풀 기회를 지켜 주세요',
    '질문에는 시도한 방법과 막힌 지점을 적어 주세요. 제목에는 정답이나 핵심 아이디어를 쓰지 말고, 풀이를 공개할 때는 본문 첫머리에 스포일러를 표시해 주세요.',
  ],
  [
    '공정하게 참여해 주세요',
    '진행 중인 대회나 시험의 문제와 풀이, 비공개 테스트 데이터를 공유하지 마세요. 대리 풀이 요청과 다른 사람의 코드나 글을 무단으로 올리는 행위도 금지합니다.',
  ],
  [
    '개인정보를 보호해 주세요',
    '코드와 화면 캡처에 이름, 연락처, 이메일, 비밀번호나 인증 키가 포함되지 않았는지 확인해 주세요.',
  ],
  [
    '안전한 자료만 공유해 주세요',
    '도배와 광고, 사칭, 유해 콘텐츠, 피싱 링크나 악성 파일은 올리지 마세요. 이 가이드는 댓글과 첨부파일에도 적용됩니다.',
  ],
];

export default function CommunityGuide({
  token,
  children,
  posting = false,
  leave,
}: {
  token: string;
  children: ReactNode;
  posting?: boolean;
  leave: () => void;
}) {
  const client = useQueryClient();
  const [checked, setChecked] = useState(false);
  const queryKey = ['practice', 'community-guide', tokenQueryIdentity(token)];
  const status = useQuery({
    queryKey,
    queryFn: ({ signal }) => getCommunityGuide(token, signal),
    staleTime: posting ? 0 : 60000,
    retry: false,
  });
  const agree = useMutation({
    mutationFn: (version: number) => acceptCommunityGuide(token, version),
    onSuccess: (data) => client.setQueryData(queryKey, data),
  });
  if (status.isError)
    return (
      <ProblemsError
        error={status.error}
        message="커뮤니티 이용 동의를 확인하지 못했습니다"
        onRetry={() => void status.refetch()}
      />
    );
  if (status.isPending)
    return (
      <ProblemsLoading>커뮤니티 이용 동의를 확인하고 있습니다.</ProblemsLoading>
    );
  if (
    status.data.comments_restricted ||
    (posting && status.data.posting_restricted)
  )
    return (
      <div className="practice-state">
        <p role="alert">
          {status.data.comments_restricted
            ? '운영자가 게시글과 댓글, 답글 작성 및 수정을 제한했습니다.'
            : '운영자가 게시글 작성을 제한했습니다. 글 읽기와 댓글 작성은 가능합니다.'}
        </p>
        <button type="button" className="practice-button" onClick={leave}>
          돌아가기
        </button>
      </div>
    );
  if (status.data.accepted) return children;
  return (
    <ModalDialog
      title="커뮤니티 가이드"
      icon={<BookOpenCheck aria-hidden />}
      size="md"
      className="community-guide"
      closeOnBackdrop={false}
      onClose={leave}
      closeLabel="작성 취소"
      description="질문과 풀이를 나누기 전에 다음 내용을 확인해 주세요."
      footer={
        <div className="community-guide-footer">
          <label>
            <input
              type="checkbox"
              checked={checked}
              disabled={agree.isPending}
              onChange={(e) => setChecked(e.target.checked)}
            />
            커뮤니티 가이드를 읽고 동의합니다.
          </label>
          {agree.isError && (
            <p role="alert">
              동의를 저장하지 못했습니다. 새로고침 후 다시 시도해 주세요.
            </p>
          )}
          <div>
            <button className="practice-button" onClick={leave}>
              취소
            </button>
            <button
              className="practice-button practice-button--primary"
              disabled={!checked || agree.isPending}
              onClick={() => agree.mutate(status.data.version)}
            >
              {agree.isPending ? '저장 중…' : '동의하고 작성하기'}
            </button>
          </div>
        </div>
      }
    >
      <ol>
        {rules.map(([title, body]) => (
          <li key={title}>
            <strong>{title}</strong>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      <p>
        가이드를 위반한 게시물은 삭제되거나 이용이 제한될 수 있습니다. 문제가
        있는 글은 ZOJ 문의로 알려 주세요.
      </p>
    </ModalDialog>
  );
}
