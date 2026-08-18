import React from 'react';
import Editor from '@monaco-editor/react';

interface MermaidCodeViewProps {
  code: string;
}

const MermaidCodeView: React.FC<MermaidCodeViewProps> = ({ code }) => {
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Editor
        height="100%"
        language="markdown"
        value={code}
        theme="vs-dark"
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
        }}
      />
    </div>
  );
};

export default MermaidCodeView;
