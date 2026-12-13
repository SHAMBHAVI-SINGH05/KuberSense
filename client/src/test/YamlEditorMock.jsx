import { forwardRef, useImperativeHandle } from 'react';

// Keep page tests focused on editor integration; CodeMirror itself is a browser
// widget and is covered by its own library. This textarea preserves typing,
// controlled-value, and read-only behavior used by the pages.
const YamlEditorMock = forwardRef(function YamlEditorMock({ value, onChange, readOnly }, ref) {
  useImperativeHandle(ref, () => ({ goToLine: () => {} }));
  return <textarea aria-label="YAML editor" value={value} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} />;
});

export default YamlEditorMock;
