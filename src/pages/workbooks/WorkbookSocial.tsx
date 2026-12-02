import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { problemsLoginUrl } from '@/auth/session';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  isPublicWorkbook,
  reportWorkbook,
  setWorkbookFavorite,
  workbookQueryKey,
  type WorkbookDetail,
} from '@/domains/practice/workbooks';
import { ProblemsError, type ProblemsAccess } from '@/pages/problems/parts';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';

export default function WorkbookSocial({
  workbook,
  access,
}: {
  workbook: WorkbookDetail;
  access: ProblemsAccess;
}) {
  const { pathname, search } = useLocation();
  if (!isPublicWorkbook(workbook)) return null;
  if (access.token && access.profile?.handle)
    return <WorkbookActions workbook={workbook} token={access.token} />;

  return (
    <div className="workbook-social">
      {!access.pending &&
        (access.token ? (
          <Link
            className="practice-button practice-button--compact"
            to={
              '/problems/account?next=' + encodeURIComponent(pathname + search)
            }
          >
            아이디 등록 후 즐겨찾기
          </Link>
        ) : (
          <a
            className="practice-button practice-button--compact"
            href={problemsLoginUrl(pathname + search)}
          >
            로그인하고 즐겨찾기
          </a>
        ))}
      {workbook.favorite_count !== undefined && (
        <span className="workbook-favorites-count">
          즐겨찾기 {workbook.favorite_count.toLocaleString('ko-KR')}
        </span>
      )}
    </div>
  );
}

function WorkbookActions({
  workbook,
  token,
}: {
  workbook: WorkbookDetail;
  token: string;
}) {
  const client = useQueryClient();
  const formId = useId();
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const detailKey = [
    ...workbookQueryKey,
    'detail',
    tokenQueryIdentity(token),
    workbook.id,
  ] as const;
  const favorite = useMutation({
    mutationFn: () =>
      setWorkbookFavorite(token, workbook.id, !workbook.is_favorite),
    onSuccess: (result) => {
      client.setQueryData<WorkbookDetail>(detailKey, (previous) =>
        previous ? { ...previous, ...result } : previous,
      );
      void client.invalidateQueries({ queryKey: workbookQueryKey });
      void client.invalidateQueries({ queryKey: ['practice', 'discovery'] });
    },
  });
  const report = useMutation({
    mutationFn: () => reportWorkbook(token, workbook.id, reason.trim()),
    onSuccess: () => {
      client.setQueryData<WorkbookDetail>(detailKey, (previous) =>
        previous ? { ...previous, has_reported: true } : previous,
      );
      setReason('');
      setReportOpen(false);
    },
  });

  function closeReport() {
    setReportOpen(false);
    setReason('');
    report.reset();
  }

  return (
    <>
      <div className="workbook-social">
        <button
          type="button"
          className="practice-button practice-button--compact workbook-favorite"
          aria-pressed={Boolean(workbook.is_favorite)}
          disabled={favorite.isPending}
          onClick={() => favorite.mutate()}
        >
          즐겨찾기 {workbook.favorite_count?.toLocaleString('ko-KR')}
        </button>
        <button
          type="button"
          className="practice-button practice-button--compact"
          disabled={workbook.has_reported}
          onClick={() => setReportOpen(true)}
        >
          {workbook.has_reported ? '신고 접수됨' : '신고하기'}
        </button>
      </div>
      {favorite.isError && (
        <ProblemsError
          error={favorite.error}
          message="즐겨찾기를 변경하지 못했습니다"
        />
      )}
      {reportOpen && (
        <ModalDialog
          title="문제셋 신고"
          onClose={report.isPending ? undefined : closeReport}
          closeOnBackdrop={!report.isPending}
          footer={
            <>
              <ModalButton onClick={closeReport} disabled={report.isPending}>
                취소
              </ModalButton>
              <ModalButton
                type="submit"
                tone="primary"
                form={formId}
                disabled={!reason.trim() || report.isPending}
              >
                {report.isPending ? '접수 중' : '신고 접수'}
              </ModalButton>
            </>
          }
        >
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              if (reason.trim() && !report.isPending) report.mutate();
            }}
          >
            <label className="practice-field">
              신고 사유
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                rows={5}
                maxLength={1000}
                disabled={report.isPending}
              />
            </label>
            {report.isError && (
              <ProblemsError
                error={report.error}
                message="문제셋 신고를 접수하지 못했습니다"
              />
            )}
          </form>
        </ModalDialog>
      )}
    </>
  );
}
