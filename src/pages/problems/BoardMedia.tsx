import {
  createContext,
  type ReactNode,
  useContext,
  useCallback,
  useEffect,
  useId,
  useState,
} from 'react';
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

const PrivateMediaToken = createContext<string | undefined>(undefined);
export function MediaAccess({
  token,
  children,
}: {
  token?: string;
  children: ReactNode;
}) {
  const parent = useContext(PrivateMediaToken);
  return (
    <PrivateMediaToken.Provider value={token ?? parent}>
      {children}
    </PrivateMediaToken.Provider>
  );
}

// Private files require a bearer header. Fetch on demand so opening a thread
// does not download every large attachment, and never put the token in a URL.
function PrivateFile({
  file,
  token,
}: {
  file: CommunityAttachment;
  token: string;
}) {
  const [requested, setRequested] = useState(false);
  const [src, setSrc] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    let url = '';
    async function fetchFile() {
      const response = await fetch(attachmentUrl(file.file_id), {
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        headers: { Authorization: 'Bearer ' + token },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    }
    void fetchFile().catch(() => {
      if (!controller.signal.aborted) {
        setError(true);
        setRequested(false);
      }
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [requested, token, file.file_id]);
  return (
    <div>
      {src && file.mime.startsWith('image/') && (
        <img alt={file.name} src={src} />
      )}
      {src && file.mime.startsWith('video/') && (
        <video controls playsInline aria-label={file.name} src={src} />
      )}
      <div className="board-file">
        <FileText size={16} aria-hidden />
        <span>{file.name}</span>
        <small>{fileSize(file.size)}</small>
        {src ? (
          <a
            href={src}
            download={file.name}
            aria-label={file.name + ' 다운로드'}
          >
            <Download size={16} />
          </a>
        ) : (
          <button
            type="button"
            disabled={requested}
            onClick={() => {
              setError(false);
              setRequested(true);
            }}
          >
            {requested ? '불러오는 중…' : error ? '다시 시도' : '첨부파일 보기'}
          </button>
        )}
      </div>
      {error && <span role="alert">첨부파일을 불러오지 못했습니다.</span>}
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
  const token = useContext(PrivateMediaToken);
  if (!items.length) return null;
  return (
    <div className="board-media">
      {items.map((file) => {
        if (token && !remove)
          return <PrivateFile key={file.file_id} file={file} token={token} />;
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
              {token ? (
                <span>{file.name}</span>
              ) : (
                <a href={url} download={file.name}>
                  {file.name}
                </a>
              )}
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
