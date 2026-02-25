import { useState, useCallback, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { apiGet, apiPost } from '../../api/client';
import styles from './NewQuestionWizard.module.css';

function simpleMarkdownToHtml(md: string): string {
  if (!md.trim()) return '<p><em>No content yet</em></p>';
  let html = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />');
  return html;
}

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
const QUESTION_TYPES = ['CODING', 'MCQ'] as const;
type QuestionType = (typeof QUESTION_TYPES)[number];
const TOPICS = ['Arrays', 'Strings', 'Dynamic Programming', 'Trees', 'Graphs', 'SQL', 'System Design', 'Other'] as const;
const LANGUAGES = ['python', 'java', 'javascript'] as const;

const DEFAULT_BOILERPLATE: Record<string, string> = {
  python: 'def solution(nums, target):\n    # Write your solution here\n    pass',
  java: 'public class Solution {\n    public int[] solution(int[] nums, int target) {\n        // Write your solution here\n        return new int[]{};\n    }\n}',
  javascript: 'function solution(nums, target) {\n  // Write your solution here\n  return [];\n}',
};

type RunnerConfig = { method: string; argTypes: string[]; returnType: string };
type RunnerPreset = {
  category: string;
  label: string;
  runnerConfig: RunnerConfig;
  boilerplate?: Partial<Record<'java' | 'python' | 'javascript', string>>;
};

const ARG_TYPES = ['int[]', 'int', 'String', 'ListNode'];
const RETURN_TYPES = ['int[]', 'int', 'String', 'boolean', 'ListNode', 'void'];

type TestCase = { id: string; input_text: string; expected_output: string; is_hidden: boolean };

export default function NewQuestionWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [questionType, setQuestionType] = useState<QuestionType | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [topic, setTopic] = useState('Arrays');
  const [estTimeMins, setEstTimeMins] = useState(30);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  const [description, setDescription] = useState('');

  const [activeLang, setActiveLang] = useState('python');
  const [boilerplate, setBoilerplate] = useState<Record<string, string>>(() => ({ ...DEFAULT_BOILERPLATE }));
  const [runnerConfig, setRunnerConfig] = useState<RunnerConfig | null>(() => ({
    method: 'solution',
    argTypes: ['int[]', 'int'],
    returnType: 'int[]',
  }));
  const [presetCategory, setPresetCategory] = useState<string>('array');
  const [presets, setPresets] = useState<RunnerPreset[]>([]);
  const [customMethod, setCustomMethod] = useState('solution');
  const [customArgTypes, setCustomArgTypes] = useState<string[]>(['String', 'String']);
  const [customReturnType, setCustomReturnType] = useState('String');
  const [generatingBoilerplate, setGeneratingBoilerplate] = useState(false);

  const [testCases, setTestCases] = useState<TestCase[]>([
    { id: '1', input_text: '', expected_output: '', is_hidden: false },
  ]);

  const [mcqChoices, setMcqChoices] = useState<string[]>(['', '', '', '']);
  const [mcqCorrectIndices, setMcqCorrectIndices] = useState<number[]>([0]);

  const [previewAsCandidate, setPreviewAsCandidate] = useState(false);

  const stepLabels = questionType === 'MCQ'
    ? ['Question Type', 'Basic Info', 'Problem Statement', 'MCQ Options']
    : ['Question Type', 'Basic Info', 'Problem Statement', 'Code Config', 'Test Cases'];

  useEffect(() => {
    apiGet<RunnerPreset[]>('/api/org/runner-presets').then(setPresets).catch(() => setPresets([]));
  }, []);

  const applyPreset = useCallback((preset: RunnerPreset) => {
    setRunnerConfig(preset.runnerConfig);
    if (preset.boilerplate) {
      setBoilerplate((prev) => ({
        ...prev,
        python: preset.boilerplate?.python ?? prev.python,
        java: preset.boilerplate?.java ?? prev.java,
        javascript: preset.boilerplate?.javascript ?? prev.javascript,
      }));
    }
  }, []);

  const onPresetChange = useCallback(
    (category: string) => {
      setPresetCategory(category);
      if (category === 'custom') return;
      const preset = presets.find((p) => p.category === category);
      if (preset) applyPreset(preset);
    },
    [presets, applyPreset]
  );

  const generateCustomBoilerplate = useCallback(async () => {
    if (!customMethod.trim()) return;
    setGeneratingBoilerplate(true);
    try {
      const result = await apiPost<{ python: string; java: string; javascript: string }>(
        '/api/org/boilerplate-from-config',
        { method: customMethod.trim(), argTypes: customArgTypes, returnType: customReturnType }
      );
      setBoilerplate({
        python: result.python,
        java: result.java,
        javascript: result.javascript,
      });
      setRunnerConfig({
        method: customMethod.trim(),
        argTypes: [...customArgTypes],
        returnType: customReturnType,
      });
    } catch {
      setError('Failed to generate boilerplate. Check method name and types.');
    } finally {
      setGeneratingBoilerplate(false);
    }
  }, [customMethod, customArgTypes, customReturnType]);

  const addTag = useCallback(() => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) {
      setTags((prev) => [...prev, t]);
      setTagInput('');
    }
  }, [tagInput, tags]);

  const removeTag = useCallback((t: string) => {
    setTags((prev) => prev.filter((x) => x !== t));
  }, []);

  const addTestCase = useCallback(() => {
    setTestCases((prev) => [...prev, { id: String(Date.now()), input_text: '', expected_output: '', is_hidden: false }]);
  }, []);

  const updateTestCase = useCallback((id: string, field: keyof TestCase, value: string | boolean) => {
    setTestCases((prev) => prev.map((tc) => (tc.id === id ? { ...tc, [field]: value } : tc)));
  }, []);

  const removeTestCase = useCallback((id: string) => {
    setTestCases((prev) => prev.filter((tc) => tc.id !== id));
  }, []);

  const visibleCount = testCases.filter((tc) => !tc.is_hidden).length;
  const hiddenCount = testCases.filter((tc) => tc.is_hidden).length;

  const handleSave = async () => {
    setError('');
    if (!title.trim()) {
      setError('Question title is required');
      return;
    }
    if (questionType === 'MCQ') {
      const choices = mcqChoices.filter((c) => c.trim());
      if (choices.length < 2) {
        setError('Add at least 2 options');
        return;
      }
      const correctIndices = mcqCorrectIndices.filter((i) => i >= 0 && i < choices.length);
      if (correctIndices.length === 0) {
        setError('Mark at least one correct answer');
        return;
      }
      setSaving(true);
      try {
        await apiPost('/api/org/questions', {
          question_type: 'MCQ',
          title: title.trim(),
          description: description.trim() || null,
          difficulty,
          topic: topic || null,
          est_time_mins: estTimeMins,
          tags,
          mcq_options: { choices, correct_indices: correctIndices },
        });
        navigate('/admin/questions', { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to save');
      } finally {
        setSaving(false);
      }
      return;
    }
    setSaving(true);
    try {
      await apiPost('/api/org/questions', {
        question_type: 'CODING',
        title: title.trim(),
        description: description.trim() || null,
        difficulty,
        topic: topic || null,
        est_time_mins: estTimeMins,
        tags,
        boilerplate_code: boilerplate,
        runner_config: runnerConfig,
        test_cases: testCases.map(({ input_text, expected_output, is_hidden }) => ({ input_text, expected_output, is_hidden })),
      });
      navigate('/admin/questions', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const setMcqChoice = (index: number, value: string) => {
    setMcqChoices((prev) => {
      const next = [...prev];
      if (index >= next.length) next.length = index + 1;
      next[index] = value;
      return next;
    });
  };
  const addMcqChoice = () => setMcqChoices((prev) => [...prev, '']);
  const removeMcqChoice = (index: number) => {
    setMcqChoices((prev) => prev.filter((_, i) => i !== index));
    setMcqCorrectIndices((prev) => prev.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)));
  };
  const toggleMcqCorrect = (index: number) => {
    setMcqCorrectIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index].sort((a, b) => a - b)
    );
  };

  const previewHtml = { __html: simpleMarkdownToHtml(description) };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Link to="/admin/questions" className={styles.backBtn}>← Back</Link>
          <div>
            <div className={styles.titleWrap}>
              <h1 className={styles.title}>New Question</h1>
              <span className={styles.orgLabel}>HireMatrix Internal</span>
            </div>
          </div>
        </div>
        <div className={styles.headerRight}>
          <button type="button" className={styles.previewBtn} onClick={() => setPreviewAsCandidate(true)}>
            Preview as Candidate
          </button>
          <button type="button" className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Question'}
          </button>
        </div>
      </header>

      <div className={styles.stepper}>
        {stepLabels.map((label, i) => (
          <button
            key={`${i}-${label}`}
            type="button"
            className={`${styles.step} ${step === i ? styles.active : ''}`}
            onClick={() => setStep(i)}
          >
            {i + 1} {label}
          </button>
        ))}
      </div>

      <div className={styles.content}>
        {error && <p className={styles.error}>{error}</p>}

        {step === 0 && (
          <>
            <div className={styles.sectionTitle}>Choose question type</div>
            <div className={styles.typeCards}>
              <button
                type="button"
                className={styles.typeCard}
                onClick={() => { setQuestionType('CODING'); setStep(1); }}
              >
                <span className={styles.typeCardIcon}>⌨️</span>
                <span className={styles.typeCardTitle}>Coding</span>
                <span className={styles.typeCardDesc}>Programming problem with starter code and test cases</span>
              </button>
              <button
                type="button"
                className={styles.typeCard}
                onClick={() => { setQuestionType('MCQ'); setStep(1); }}
              >
                <span className={styles.typeCardIcon}>☑️</span>
                <span className={styles.typeCardTitle}>MCQ</span>
                <span className={styles.typeCardDesc}>Multiple choice question with one or more correct answers</span>
              </button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className={styles.formRow}>
              <label>Question title</label>
              <input
                type="text"
                className={styles.input}
                placeholder="e.g. Two Sum, LRU Cache, Valid Parentheses..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className={styles.formRow}>
              <label>Difficulty</label>
              <select className={styles.select} value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className={styles.formRow}>
              <label>Topic / Category</label>
              <select className={styles.select} value={topic} onChange={(e) => setTopic(e.target.value)}>
                {TOPICS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className={styles.formRow}>
              <label>Est. time (mins)</label>
              <input
                type="number"
                min={1}
                max={120}
                className={styles.input}
                style={{ maxWidth: 120 }}
                value={estTimeMins}
                onChange={(e) => setEstTimeMins(Number(e.target.value) || 30)}
              />
            </div>
            <div className={styles.formRow}>
              <label>Tags</label>
              <div className={styles.tagsWrap}>
                {tags.map((t) => (
                  <span key={t} className={styles.tag}>
                    #{t}
                    <button type="button" className={styles.tagRemove} onClick={() => removeTag(t)}>×</button>
                  </span>
                ))}
                <input
                  type="text"
                  className={styles.tagInput}
                  placeholder="Add tag and press Enter..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                />
                <button type="button" className={styles.addTagBtn} onClick={addTag}>+</button>
              </div>
            </div>
            <button type="button" className={styles.nextBtn} onClick={() => setStep(2)}>
              Next: Problem Statement →
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div className={styles.twoCol}>
              <div className={styles.editorCol}>
                <div className={styles.sectionTitle}>{questionType === 'MCQ' ? 'Question text (Markdown)' : 'Markdown editor'}</div>
                <textarea
                  className={styles.editorArea}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={questionType === 'MCQ' ? 'Write the question in Markdown...' : 'Write the problem statement in Markdown. Use **bold**, examples, constraints...'}
                />
              </div>
              <div className={styles.previewCol}>
                <div className={styles.sectionTitle}>Live preview</div>
                <div className={styles.previewMeta}>
                  <span className={styles.tag}>{difficulty}</span>
                  <span style={{ color: '#71717a', fontSize: 14 }}>{estTimeMins} min</span>
                </div>
                <div dangerouslySetInnerHTML={previewHtml} />
              </div>
            </div>
            <button type="button" className={styles.nextBtn} onClick={() => setStep(3)}>
              {questionType === 'MCQ' ? 'Next: MCQ Options →' : 'Next: Code Config →'}
            </button>
          </>
        )}

        {step === 3 && questionType === 'CODING' && (
          <>
            <div className={styles.sectionTitle}>Signature / template</div>
            <p className={styles.mcqHint} style={{ marginBottom: 8 }}>
              Choose a preset or define a custom signature. Test input must be one line per argument (in order).
            </p>
            <select
              className={styles.input}
              value={presetCategory}
              onChange={(e) => onPresetChange(e.target.value)}
              style={{ maxWidth: 360, marginBottom: 16 }}
            >
              {presets.map((p) => (
                <option key={p.category} value={p.category}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom…</option>
            </select>

            {presetCategory === 'custom' && (
              <div className={styles.runnerConfigForm}>
                <div className={styles.formRow}>
                  <label>Method name</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={customMethod}
                    onChange={(e) => setCustomMethod(e.target.value)}
                    placeholder="solution"
                    style={{ maxWidth: 160 }}
                  />
                </div>
                <div className={styles.formRow}>
                  <label>Parameters (types)</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    {customArgTypes.map((t, i) => (
                      <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <select
                          className={styles.input}
                          value={t}
                          onChange={(e) =>
                            setCustomArgTypes((prev) => {
                              const next = [...prev];
                              next[i] = e.target.value;
                              return next;
                            })
                          }
                          style={{ width: 100 }}
                        >
                          {ARG_TYPES.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className={styles.deleteCaseBtn}
                          onClick={() => setCustomArgTypes((prev) => prev.filter((_, j) => j !== i))}
                          title="Remove"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      className={styles.addTestCaseBtn}
                      onClick={() => setCustomArgTypes((prev) => [...prev, 'String'])}
                    >
                      + Arg
                    </button>
                  </div>
                </div>
                <div className={styles.formRow}>
                  <label>Return type</label>
                  <select
                    className={styles.input}
                    value={customReturnType}
                    onChange={(e) => setCustomReturnType(e.target.value)}
                    style={{ maxWidth: 140 }}
                  >
                    {RETURN_TYPES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className={styles.nextBtn}
                  onClick={generateCustomBoilerplate}
                  disabled={generatingBoilerplate || !customMethod.trim()}
                >
                  {generatingBoilerplate ? 'Generating…' : 'Generate boilerplate'}
                </button>
              </div>
            )}

            <div className={styles.codeConfigLayout} style={{ marginTop: 24 }}>
              <div>
                <div className={styles.sectionTitle}>Supported languages</div>
                <div className={styles.langList}>
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      className={`${styles.langItem} ${activeLang === lang ? styles.active : ''}`}
                      onClick={() => setActiveLang(lang)}
                    >
                      {lang === 'javascript' ? 'Node.js' : lang.charAt(0).toUpperCase() + lang.slice(1)}
                      {activeLang === lang && <span style={{ fontSize: 12, color: '#71717a' }}>editing</span>}
                    </button>
                  ))}
                </div>
                <div className={styles.sectionTitle} style={{ marginTop: 16 }}>Active language</div>
                <div className={styles.input} style={{ marginTop: 4 }}>
                  {activeLang === 'javascript' ? 'Node.js' : activeLang.charAt(0).toUpperCase() + activeLang.slice(1)}
                </div>
              </div>
              <div>
                <div className={styles.sectionTitle}>
                  Starter code – {activeLang === 'javascript' ? 'Node.js' : activeLang.charAt(0).toUpperCase() + activeLang.slice(1)}
                </div>
                <div className={styles.codeEditorWrap}>
                  <Editor
                    height="360px"
                    language={activeLang === 'javascript' ? 'javascript' : activeLang}
                    value={boilerplate[activeLang] ?? ''}
                    onChange={(v) => setBoilerplate((prev) => ({ ...prev, [activeLang]: v ?? '' }))}
                    theme="vs-dark"
                    options={{ minimap: { enabled: false }, fontSize: 14 }}
                  />
                </div>
              </div>
            </div>
            <button type="button" className={styles.nextBtn} onClick={() => setStep(4)}>
              Next: Test Cases →
            </button>
          </>
        )}

        {step === 3 && questionType === 'MCQ' && (
          <>
            <div className={styles.sectionTitle}>Answer options</div>
            <p className={styles.mcqHint}>Add at least 2 options. Check the correct answer(s).</p>
            {mcqChoices.map((choice, i) => (
              <div key={i} className={styles.mcqOptionRow}>
                <label className={styles.mcqCorrectCheck}>
                  <input
                    type="checkbox"
                    checked={mcqCorrectIndices.includes(i)}
                    onChange={() => toggleMcqCorrect(i)}
                  />
                  <span>Correct</span>
                </label>
                <input
                  type="text"
                  className={styles.input}
                  value={choice}
                  onChange={(e) => setMcqChoice(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                />
                <button type="button" className={styles.deleteCaseBtn} onClick={() => removeMcqChoice(i)} title="Remove">×</button>
              </div>
            ))}
            <button type="button" className={styles.addTestCaseBtn} onClick={addMcqChoice}>+ Add option</button>
            <button type="button" className={styles.savePublishBtn} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : '✓ Save & Publish Question'}
            </button>
          </>
        )}

        {step === 4 && questionType === 'CODING' && (
          <>
            <div className={styles.testCaseManager}>
              <div className={styles.sectionTitle}>Test case manager</div>
              <p className={styles.testCaseSummary}>
                {hiddenCount} hidden (grading only), {visibleCount} visible (examples).
              </p>
              <button type="button" className={styles.addTestCaseBtn} onClick={addTestCase}>
                + Add test case
              </button>
            </div>
            {testCases.map((tc, i) => (
              <div key={tc.id} className={styles.testCaseCard}>
                <div className={styles.testCaseHeader}>
                  <span className={styles.testCaseTitle}>
                    Test case #{i + 1}
                    {tc.is_hidden && <span className={styles.hiddenBadge}>HIDDEN</span>}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <label className={styles.visibleToggle}>
                      <input
                        type="checkbox"
                        checked={!tc.is_hidden}
                        onChange={(e) => updateTestCase(tc.id, 'is_hidden', !e.target.checked)}
                      />
                      {tc.is_hidden ? 'Hidden' : 'Visible'}
                    </label>
                    <button type="button" className={styles.deleteCaseBtn} onClick={() => removeTestCase(tc.id)} title="Delete">
                      🗑
                    </button>
                  </div>
                </div>
                <div className={styles.testCaseFields}>
                  <div>
                    <div className={styles.testCaseLabel}>Input</div>
                    <textarea
                      className={styles.testCaseInput}
                      value={tc.input_text}
                      onChange={(e) => updateTestCase(tc.id, 'input_text', e.target.value)}
                      placeholder="e.g. nums = [2,7,11,15], target = 9"
                    />
                  </div>
                  <div>
                    <div className={styles.testCaseLabel}>Expected output</div>
                    <textarea
                      className={styles.testCaseInput}
                      value={tc.expected_output}
                      onChange={(e) => updateTestCase(tc.id, 'expected_output', e.target.value)}
                      placeholder="e.g. [0, 1]"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className={styles.infoBox}>
              Hidden test cases are used for grading only and will not be shown to candidates. Visible test cases appear as examples in the problem statement.
            </div>
            <button type="button" className={styles.savePublishBtn} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : '✓ Save & Publish Question'}
            </button>
          </>
        )}
      </div>

      {previewAsCandidate && (
        <div className={styles.previewOverlay} role="dialog" aria-label="Preview as Candidate">
          <header className={styles.previewHeader}>
            <span>Preview as Candidate</span>
            <button type="button" className={styles.previewCloseBtn} onClick={() => setPreviewAsCandidate(false)}>
              Close
            </button>
          </header>
          <div className={`${styles.previewBody} ${questionType === 'MCQ' ? styles.previewBodyMcq : ''}`}>
            <section className={styles.previewProblem}>
              <h2 className={styles.previewQuestionTitle}>{title || 'Question Title'}</h2>
              <div className={styles.previewMeta}>
                <span className={styles.previewTag}>{difficulty}</span>
                <span className={styles.previewTime}>{estTimeMins} min</span>
              </div>
              <div className={styles.previewDescription} dangerouslySetInnerHTML={previewHtml} />
              {questionType === 'MCQ' && (
                <div className={styles.previewMcqOptions}>
                  {mcqChoices.filter((c) => c.trim()).map((c, i) => (
                    <div key={i} className={styles.previewMcqOption}>
                      <span className={styles.previewMcqLetter}>{String.fromCharCode(65 + i)}.</span>
                      {c}
                    </div>
                  ))}
                </div>
              )}
              {questionType === 'CODING' && visibleCount > 0 && (
                <>
                  <h3 className={styles.previewExamplesTitle}>Examples</h3>
                  {testCases.filter((tc) => !tc.is_hidden).map((tc) => (
                    <div key={tc.id} className={styles.previewExample}>
                      <div className={styles.previewExampleLabel}>Input</div>
                      <pre className={styles.previewExamplePre}>{tc.input_text || '(none)'}</pre>
                      <div className={styles.previewExampleLabel}>Output</div>
                      <pre className={styles.previewExamplePre}>{tc.expected_output || '(none)'}</pre>
                    </div>
                  ))}
                </>
              )}
            </section>
            {questionType === 'CODING' && (
              <section className={styles.previewEditor}>
                <div className={styles.previewEditorLabel}>
                  Starter code – {activeLang === 'javascript' ? 'Node.js' : activeLang.charAt(0).toUpperCase() + activeLang.slice(1)}
                </div>
                <div className={styles.previewEditorWrap}>
                  <Editor
                    height="100%"
                    language={activeLang === 'javascript' ? 'javascript' : activeLang}
                    value={boilerplate[activeLang] ?? ''}
                    theme="vs-dark"
                    options={{ readOnly: true, minimap: { enabled: false }, fontSize: 14 }}
                  />
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
