import { useCallback } from 'react';
import Editor from '@monaco-editor/react';

export type CodeEditorLanguage = 'javascript' | 'java' | 'python';

export interface CodeEditorProps {
  /** Current code (controlled) */
  value: string;
  /** Called on every change */
  onChange: (value: string) => void;
  /** Language for syntax highlighting and IntelliSense */
  language?: CodeEditorLanguage;
  /** Height of the editor (e.g. '100%', '400px', number in px) */
  height?: string | number;
  /** Theme: 'vs-dark' (default) or 'vs-light' */
  theme?: 'vs-dark' | 'vs-light';
  /** Called when "Run Code" is clicked (stub if not provided) */
  onRunCode?: () => void;
  /** Called when "Run Tests" is clicked (runs against sample cases) */
  onRunTests?: () => void;
  /** Called when "Submit code" is clicked (runs against hidden test cases) */
  onSubmitCode?: () => void;
  /** Show the Run Code button in the toolbar */
  showRunButton?: boolean;
  /** Show the Run Tests button (requires onRunTests) */
  showRunTestsButton?: boolean;
  /** Show the Submit code button (requires onSubmitCode) */
  showSubmitCodeButton?: boolean;
  /** Show the toolbar (Run button area) */
  showToolbar?: boolean;
  /** Disabled state (e.g. while submitting) */
  disabled?: boolean;
  /** When true, paste (and optionally copy) are blocked in the editor (proctoring) */
  disablePaste?: boolean;
  /** Called when user attempts copy/paste while disablePaste is true (e.g. to show a warning) */
  onCopyPasteBlocked?: () => void;
  /** Show "Reset to starter code" button; when clicked, call this to restore question boilerplate */
  showResetToBoilerplate?: boolean;
  /** Called when "Reset to starter code" is clicked */
  onResetToBoilerplate?: () => void;
  /** Optional className for the wrapper */
  className?: string;
}

const DEFAULT_HEIGHT = 400;
const DEFAULT_THEME = 'vs-dark';
const DEFAULT_LANGUAGE: CodeEditorLanguage = 'javascript';

export default function CodeEditor({
  value,
  onChange,
  language = DEFAULT_LANGUAGE,
  height = '100%',
  theme = DEFAULT_THEME,
  onRunCode,
  onRunTests,
  onSubmitCode,
  showRunButton = true,
  showRunTestsButton = false,
  showSubmitCodeButton = false,
  showToolbar = true,
  disabled = false,
  disablePaste = false,
  onCopyPasteBlocked,
  showResetToBoilerplate = false,
  onResetToBoilerplate,
  className,
}: CodeEditorProps) {
  const handleChange = useCallback(
    (v: string | undefined) => {
      onChange(v ?? '');
    },
    [onChange]
  );

  const effectiveHeight = height === '100%' ? '100%' : typeof height === 'number' ? `${height}px` : height;

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: effectiveHeight === '100%' ? '100%' : undefined,
        minHeight: effectiveHeight === '100%' ? 0 : undefined,
      }}
    >
      {showToolbar && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderBottom: '1px solid #27272a',
            background: '#18181b',
          }}
        >
          {showResetToBoilerplate && onResetToBoilerplate && (
            <button
              type="button"
              onClick={onResetToBoilerplate}
              disabled={disabled}
              style={{
                padding: '6px 14px',
                borderRadius: 6,
                border: '1px solid #3f3f46',
                background: '#27272a',
                color: '#a1a1aa',
                fontSize: 13,
                fontWeight: 500,
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
              title="Restore the starter code for the current language"
            >
              Reset to starter code
            </button>
          )}
          {showRunButton && (
            <button
              type="button"
              onClick={onRunCode}
              disabled={disabled}
              style={{
                padding: '6px 14px',
                borderRadius: 6,
                border: '1px solid #3f3f46',
                background: '#27272a',
                color: '#fafafa',
                fontSize: 13,
                fontWeight: 500,
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              Run Code
            </button>
          )}
          {showRunTestsButton && onRunTests && (
            <button
              type="button"
              onClick={onRunTests}
              disabled={disabled}
              style={{
                padding: '6px 14px',
                borderRadius: 6,
                border: '1px solid #3f3f46',
                background: '#27272a',
                color: '#fafafa',
                fontSize: 13,
                fontWeight: 500,
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              Run Tests
            </button>
          )}
          {showSubmitCodeButton && onSubmitCode && (
            <button
              type="button"
              onClick={onSubmitCode}
              disabled={disabled}
              style={{
                padding: '6px 14px',
                borderRadius: 6,
                border: 'none',
                background: '#4f46e5',
                color: '#fff',
                fontSize: 13,
                fontWeight: 600,
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              Submit code
            </button>
          )}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0 }}>
        <Editor
          height={effectiveHeight}
          language={language}
          value={value}
          onChange={handleChange}
          theme={theme}
          loading={null}
          onMount={disablePaste ? (editor) => {
            const el = editor.getContainerDomNode();
            const block = (e: Event) => {
              e.preventDefault();
              onCopyPasteBlocked?.();
            };
            el.addEventListener('paste', block, true);
            el.addEventListener('copy', block, true);
          } : undefined}
          options={{
            lineNumbers: 'on',
            automaticLayout: true,
            tabSize: 4,
            insertSpaces: true,
            wordWrap: 'on',
            fontSize: 14,
            minimap: { enabled: true },
            scrollBeyondLastLine: false,
            formatOnPaste: !disablePaste,
            formatOnType: true,
            suggest: {
              showKeywords: true,
              showSnippets: true,
              showFunctions: true,
              showVariables: true,
            },
            quickSuggestions: true,
            readOnly: disabled,
          }}
        />
      </div>
    </div>
  );
}
