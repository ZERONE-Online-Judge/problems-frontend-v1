import { useCallback, useId, useState } from 'react';
import { Download, FileText, Paperclip, X } from 'lucide-react';
import {
  attachmentUrl,
  type CommunityAttachment,
} from '@/domains/practice/api';

const accept =
  'image/*,video/*,.heic,.heif,.avif,.tiff,.mkv,.mov,.webm,.m4v,.avi,.wmv,.flv,.m2ts,.mts,.3gp,.mpg,.mpeg,.ogv,.pdf,.zip,.txt,.md,.csv,.in,.out,.log,.json,.c,.h,.cpp,.hpp,.cc,.py,.rs,.java,.kt,.js,.ts,.go,.cs,.rb,.swift';

function fileSize(size: number) {
  return size < 1024
    ? size + ' B'
    : size < 1048576
      ? Math.ceil(size / 1024) + ' KB'
      : (size / 1048576).toFixed(1) + ' MB';
}

function Preview({ file }: { file: File }) {
  const attach = useCallback(
    (node: HTMLImageElement | HTMLVideoElement | null) => {
      if (!node) return;
      const src = URL.createObjectURL(file);
      node.src = src;
      return () => URL.revokeObjectURL(src);
    },
    [file],
  );
  return file.type.startsWith('image/') ? (
    <img ref={attach} alt="" />
  ) : (
    <video ref={attach} muted preload="metadata" />
  );
}

export function FilePicker({
  files,
  setFiles,
  retained = [],
  disabled,
}: {
  files: File[];
  setFiles: (files: File[]) => void;
  retained?: CommunityAttachment[];
  disabled: boolean;
}) {
  const [error, setError] = useState('');
  const id = useId();
  function add(input: HTMLInputElement) {
    const next = [...files, ...Array.from(input.files ?? [])];
    input.value = '';
    if (
      next.length + retained.length > 5 ||
      [...next, ...retained].reduce((s, f) => s + f.size, 0) > 200 * 1024 * 1024
    )
      return setError('최대 5개, 합계 200MB까지 첨부할 수 있습니다.');
    if (next.some((file) => !file.size))
      return setError('빈 파일은 첨부할 수 없습니다.');
    setError('');
    setFiles(next);
  }
  return (
    <div className="board-picker">
      <div className="board-add">
        <input
          type="file"
          id={id}
          multiple
          disabled={disabled}
          accept={accept}
          className="sr-only"
          onChange={(e) => add(e.currentTarget)}
        />
        <label htmlFor={id}>
          <Paperclip size={15} aria-hidden />
          파일 첨부
        </label>
        <small>이미지 · 영상 · 문서 · 코드 · ZIP · 최대 5개, 합계 200MB</small>
      </div>
      {files.map((f, i) => (
        <div className="board-file" key={i + f.name}>
          {/^(image|video)\//.test(f.type) ? (
            <Preview file={f} />
          ) : (
            <FileText size={16} aria-hidden />
          )}
          <span>{f.name}</span>
          <small>{fileSize(f.size)}</small>
          <button
            type="button"
            disabled={disabled}
            aria-label={f.name + ' 첨부 취소'}
            onClick={() => {
              setFiles(files.filter((_, idx) => idx !== i));
              setError('');
            }}
          >
            <X size={17} />
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function Media({
  items = [],
  remove,
  disabled,
}: {
  items?: CommunityAttachment[];
  remove?: (id: string) => void;
  disabled?: boolean;
}) {
  if (!items.length) return null;
  return (
    <div className="board-media">
      {items.map((file) => {
        const url = attachmentUrl(file.file_id);
        return (
          <div key={file.file_id}>
            {!remove && file.mime.startsWith('image/') && (
              <a href={url} target="_blank" rel="noreferrer">
                <img loading="lazy" alt={file.name} src={url} />
              </a>
            )}
            {!remove && file.mime.startsWith('video/') && (
              <video
                controls
                playsInline
                preload="metadata"
                aria-label={file.name}
                src={url}
              />
            )}
            <div className="board-file">
              <FileText size={16} aria-hidden />
              <a href={url} download={file.name}>
                {file.name}
              </a>
              <small>{fileSize(file.size)}</small>
              {remove ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => remove(file.file_id)}
                  aria-label={file.name + ' 삭제'}
                >
                  <X size={16} />
                </button>
              ) : (
                <a
                  aria-label={file.name + ' 다운로드'}
                  href={url}
                  download={file.name}
                >
                  <Download size={16} />
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
