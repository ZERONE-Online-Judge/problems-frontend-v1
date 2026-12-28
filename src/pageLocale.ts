import messages from './pageMessages.json';

const labels: Record<string, string[]> = messages;
const level =
  /^(브론즈|실버|골드|플래티넘|다이아|루비|마스터)(?: ([IV]+|[1-5]))? (전체 문제|문제 보기)$/;
const example = /^예제(?: (입력|출력))? (\d+)( 복사| 설명)?$/;

export function translatePage(label: string, language: string) {
  const column = ['en', 'ja', 'zh-CN'].indexOf(language);
  if (column < 0) return;
  const t = (key: string) => labels[key]?.[column];
  if (Object.hasOwn(labels, label)) return t(label);
  const handle =
    /^@([a-zA-Z0-9_.-]+)(?: 님의 | 글쓰기 제한 해제|님에게 답글)/.exec(label);
  if (handle) {
    const key = '@{user}' + label.slice(handle[1].length + 1);
    if (Object.hasOwn(labels, key)) return t(key).replace('{user}', handle[1]);
  }
  const count = /^(답글|좋아요|댓글) (\d+)개( 접기)?$/.exec(label);
  if (count) {
    const [, kind, n, collapse] = count;
    const noun =
      kind === '답글'
        ? n === '1'
          ? 'reply'
          : 'replies'
        : (kind === '댓글' ? 'comment' : 'like') + (n === '1' ? '' : 's');
    return [
      (collapse ? 'Hide ' : '') + n + ' ' + noun,
      (kind === '답글' ? '返信' : kind === '댓글' ? 'コメント' : 'いいね') +
        ' ' +
        n +
        ' 件' +
        (collapse ? 'を折りたたむ' : ''),
      (collapse ? '收起' : '') +
        n +
        (kind === '답글' ? ' 条回复' : kind === '댓글' ? ' 条评论' : ' 个赞'),
    ][column];
  }
  for (const [suffix, en, ja, zh] of [
    [' 고정 관리', 'Manage pin for ', 'の固定を管理', '管理置顶 '],
    [' 첨부 취소', 'Remove attachment ', 'の添付を取り消す', '移除附件 '],
  ]) {
    if (label.endsWith(suffix)) {
      const text = label.slice(0, -suffix.length);
      return [en + text, text + ja, zh + text][column];
    }
  }
  const separator = label.indexOf(': ');
  if (separator > 0) {
    const prefix = label.slice(0, separator);
    if (
      prefix.endsWith('불러오지 못했습니다') &&
      Object.hasOwn(labels, prefix)
    ) {
      const reason = label.slice(separator + 2);
      return (
        t(prefix) +
        (column === 0 ? ': ' : '：') +
        (Object.hasOwn(labels, reason) ? t(reason) : reason)
      );
    }
  }
  const publicCode = '로그인한 뒤 이 문제를 맞히면 공개 코드를 볼 수 있습니다.';
  if (label.endsWith(' ' + publicCode))
    return label.slice(0, -publicCode.length) + t(publicCode);
  if (label.endsWith(' · 로그인 필요')) {
    const prefix = label.slice(0, -' · 로그인 필요'.length);
    const translate = (
      window as Window & { zojTranslate?: (text: string) => string }
    ).zojTranslate;
    return (translate?.(prefix) ?? prefix) + ' · ' + t('로그인 필요');
  }
  const tier = level.exec(label);
  if (tier) {
    const name = t(tier[1]) + (tier[2] ? ' ' + tier[2] : '');
    return [
      (tier[2] ? 'View ' : 'View all ') + name + ' problems',
      name + ' の問題を表示',
      '查看' + name + (tier[2] ? '' : '全部') + '题目',
    ][column];
  }
  const match = example.exec(label);
  if (match) {
    const [, kind, number, action] = match;
    const heading =
      kind === '입력'
        ? ['Sample input', '入力例', '样例输入']
        : kind === '출력'
          ? ['Sample output', '出力例', '样例输出']
          : ['Example', '例', '样例'];
    const title = heading[column] + ' ' + number;
    if (action === ' 복사')
      return [
        'Copy ' + title.toLowerCase(),
        title + ' をコピー',
        '复制' + title,
      ][column];
    if (action === ' 설명')
      return [title + ' explanation', title + ' の説明', title + ' 说明'][
        column
      ];
    return title;
  }
}
