import { forwardRef, useImperativeHandle, useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { yaml } from '@codemirror/lang-yaml';
import { useUi } from '../context/UiContext';

const extensions = [yaml()];

// A YAML code editor with line numbers and syntax colours.
// The parent can call ref.current.goToLine(n) to jump to an error.
const YamlEditor = forwardRef(function YamlEditor({ value, onChange, readOnly = false, height = '420px' }, ref) {
  const viewRef = useRef(null); // the underlying CodeMirror EditorView
  const { theme } = useUi();

  useImperativeHandle(ref, () => ({
    goToLine(lineNumber) {
      const view = viewRef.current;
      if (!view) return;
      const line = view.state.doc.line(Math.min(Math.max(lineNumber, 1), view.state.doc.lines));
      view.dispatch({ selection: { anchor: line.from, head: line.to }, scrollIntoView: true });
      view.focus();
    },
  }));

  return (
    <CodeMirror
      value={value}
      height={height}
      theme={theme}
      extensions={extensions}
      onChange={onChange}
      readOnly={readOnly}
      onCreateEditor={(view) => {
        viewRef.current = view;
      }}
      basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: !readOnly }}
      className="overflow-hidden rounded-lg border border-line text-sm"
    />
  );
});

export default YamlEditor;
