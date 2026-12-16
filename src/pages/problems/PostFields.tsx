import './PracticeComposer.css';

const bodyLimit = 10_000;

export default function PostFields({
  title,
  body,
  setTitle,
  setBody,
  titleLimit,
  disabled,
}: {
  title: string;
  body: string;
  setTitle: (value: string) => void;
  setBody: (value: string) => void;
  titleLimit: number;
  disabled: boolean;
}) {
  return (
    <div className="post-fields">
      <input
        aria-label="제목"
        placeholder="제목을 입력하세요"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        required
        maxLength={titleLimit}
        disabled={disabled}
      />
      <textarea
        aria-label="본문"
        placeholder="내용을 입력하세요"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        required
        rows={9}
        maxLength={bodyLimit}
        disabled={disabled}
      />
      <span className="practice-muted post-length">
        {body.length.toLocaleString('ko-KR')} /{' '}
        {bodyLimit.toLocaleString('ko-KR')}
      </span>
    </div>
  );
}
