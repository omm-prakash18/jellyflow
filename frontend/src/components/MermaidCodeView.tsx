import React from 'react';
import Editor from '@monaco-editor/react';
import LoadingAnimation from './LoadingAnimation';

interface MermaidCodeViewProps {
  code: string;
  theme?: 'dark' | 'light';
}

const MermaidCodeView: React.FC<MermaidCodeViewProps> = ({ code, theme = 'dark' }) => (
  <div style={{ width: '100%', height: '100%' }}>
    <Editor
      height="100%"
      language="markdown"
      value={code}
      theme={theme === 'dark' ? 'vs-dark' : 'vs'}
      loading={<LoadingAnimation />}
      options={{
        minimap: { enabled: false },
        fontSize: 13,
        fontFamily: "'Fira Code', 'Cascadia Code', monospace",
        lineNumbers: 'on',
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        readOnly: true,
        renderLineHighlight: 'line',
        smoothScrolling: true,
        padding: { top: 12, bottom: 12 },
        tabSize: 2,
        folding: true,
        lineDecorationsWidth: 4,
        ariaLabel: 'Generated Mermaid code (read only)',
      }}
    />
  </div>
);

export default MermaidCodeView;
