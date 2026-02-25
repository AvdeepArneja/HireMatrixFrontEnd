import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CodeEditor } from '../components/CodeEditor';
import type { CodeEditorLanguage } from '../components/CodeEditor';

/**
 * Candidate test page: loads questions by invite token, shows question list + CodeEditor for coding questions.
 * Persistence: localStorage + auto-save to backend every 5 seconds.
 */
const STORAGE_KEY = (inviteId: string, questionId: string) =>
  `hirematrix:draft:${inviteId}:${questionId}`;
const MCQ_STORAGE_KEY = (inviteId: string) => `hirematrix:mcq:${inviteId}`;
const LANG_STORAGE_KEY = (inviteId: string) => `hirematrix:lang:${inviteId}`;

const AUTO_SAVE_INTERVAL_MS = 5000;

type RedeemResponse = {
  inviteId: string;
  testId: string;
  testName: string;
  durationMinutes: number | null;
  candidateEmail: string;
  candidateName: string | null;
};

type RunnerConfig =
  | { type: 'linked_list'; method: string }
  | { method: string; argTypes: string[]; returnType: string };

type QuestionItem = {
  id: string;
  sortOrder: number;
  points: number;
  title: string;
  description: string;
  difficulty: string;
  questionType: string;
  boilerplateCode: Record<string, string> | null;
  sampleTestCases: Array<{ input_text: string; expected_output: string }>;
  runnerConfig?: RunnerConfig | null;
  mcqOptions?: { choices: string[] } | null;
};

type QuestionsResponse = {
  testId: string;
  testName: string;
  durationMinutes: number | null;
  questions: QuestionItem[];
  allowCopyPaste?: boolean;
  proctoringTabSwitch?: boolean;
  proctoringWebcam?: boolean;
};

const DEFAULT_CODE = '// Write your code here\n';

function getBoilerplate(q: QuestionItem, lang: string): string {
  const code = q.boilerplateCode && typeof q.boilerplateCode === 'object' && q.boilerplateCode[lang];
  return typeof code === 'string' ? code : (q.boilerplateCode?.javascript as string) ?? DEFAULT_CODE;
}

export default function CandidateIDE() {
  const { inviteToken } = useParams<{ inviteToken: string }>();
  const [redeem, setRedeem] = useState<RedeemResponse | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [questionsData, setQuestionsData] = useState<QuestionsResponse | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [questionCodes, setQuestionCodes] = useState<Record<string, string>>({});
  const [questionLanguages, setQuestionLanguages] = useState<Record<string, CodeEditorLanguage>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{
    stdout: string;
    stderr: string;
    executionTimeMs: number;
    exitCode: number;
    timedOut: boolean;
  } | null>(null);
  const [runLoading, setRunLoading] = useState(false);
  type TestCaseResult = {
    input_text: string;
    expected_output: string;
    actual: string;
    stderr: string;
    passed: boolean;
    executionTimeMs: number;
    exitCode: number;
    timedOut: boolean;
  };
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);
  const [testLoading, setTestLoading] = useState(false);
  const [hiddenTestResult, setHiddenTestResult] = useState<{
    passed: number;
    total: number;
    score: number;
    maxScore: number;
    message?: string;
    results?: TestCaseResult[];
  } | null>(null);
  const [hiddenTestLoading, setHiddenTestLoading] = useState(false);
  const [mcqSelections, setMcqSelections] = useState<Record<string, number[]>>({});
  const [testPanelHeightPx, setTestPanelHeightPx] = useState(280);
  const editorResultsContainerRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef<{ y: number; height: number }>({ y: 0, height: 280 });
  const [tabSwitchViolations, setTabSwitchViolations] = useState(0);
  const [showTabSwitchModal, setShowTabSwitchModal] = useState(false);
  const [tabSwitchCountdown, setTabSwitchCountdown] = useState(0);
  const showTabSwitchModalRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const [showCopyPasteWarning, setShowCopyPasteWarning] = useState(false);
  const copyPasteWarningTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement>(null);
  const focusTrapRef = useRef<HTMLDivElement>(null);

  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const handleFocusTrapKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !focusTrapRef.current) return;
    const container = focusTrapRef.current;
    const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null && !el.hasAttribute('aria-hidden')
    );
    if (focusables.length === 0) return;
    const current = document.activeElement as HTMLElement | null;
    const currentIndex = current ? focusables.indexOf(current) : -1;
    if (currentIndex === -1) {
      e.preventDefault();
      focusables[e.shiftKey ? focusables.length - 1 : 0]?.focus();
      return;
    }
    const nextIndex = e.shiftKey
      ? currentIndex <= 0
        ? focusables.length - 1
        : currentIndex - 1
      : currentIndex >= focusables.length - 1
        ? 0
        : currentIndex + 1;
    e.preventDefault();
    focusables[nextIndex]?.focus();
  }, []);

  const handleCopyPasteBlocked = useCallback(() => {
    if (copyPasteWarningTimeoutRef.current) clearTimeout(copyPasteWarningTimeoutRef.current);
    setShowCopyPasteWarning(true);
    copyPasteWarningTimeoutRef.current = setTimeout(() => {
      setShowCopyPasteWarning(false);
      copyPasteWarningTimeoutRef.current = null;
    }, 3000);
  }, []);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    resizeStartRef.current = { y: e.clientY, height: testPanelHeightPx };
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;
    const onMouseMove = (e: MouseEvent) => {
      const { y, height } = resizeStartRef.current;
      const deltaY = y - e.clientY;
      const next = Math.min(600, Math.max(120, height + deltaY));
      setTestPanelHeightPx(next);
      resizeStartRef.current = { y: e.clientY, height: next };
    };
    const onMouseUp = () => setIsResizing(false);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizing]);

  useEffect(() => {
    if (isResizing) {
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!inviteToken) {
        setRedeemError('Missing invite token.');
        return;
      }
      try {
        const resp = await fetch(`/api/invites/redeem/${inviteToken}`);
        const json = (await resp.json()) as { error?: string };
        if (!resp.ok) {
          throw new Error(typeof json?.error === 'string' ? json.error : 'Could not redeem invite link.');
        }
        if (!cancelled) setRedeem(json as RedeemResponse);
      } catch (e) {
        if (!cancelled) setRedeemError(e instanceof Error ? e.message : String(e));
      }
    }
    run();
    return () => { cancelled = true; };
  }, [inviteToken]);

  useEffect(() => {
    if (!inviteToken || !redeem) return;
    let cancelled = false;
    async function run() {
      try {
        const resp = await fetch(`/api/invites/questions/${inviteToken}`);
        const raw = await resp.text();
        if (!resp.ok) {
          let msg = `Could not load questions (${resp.status}).`;
          try {
            const json = JSON.parse(raw) as { error?: string };
            if (typeof json?.error === 'string') msg = json.error;
          } catch {
            if (raw.startsWith('<!')) {
              msg = 'API returned a page instead of JSON. Is the backend running on port 3000? Restart it with: npm run dev (in backend folder).';
            }
          }
          throw new Error(msg);
        }
        const json = JSON.parse(raw) as QuestionsResponse;
        if (!cancelled) setQuestionsData(json);
      } catch (e) {
        if (!cancelled) setQuestionsError(e instanceof Error ? e.message : String(e));
      }
    }
    run();
    return () => { cancelled = true; };
  }, [inviteToken, redeem]);

  const inviteId = redeem?.inviteId;
  const questions = questionsData?.questions ?? [];
  const currentQuestion = questions[selectedIndex] ?? null;

  const code = useMemo(() => {
    if (!currentQuestion) return DEFAULT_CODE;
    const stored = questionCodes[currentQuestion.id];
    if (stored !== undefined) return stored;
    return getBoilerplate(currentQuestion, 'javascript');
  }, [currentQuestion, questionCodes]);

  const setCode = (value: string) => {
    if (!currentQuestion) return;
    setQuestionCodes((prev) => ({ ...prev, [currentQuestion.id]: value }));
  };

  const storageKey = useMemo(() => {
    if (!inviteId || !currentQuestion) return null;
    return STORAGE_KEY(inviteId, currentQuestion.id);
  }, [inviteId, currentQuestion?.id]);

  useEffect(() => {
    if (!inviteId || questions.length === 0 || typeof window === 'undefined') return;
    setQuestionCodes((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const q of questions) {
        if (next[q.id] !== undefined) continue;
        const key = STORAGE_KEY(inviteId, q.id);
        const saved = localStorage.getItem(key);
        next[q.id] = saved ?? getBoilerplate(q, 'javascript');
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [inviteId, questions]);

  useEffect(() => {
    if (!storageKey || currentQuestion?.id == null) return;
    const v = questionCodes[currentQuestion.id];
    if (v !== undefined) localStorage.setItem(storageKey, v);
  }, [storageKey, questionCodes, currentQuestion?.id]);

  useEffect(() => {
    setHiddenTestResult(null);
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (!inviteId || questions.length === 0 || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(MCQ_STORAGE_KEY(inviteId));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number[]>;
        if (parsed && typeof parsed === 'object') setMcqSelections(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [inviteId, questions.length]);

  useEffect(() => {
    if (!inviteId || typeof window === 'undefined') return;
    try {
      localStorage.setItem(MCQ_STORAGE_KEY(inviteId), JSON.stringify(mcqSelections));
    } catch {
      /* ignore */
    }
  }, [inviteId, mcqSelections]);

  useEffect(() => {
    if (!inviteId || questions.length === 0 || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(LANG_STORAGE_KEY(inviteId));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CodeEditorLanguage>;
        if (parsed && typeof parsed === 'object') setQuestionLanguages(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [inviteId, questions.length]);

  useEffect(() => {
    if (!inviteId || typeof window === 'undefined') return;
    try {
      localStorage.setItem(LANG_STORAGE_KEY(inviteId), JSON.stringify(questionLanguages));
    } catch {
      /* ignore */
    }
  }, [inviteId, questionLanguages]);

  const currentLanguage = currentQuestion ? (questionLanguages[currentQuestion.id] ?? 'javascript') : 'javascript';
  const setCurrentQuestionLanguage = (lang: CodeEditorLanguage) => {
    if (!currentQuestion) return;
    setQuestionLanguages((prev) => ({ ...prev, [currentQuestion.id]: lang }));
  };

  const autoSaveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!inviteId || !currentQuestion) return;
    autoSaveTimerRef.current = setInterval(() => {
      const payload = questionCodes[currentQuestion.id] ?? getBoilerplate(currentQuestion, currentLanguage);
      fetch(`/api/invites/${inviteId}/draft`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: currentQuestion.id, code: payload, language: currentLanguage }),
      }).catch(() => {});
    }, AUTO_SAVE_INTERVAL_MS);
    return () => {
      if (autoSaveTimerRef.current) clearInterval(autoSaveTimerRef.current);
    };
  }, [inviteId, currentQuestion?.id, questionCodes, currentLanguage]);

  /** Single normalization for comparison: trim, normalize line endings, lowercase, remove all whitespace. No type-specific rules. */
  function normalizeForComparison(s: string): string {
    return (s ?? '')
      .trim()
      .replace(/\r\n/g, '\n')
      .toLowerCase()
      .replace(/\s+/g, '');
  }

  function outputsMatch(actual: string, expected: string): boolean {
    return normalizeForComparison(actual) === normalizeForComparison(expected);
  }

  const handleRunCode = async () => {
    if (!inviteToken || !currentQuestion) return;
    setRunLoading(true);
    setRunResult(null);
    setTestResults(null);
    try {
      const sampleCases = currentQuestion.sampleTestCases ?? [];
      const inputs = currentQuestion.runnerConfig && sampleCases.length > 0
        ? [sampleCases[0].input_text]
        : sampleCases.map((tc) => tc.input_text);
      const body: Record<string, unknown> = {
        token: inviteToken,
        code,
        language: currentLanguage,
        inputs,
        questionId: currentQuestion.id,
      };
      if (currentQuestion.runnerConfig) body.runnerConfig = currentQuestion.runnerConfig;
      const res = await fetch('/api/invites/run-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let data: {
        stdout?: string;
        stderr?: string;
        executionTimeMs?: number;
        exitCode?: number;
        timedOut?: boolean;
        error?: string;
      };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {
          error: res.ok ? 'Invalid response from server' : `Server error (${res.status}). ${text.slice(0, 200) || 'Docker may not be running.'}`,
        };
      }
      if (res.ok) {
        setRunResult({
          stdout: data.stdout ?? '',
          stderr: data.stderr ?? '',
          executionTimeMs: data.executionTimeMs ?? 0,
          exitCode: data.exitCode ?? -1,
          timedOut: data.timedOut ?? false,
        });
      } else {
        setRunResult({
          stdout: '',
          stderr: data.error ?? data.stderr ?? (res.status === 503 ? 'Docker is not running. Start Docker Desktop and try again.' : 'Run failed'),
          executionTimeMs: 0,
          exitCode: -1,
          timedOut: false,
        });
      }
    } catch (e) {
      setRunResult({
        stdout: '',
        stderr: e instanceof Error ? e.message : 'Run failed. Check that the backend is running.',
        executionTimeMs: 0,
        exitCode: -1,
        timedOut: false,
      });
    } finally {
      setRunLoading(false);
    }
  };

  const handleRunTests = async () => {
    if (!inviteToken || !currentQuestion || !(currentQuestion.sampleTestCases?.length > 0)) return;
    const cases = currentQuestion.sampleTestCases;
    setTestLoading(true);
    setRunResult(null);
    setTestResults(null);
    const results: TestCaseResult[] = [];
    for (let i = 0; i < cases.length; i++) {
      const tc = cases[i];
      try {
        const runBody: Record<string, unknown> = {
          token: inviteToken,
          code,
          language: currentLanguage,
          inputs: [tc.input_text],
          questionId: currentQuestion.id,
        };
        if (currentQuestion.runnerConfig) runBody.runnerConfig = currentQuestion.runnerConfig;
        const res = await fetch('/api/invites/run-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(runBody),
        });
        const text = await res.text();
        let data: {
          stdout?: string;
          stderr?: string;
          executionTimeMs?: number;
          exitCode?: number;
          timedOut?: boolean;
          error?: string;
        };
        try {
          data = text ? JSON.parse(text) : {};
        } catch {
          data = { error: `Server error (${res.status})`, stdout: '', stderr: '', executionTimeMs: 0, exitCode: -1, timedOut: false };
        }
        const actual = (data.stdout ?? '').trim();
        const stderr = data.stderr ?? (data.error ?? '');
        const passed =
          res.ok &&
          !data.timedOut &&
          data.exitCode === 0 &&
          outputsMatch(actual, tc.expected_output);
        results.push({
          input_text: tc.input_text,
          expected_output: tc.expected_output,
          actual,
          stderr,
          passed,
          executionTimeMs: data.executionTimeMs ?? 0,
          exitCode: data.exitCode ?? -1,
          timedOut: data.timedOut ?? false,
        });
      } catch (e) {
        results.push({
          input_text: tc.input_text,
          expected_output: tc.expected_output,
          actual: '',
          stderr: e instanceof Error ? e.message : 'Request failed',
          passed: false,
          executionTimeMs: 0,
          exitCode: -1,
          timedOut: false,
        });
      }
    }
    setTestResults(results);
    setTestLoading(false);
  };

  const toggleMcqChoice = (questionId: string, index: number) => {
    setMcqSelections((prev) => {
      const current = prev[questionId] ?? [];
      const next = current.includes(index) ? current.filter((i) => i !== index) : [...current, index].sort((a, b) => a - b);
      return { ...prev, [questionId]: next };
    });
  };

  const handleSubmitCode = async () => {
    if (!inviteToken || !currentQuestion) return;
    setHiddenTestResult(null);
    setHiddenTestLoading(true);
    try {
      const body: Record<string, unknown> = {
        token: inviteToken,
        questionId: currentQuestion.id,
        code,
        language: currentLanguage,
      };
      if (currentQuestion.runnerConfig) body.runnerConfig = currentQuestion.runnerConfig;
      const res = await fetch('/api/invites/run-hidden-tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        passed?: number;
        total?: number;
        score?: number;
        maxScore?: number;
        error?: string;
        message?: string;
        results?: Array<{
          input_text: string;
          expected_output: string;
          actual: string;
          stderr: string;
          passed: boolean;
          executionTimeMs: number;
          exitCode: number;
          timedOut: boolean;
        }>;
      };
      if (res.ok && typeof data.passed === 'number' && typeof data.total === 'number') {
        const mappedResults = Array.isArray(data.results)
          ? data.results.map((r) => ({
              input_text: r.input_text,
              expected_output: r.expected_output,
              actual: r.actual ?? '',
              stderr: r.stderr ?? '',
              passed: r.passed,
              executionTimeMs: r.executionTimeMs ?? 0,
              exitCode: r.exitCode ?? -1,
              timedOut: r.timedOut ?? false,
            }))
          : [];
        const payload = {
          passed: data.passed,
          total: data.total,
          score: typeof data.score === 'number' ? data.score : 0,
          maxScore: typeof data.maxScore === 'number' ? data.maxScore : data.total,
          message: data.message,
          results: mappedResults.length > 0 ? mappedResults : undefined,
        };
        setHiddenTestResult(payload);
      } else {
        setHiddenTestResult({
          passed: 0,
          total: 0,
          score: 0,
          maxScore: 0,
          message: data.error ?? data.message ?? 'Could not run hidden tests.',
        });
      }
    } catch {
      setHiddenTestResult({
        passed: 0,
        total: 0,
        score: 0,
        maxScore: 0,
        message: 'Request failed.',
      });
    } finally {
      setHiddenTestLoading(false);
    }
  };

  const navigate = useNavigate();

  const disableCopyPaste = questionsData?.allowCopyPaste === false;
  const proctoringTabSwitch = questionsData?.proctoringTabSwitch === true;
  const proctoringWebcam = questionsData?.proctoringWebcam === true;

  const doSubmitTest = useCallback(async () => {
    if (!inviteId) return;
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      await fetch(`/api/invites/${inviteId}/draft/persist`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const res = await fetch(`/api/invites/${inviteId}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        navigate('/attempt/thanks', { replace: true });
        return;
      }
      setSubmitMessage(data.error ?? 'Submit failed. Try again.');
    } catch {
      setSubmitMessage('Submit failed. Check your connection.');
    } finally {
      setSubmitting(false);
    }
  }, [inviteId, navigate]);

  const handleSubmitTest = async () => {
    if (!inviteId) return;
    const confirmed = window.confirm(
      'Are you sure you want to submit your test? You will not be able to make any changes after submitting.'
    );
    if (!confirmed) return;
    await doSubmitTest();
  };

  showTabSwitchModalRef.current = showTabSwitchModal;

  useEffect(() => {
    if (!proctoringTabSwitch) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setShowTabSwitchModal(true);
        setTabSwitchViolations((v) => v + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [proctoringTabSwitch]);

  useEffect(() => {
    if (!proctoringTabSwitch) return;
    if (document.fullscreenElement) wasFullscreenRef.current = true;
    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreenRef.current = true;
      } else {
        if (wasFullscreenRef.current) {
          setShowTabSwitchModal(true);
        }
        wasFullscreenRef.current = false;
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, [proctoringTabSwitch]);

  useEffect(() => {
    if (!showTabSwitchModal) return;
    setTabSwitchCountdown(10);
    const id = setInterval(() => {
      setTabSwitchCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          doSubmitTest();
          setShowTabSwitchModal(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [showTabSwitchModal, doSubmitTest]);

  useEffect(() => {
    return () => {
      if (copyPasteWarningTimeoutRef.current) clearTimeout(copyPasteWarningTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!proctoringWebcam) return;
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((s) => {
        stream = s;
        setWebcamStream(s);
        if (webcamVideoRef.current) webcamVideoRef.current.srcObject = s;
      })
      .catch(() => {});
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      setWebcamStream(null);
    };
  }, [proctoringWebcam]);

  useEffect(() => {
    if (webcamStream && webcamVideoRef.current) webcamVideoRef.current.srcObject = webcamStream;
  }, [webcamStream]);

  if (redeemError) {
    return (
      <div style={{ padding: 24, color: '#fafafa' }}>
        <h3>Invalid link</h3>
        <p>{redeemError}</p>
      </div>
    );
  }

  if (!redeem || !inviteId) {
    return (
      <div style={{ padding: 24, color: '#fafafa' }}>
        <p>Loading assessment…</p>
      </div>
    );
  }

  if (questionsError) {
    return (
      <div style={{ padding: 24, color: '#fafafa' }}>
        <h3>Could not load questions</h3>
        <p>{questionsError}</p>
      </div>
    );
  }

  if (!questionsData || questions.length === 0) {
    return (
      <div style={{ padding: 24, color: '#fafafa' }}>
        <p>No questions in this assessment.</p>
      </div>
    );
  }

  const isCoding = (currentQuestion?.questionType ?? 'CODING') === 'CODING';

  return (
    <div
      ref={focusTrapRef}
      style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0c0c0e' }}
      onKeyDown={handleFocusTrapKeyDown}
    >
      {showTabSwitchModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 12, padding: 24, maxWidth: 400 }}>
            <h3 style={{ margin: '0 0 12px', color: '#fafafa' }}>Tab switch or fullscreen exit detected</h3>
            <p style={{ margin: '0 0 20px', color: '#a1a1aa', fontSize: 14 }}>
              You left this tab or exited fullscreen. Return to this window within <strong>{tabSwitchCountdown}</strong> seconds or your test will be submitted automatically.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {tabSwitchCountdown > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const el = document.documentElement;
                    const requestFs = el.requestFullscreen ?? (el as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen;
                    if (requestFs) {
                      requestFs.call(el).then(() => setShowTabSwitchModal(false)).catch(() => setShowTabSwitchModal(false));
                    } else {
                      setShowTabSwitchModal(false);
                    }
                  }}
                  style={{ padding: '10px 20px', borderRadius: 8, border: 'none', background: '#22c55e', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                >
                  I'm back – continue test
                </button>
              )}
              <button
                type="button"
                disabled={tabSwitchCountdown <= 0}
                style={{ padding: '10px 20px', borderRadius: 8, border: 'none', background: tabSwitchCountdown <= 0 ? '#3f3f46' : '#4f46e5', color: '#fff', fontWeight: 600, cursor: tabSwitchCountdown <= 0 ? 'default' : 'pointer' }}
              >
                {tabSwitchCountdown <= 0 ? 'Submitting…' : `${tabSwitchCountdown}s remaining`}
              </button>
            </div>
          </div>
        </div>
      )}
      <header style={{ padding: '12px 24px', borderBottom: '1px solid #27272a', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontWeight: 700 }}>HireMatrix – {questionsData.testName}</span>
          <span style={{ color: '#71717a', fontSize: 14 }}>Auto-saved every 5s</span>
          {proctoringWebcam && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <video
                ref={webcamVideoRef}
                autoPlay
                muted
                playsInline
                style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 6, background: '#27272a' }}
                title="Webcam"
              />
              <span style={{ fontSize: 12, color: '#71717a' }}>Webcam on</span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleSubmitTest}
          disabled={submitting}
          style={{
            padding: '8px 20px',
            borderRadius: 8,
            border: 'none',
            background: submitting ? '#3f3f46' : '#4f46e5',
            color: '#fff',
            fontWeight: 600,
            cursor: submitting ? 'not-allowed' : 'pointer',
          }}
        >
          {submitting ? 'Submitting…' : 'Submit Test'}
        </button>
      </header>
      {submitMessage && (
        <div style={{ padding: '8px 24px', background: submitMessage.includes('failed') ? '#451a1a' : '#14532d', color: '#fafafa', fontSize: 14 }}>
          {submitMessage}
        </div>
      )}
      {showCopyPasteWarning && disableCopyPaste && (
        <div style={{ padding: '10px 24px', background: '#451a1a', color: '#fef2f2', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600 }}>⚠ Copy and paste are disabled for this assessment.</span>
        </div>
      )}
      <div
        style={{ flex: 1, display: 'flex', overflow: 'hidden' }}
        onPaste={disableCopyPaste ? (e) => { e.preventDefault(); handleCopyPasteBlocked(); } : undefined}
        onCopy={disableCopyPaste ? (e) => { e.preventDefault(); handleCopyPasteBlocked(); } : undefined}
      >
        <aside style={{ width: 220, borderRight: '1px solid #27272a', overflow: 'auto', padding: 12 }}>
          <div style={{ fontSize: 12, color: '#71717a', marginBottom: 8 }}>Questions</div>
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setSelectedIndex(i)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '10px 12px',
                marginBottom: 4,
                border: 'none',
                borderRadius: 8,
                background: selectedIndex === i ? '#27272a' : 'transparent',
                color: '#fafafa',
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              {i + 1}. {q.title || `Question ${i + 1}`}
            </button>
          ))}
        </aside>
        <section style={{ width: '40%', padding: 24, overflow: 'auto', borderRight: '1px solid #27272a' }}>
          {currentQuestion && (
            <>
              <h3 style={{ marginTop: 0 }}>{currentQuestion.title}</h3>
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{currentQuestion.description}</div>
              {currentQuestion.sampleTestCases.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <h4 style={{ fontSize: 14, color: '#a1a1aa' }}>Sample</h4>
                  <p style={{ fontSize: 12, color: '#71717a', marginBottom: 8 }}>
                    Input is provided on stdin; print your answer to stdout. Java: define <code style={{ background: '#27272a', padding: '1px 4px', borderRadius: 4 }}>public static void main(String[] args)</code> and read from <code style={{ background: '#27272a', padding: '1px 4px', borderRadius: 4 }}>System.in</code>.
                  </p>
                  {currentQuestion.sampleTestCases.map((tc, idx) => (
                    <div key={idx} style={{ marginTop: 8, padding: 12, background: '#18181b', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, color: '#71717a' }}>Input</div>
                      <pre style={{ margin: '4px 0 0', fontSize: 13 }}>{tc.input_text}</pre>
                      <div style={{ fontSize: 12, color: '#71717a', marginTop: 8 }}>Expected</div>
                      <pre style={{ margin: '4px 0 0', fontSize: 13 }}>{tc.expected_output}</pre>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
        <section
          ref={editorResultsContainerRef}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            height: '100%',
            ...(isResizing && { userSelect: 'none' as const }),
          }}
        >
          {isCoding ? (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '8px 12px',
                    borderBottom: '1px solid #27272a',
                    background: '#18181b',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#a1a1aa' }}>
                    <span>Language</span>
                    <select
                      value={currentLanguage}
                      onChange={(e) => setCurrentQuestionLanguage(e.target.value as CodeEditorLanguage)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        border: '1px solid #3f3f46',
                        background: '#27272a',
                        color: '#fafafa',
                        fontSize: 13,
                      }}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="java">Java</option>
                      <option value="python">Python</option>
                    </select>
                  </label>
                </div>
                <CodeEditor
                  value={code}
                  onChange={setCode}
                  language={currentLanguage}
                  height="100%"
                  theme="vs-dark"
                  onRunCode={handleRunCode}
                  onRunTests={handleRunTests}
                  onSubmitCode={handleSubmitCode}
                  showRunButton
                  showRunTestsButton={(currentQuestion?.sampleTestCases?.length ?? 0) > 0}
                  showSubmitCodeButton
                  showToolbar
                  disabled={submitting || runLoading || testLoading || hiddenTestLoading}
                  disablePaste={disableCopyPaste}
                  onCopyPasteBlocked={disableCopyPaste ? handleCopyPasteBlocked : undefined}
                />
              </div>
              {(runLoading || testLoading || hiddenTestLoading) && (
                <div style={{ padding: 12, borderTop: '1px solid #27272a', background: '#18181b', color: '#a1a1aa', fontSize: 13 }}>
                  {hiddenTestLoading ? 'Running hidden tests…' : testLoading ? 'Running tests…' : 'Running code…'}
                </div>
              )}
              {hiddenTestResult && !hiddenTestLoading && (
                <>
                  <div
                    style={{
                      padding: '12px 16px',
                      borderTop: '1px solid #27272a',
                      background:
                        hiddenTestResult.total > 0 && hiddenTestResult.passed === hiddenTestResult.total
                          ? 'rgba(34, 197, 94, 0.15)'
                          : hiddenTestResult.total > 0
                            ? 'rgba(239, 68, 68, 0.15)'
                            : '#18181b',
                      borderLeft: `4px solid ${
                        hiddenTestResult.total > 0 && hiddenTestResult.passed === hiddenTestResult.total
                          ? '#22c55e'
                          : hiddenTestResult.total > 0
                            ? '#ef4444'
                            : '#71717a'
                      }`,
                      color: '#fafafa',
                      fontSize: 14,
                      fontWeight: 600,
                    }}
                  >
                    {hiddenTestResult.total > 0 ? (
                      <>
                        Hidden tests: {hiddenTestResult.passed}/{hiddenTestResult.total} passed
                        {hiddenTestResult.passed === hiddenTestResult.total && ' ✓'}
                      </>
                    ) : (
                      hiddenTestResult.message ?? 'No hidden tests for this question.'
                    )}
                  </div>
                  {hiddenTestResult.results && hiddenTestResult.results.length > 0 && (
                    <div
                      style={{
                        borderTop: '1px solid #27272a',
                        background: '#18181b',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        maxHeight: testPanelHeightPx,
                        minHeight: 120,
                      }}
                    >
                      <div style={{ padding: '8px 12px', fontSize: 12, color: '#71717a', borderBottom: '1px solid #27272a' }}>
                        Hidden test cases
                      </div>
                      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
                        {hiddenTestResult.results.map((r, idx) => (
                          <div
                            key={idx}
                            style={{
                              marginBottom: 16,
                              padding: 12,
                              borderRadius: 8,
                              background: r.passed ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                              border: `1px solid ${r.passed ? '#22c55e' : '#ef4444'}`,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 13, fontWeight: 600 }}>
                              <span style={{ color: r.passed ? '#22c55e' : '#ef4444' }}>{r.passed ? '✓ Passed' : '✗ Failed'}</span>
                              <span style={{ color: '#71717a', fontWeight: 400 }}>Hidden case {idx + 1}</span>
                              {r.executionTimeMs > 0 && (
                                <span style={{ color: '#71717a', fontSize: 12 }}>{r.executionTimeMs}ms</span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Input</div>
                            <pre style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace' }}>{r.input_text}</pre>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Expected</div>
                            <pre style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#e4e4e7' }}>{r.expected_output}</pre>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Your output</div>
                            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#e4e4e7' }}>{r.actual || '(no output)'}</pre>
                            {r.stderr && (
                              <>
                                <div style={{ fontSize: 12, color: '#f87171', marginTop: 8, marginBottom: 4 }}>Stderr</div>
                                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#f87171' }}>{r.stderr}</pre>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              {(testResults || (runResult && !testResults)) && !testLoading && (
                <>
                  <div
                    role="separator"
                    aria-label="Resize test/output panel"
                    onMouseDown={handleResizeStart}
                    style={{
                      flex: '0 0 6px',
                      background: isResizing ? '#3f3f46' : '#27272a',
                      cursor: 'row-resize',
                      borderTop: '1px solid #27272a',
                      borderBottom: '1px solid #27272a',
                    }}
                    title="Drag to resize"
                  />
                  {testResults && (
                    <div
                      style={{
                        height: testPanelHeightPx,
                        minHeight: 120,
                        flex: '0 0 auto',
                        borderTop: '1px solid #27272a',
                        background: '#18181b',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                      }}
                    >
                      <div style={{ padding: '8px 12px', fontSize: 12, color: '#71717a', borderBottom: '1px solid #27272a' }}>
                        {testResults.filter((r) => r.passed).length}/{testResults.length} tests passed
                      </div>
                      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
                        {testResults.map((r, idx) => (
                          <div
                            key={idx}
                            style={{
                              marginBottom: 16,
                              padding: 12,
                              borderRadius: 8,
                              background: r.passed ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                              border: `1px solid ${r.passed ? '#22c55e' : '#ef4444'}`,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 13, fontWeight: 600 }}>
                              <span style={{ color: r.passed ? '#22c55e' : '#ef4444' }}>{r.passed ? '✓ Passed' : '✗ Failed'}</span>
                              <span style={{ color: '#71717a', fontWeight: 400 }}>Test case {idx + 1}</span>
                              {r.executionTimeMs > 0 && (
                                <span style={{ color: '#71717a', fontSize: 12 }}>{r.executionTimeMs}ms</span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Input</div>
                            <pre style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace' }}>{r.input_text}</pre>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Expected</div>
                            <pre style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#e4e4e7' }}>{r.expected_output}</pre>
                            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 4 }}>Your output</div>
                            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#e4e4e7' }}>{r.actual || '(no output)'}</pre>
                            {r.stderr && (
                              <>
                                <div style={{ fontSize: 12, color: '#f87171', marginTop: 8, marginBottom: 4 }}>Stderr</div>
                                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, fontFamily: 'monospace', color: '#f87171' }}>{r.stderr}</pre>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {runResult && !testResults && (
                    <div
                      style={{
                        height: testPanelHeightPx,
                        minHeight: 120,
                        flex: '0 0 auto',
                        borderTop: '1px solid #27272a',
                        background: '#18181b',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                      }}
                    >
                      <div style={{ padding: '8px 12px', fontSize: 12, color: '#71717a', borderBottom: '1px solid #27272a' }}>
                        Output {runResult.timedOut && '(timed out)'} — {runResult.executionTimeMs}ms — exit {runResult.exitCode}
                      </div>
                      <div style={{ flex: 1, overflow: 'auto', padding: 12, fontFamily: 'monospace', fontSize: 13 }}>
                        {runResult.stdout && <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#e4e4e7' }}>{runResult.stdout}</pre>}
                        {runResult.stderr && <pre style={{ margin: runResult.stdout ? '8px 0 0' : 0, whiteSpace: 'pre-wrap', color: '#f87171' }}>{runResult.stderr}</pre>}
                        {!runResult.stdout && !runResult.stderr && <span style={{ color: '#71717a' }}>No output</span>}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          ) : currentQuestion?.questionType === 'MCQ' && currentQuestion?.mcqOptions?.choices?.length ? (
            <div style={{ flex: 1, overflow: 'auto', padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18 }}>{currentQuestion.title}</h3>
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: '#e4e4e7' }}>{currentQuestion.description}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#a1a1aa' }}>Select your answer(s)</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {currentQuestion.mcqOptions.choices.map((choice, idx) => {
                  const selected = (mcqSelections[currentQuestion.id] ?? []).includes(idx);
                  return (
                    <label
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 12,
                        padding: 14,
                        borderRadius: 8,
                        border: `1px solid ${selected ? '#3b82f6' : '#3f3f46'}`,
                        background: selected ? 'rgba(59, 130, 246, 0.1)' : '#18181b',
                        cursor: 'pointer',
                        color: '#fafafa',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleMcqChoice(currentQuestion.id, idx)}
                        style={{ marginTop: 3, accentColor: '#3b82f6' }}
                      />
                      <span style={{ flex: 1 }}>{choice || `Option ${idx + 1}`}</span>
                    </label>
                  );
                })}
              </div>
              <p style={{ fontSize: 12, color: '#71717a', margin: 0 }}>
                Your selection is saved automatically. You can change it and submit when ready.
              </p>
            </div>
          ) : (
            <div style={{ padding: 24, color: '#a1a1aa' }}>This question has no options yet.</div>
          )}
        </section>
      </div>
    </div>
  );
}
