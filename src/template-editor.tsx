import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageServiceSwitch } from '@zoj/code-editor';
import type { EditorTheme } from '@zoj/code-editor/theme';
import { templateLanguageService } from '@/shared/lib/languageService';
import CodeEditor from '@/shared/ui/CodeEditor';
import '@/index.css';
import './template-editor.css';

type Template = {
  id: number;
  owner: string;
  language: string;
  code: string;
  theme: EditorTheme;
};

export default function TemplateEditor({
  doc,
  port,
}: {
  doc: Template;
  port: MessagePort;
}) {
  const [code, setCode] = useState(doc.code);
  const binding = templateLanguageService(doc.owner, doc.language, doc.id);
  return (
    <>
      <div className="flex min-h-11 items-center justify-between">
        <strong className="text-sm">코드</strong>
        {binding && <LanguageServiceSwitch />}
      </div>
      <CodeEditor
        language={doc.language}
        languageService={binding}
        value={code}
        preference={doc.theme}
        height={360}
        scrollAtEdges
        onChange={(next) => {
          setCode(next);
          port.postMessage({ type: 'change', id: doc.id, code: next });
        }}
      />
      {code.length > 32768 && (
        <p role="alert">템플릿 코드는 32,768자까지 저장할 수 있습니다.</p>
      )}
    </>
  );
}

const origin = import.meta.env.VITE_ZOJ_SSO_ORIGIN;
function connect(event: MessageEvent) {
  if (
    window.parent === window ||
    event.source !== window.parent ||
    event.origin !== origin ||
    event.data !== 'zoj-template:connect' ||
    event.ports.length !== 1
  )
    return;
  window.removeEventListener('message', connect);
  const port = event.ports[0];
  const container = document.getElementById('root')!;
  const root = createRoot(container);
  let doc: Template | undefined;
  const size = new ResizeObserver(() =>
    port.postMessage({ type: 'height', height: container.offsetHeight }),
  );
  size.observe(container);
  port.onmessage = ({ data }) => {
    if (data.type === 'document') doc = data;
    else if (data.type === 'theme' && doc) doc = { ...doc, theme: data.theme };
    else if (data.type === 'focus') {
      container.querySelector<HTMLTextAreaElement>('textarea')?.focus();
      return;
    }
    if (doc) root.render(<TemplateEditor key={doc.id} doc={doc} port={port} />);
  };
  port.postMessage({ type: 'ready' });
}
window.addEventListener('message', connect);
