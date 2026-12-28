import { BadgeName } from '@/components/common/AccountHandle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { copyGroupWorkbook, type Group } from '@/domains/practice/groups';
import {
  listWorkbooks,
  workbookPath,
  workbookQueryKey,
  type Workbook,
} from '@/domains/practice/workbooks';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
} from './parts';

const limit = 8;

export default function GroupWorkbookCopy({
  token,
  group,
  source,
  onClose,
}: {
  token: string;
  group: Group;
  source: Workbook | 'import';
  onClose: () => void;
}) {
  const client = useQueryClient();
  const importing = source === 'import';
  const [page, setPage] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [selection, setSelection] = useState<string>();
  const [visibility, setVisibility] =
    useState<Workbook['visibility']>('private');
  const query = useQuery({
    queryKey: [...workbookQueryKey, 'public-picker', keyword, page],
    enabled: importing,
    queryFn: ({ signal }) =>
      listWorkbooks(signal, {
        scope: 'public',
        keyword,
        offset: page * limit,
        limit,
      }),
  });
  const selected = importing
    ? query.data?.items.find(
        (item) =>
          item.id === selection &&
          item.group_id !== group.id &&
          item.problem_count > 0,
      )
    : source;
  const copy = useMutation({
    mutationFn: (item: Workbook) =>
      copyGroupWorkbook(
        token,
        group.id,
        item,
        importing ? 'import' : 'export',
        visibility,
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['practice', 'groups'] });
      void client.invalidateQueries({ queryKey: workbookQueryKey });
    },
  });
  const label = importing ? '공개 문제셋 가져오기' : '문제셋 내보내기';
  if (copy.isSuccess) {
    return (
      <ModalDialog
        title={importing ? '그룹에 가져왔습니다' : '내 문제셋에 저장했습니다'}
        onClose={onClose}
        footer={
          <>
            <ModalButton onClick={onClose}>닫기</ModalButton>
            <Link
              className="zoj-modal-action"
              data-tone="primary"
              to={workbookPath(copy.data.id)}
            >
              문제셋 보기
            </Link>
          </>
        }
      >
        <p className="group-copy-summary">
          <strong>{copy.data.title}</strong> · 문제 {copy.data.problem_count}개
          ·{' '}
          {importing
            ? '그룹 전용'
            : copy.data.visibility === 'public'
              ? '공개'
              : '비공개'}
        </p>
      </ModalDialog>
    );
  }
  function changePage(value: number) {
    setPage(value);
    setSelection(undefined);
    copy.reset();
  }
  return (
    <ModalDialog
      className="group-copy-dialog"
      title={label}
      eyebrow={group.name}
      size={importing ? 'lg' : 'md'}
      description={
        importing
          ? '제목, 설명, 문제 순서를 그대로 복사해 그룹 전용으로 저장합니다. 원본을 수정해도 사본은 바뀌지 않습니다.'
          : '원본은 그룹에 남고 내 계정에 사본이 생깁니다. 그룹 연습과 멤버별 풀이 기록은 복사되지 않습니다.'
      }
      onClose={copy.isPending ? undefined : onClose}
      footer={
        <>
          <ModalButton onClick={onClose} disabled={copy.isPending}>
            취소
          </ModalButton>
          <ModalButton
            tone="primary"
            disabled={copy.isPending || !selected}
            onClick={() => selected && copy.mutate(selected)}
          >
            {copy.isPending
              ? '복사 중…'
              : importing
                ? '가져오기'
                : visibility === 'public'
                  ? '공개로 내보내기'
                  : '비공개로 내보내기'}
          </ModalButton>
        </>
      }
    >
      {importing ? (
        <>
          <ProblemsSearch
            label="공개 문제셋 검색"
            onSearch={(value) => {
              if (!copy.isPending) {
                setKeyword(value);
                changePage(0);
              }
            }}
          />
          {query.isPending ? (
            <ProblemsLoading>공개 문제셋을 불러오는 중입니다.</ProblemsLoading>
          ) : query.isError ? (
            <ProblemsError
              error={query.error}
              message="공개 문제셋을 불러오지 못했습니다"
              onRetry={() => void query.refetch()}
            />
          ) : query.data.items.length === 0 ? (
            <p className="practice-state">일치하는 공개 문제셋이 없습니다.</p>
          ) : (
            <>
              <fieldset
                className="group-copy-options"
                disabled={copy.isPending}
              >
                <legend className="sr-only">가져올 문제셋</legend>
                {query.data.items.map((item) => {
                  const unavailable =
                    item.group_id === group.id
                      ? '이 그룹의 문제셋'
                      : !item.problem_count
                        ? '문제 없음'
                        : null;
                  return (
                    <label key={item.id}>
                      <input
                        type="radio"
                        name="copy-source"
                        value={item.id}
                        disabled={!!unavailable}
                        checked={selected?.id === item.id}
                        onChange={() => {
                          setSelection(item.id);
                          copy.reset();
                        }}
                      />
                      <span>
                        <strong>{item.title}</strong>
                        <small>
                          <BadgeName
                            handle={item.author_handle}
                            tier={item.user_tier}
                            source={item.user_tier_source}
                            admin={item.service_admin}
                          >
                            @{item.author_handle}
                          </BadgeName>{' '}
                          · 문제 {item.problem_count}개{' '}
                          {unavailable && ' · ' + unavailable}
                        </small>
                        {item.description && selected?.id === item.id && (
                          <small>{item.description}</small>
                        )}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <ProblemsPager
                page={page}
                count={query.data.items.length}
                total={query.data.total}
                pageSize={limit}
                onPageChange={changePage}
                disabled={copy.isPending}
              />
            </>
          )}
        </>
      ) : (
        <>
          <p className="group-copy-summary">
            <strong>{source.title}</strong> · 문제 {source.problem_count}개
          </p>
          {source.description && (
            <p className="group-copy-summary">{source.description}</p>
          )}
          <fieldset className="group-copy-options" disabled={copy.isPending}>
            <legend className="sr-only">사본 공개 범위</legend>
            {(['private', 'public'] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="copy-visibility"
                  checked={visibility === value}
                  onChange={() => {
                    setVisibility(value);
                    copy.reset();
                  }}
                />
                <span>
                  <strong>{value === 'private' ? '비공개' : '공개'}</strong>
                  <small>
                    {value === 'private'
                      ? '나만 볼 수 있습니다.'
                      : '누구나 사본의 제목과 설명, 문제 목록을 볼 수 있습니다.'}
                  </small>
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {copy.isError && (
        <ProblemsError
          error={copy.error}
          message="문제셋을 복사하지 못했습니다"
        />
      )}
    </ModalDialog>
  );
}
