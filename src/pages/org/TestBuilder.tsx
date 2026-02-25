import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { apiGet, apiPut, apiPost, apiDelete, apiPatch } from '../../api/client';
import styles from './TestBuilder.module.css';

function simpleMarkdownToHtml(md: string): string {
  if (!md?.trim()) return '<p><em>No description</em></p>';
  return String(md)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />');
}

type Question = {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  owner_type: string;
  question_type?: string;
};

type Section = {
  id: string;
  test_id: string;
  name: string;
  sort_order: number;
  duration_minutes: number | null;
  allow_return: boolean;
};

type SelectedQ = {
  question_id: string;
  sort_order: number;
  points: number;
  title: string;
  difficulty: string;
  section_id: string | null;
  time_limit_seconds?: number | null;
};

type Test = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  status?: string;
  allow_copy_paste: boolean;
  proctoring_tab_switch: boolean;
  proctoring_webcam: boolean;
  per_question_timer_enabled?: boolean;
  per_question_time_seconds?: number | null;
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  sections?: Section[];
  questions: SelectedQ[];
};

type OrgFeatureFlags = {
  fullscreen: boolean;
  tabSwitch: boolean;
  webcam: boolean;
  disableCopyPaste: boolean;
  disableExtensions: boolean;
  globalQuestionBank: boolean;
};

type FullQuestion = {
  id: string;
  title: string;
  description: string | null;
  difficulty: string;
  est_time_mins: number | null;
  boilerplate_code: Record<string, string> | null;
  test_cases: { input_text: string; expected_output: string; is_hidden: boolean }[];
};

const DEFAULT_POINTS = { easy: 10, medium: 25, hard: 50 };

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

export default function TestBuilder() {
  const { id } = useParams<{ id: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [source, setSource] = useState<'global' | 'private'>('global');
  const [search, setSearch] = useState('');

  const [name, setName] = useState('');
  const [duration, setDuration] = useState(60);
  const [allowCopyPaste, setAllowCopyPaste] = useState(false);
  const [proctoringTabSwitch, setProctoringTabSwitch] = useState(true);
  const [proctoringWebcam, setProctoringWebcam] = useState(false);
  const [perQuestionTimerEnabled, setPerQuestionTimerEnabled] = useState(false);
  const [perQuestionTimeSeconds, setPerQuestionTimeSeconds] = useState<number | ''>(300);
  const [scheduledStartAt, setScheduledStartAt] = useState('');
  const [scheduledEndAt, setScheduledEndAt] = useState('');
  const [selected, setSelected] = useState<SelectedQ[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [currentSectionId, setCurrentSectionId] = useState<string | null>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState('');
  const [showCandidatePreview, setShowCandidatePreview] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState<FullQuestion[]>([]);
  const [previewQuestionIndex, setPreviewQuestionIndex] = useState(0);
  const [previewQuestionLoading, setPreviewQuestionLoading] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<OrgFeatureFlags | null>(null);

  const loadTest = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiGet<Test>(`/api/org/tests/${id}`);
      setTest(data);
      setName(data.name);
      setDuration(data.duration_minutes);
      setAllowCopyPaste(data.allow_copy_paste);
      setProctoringTabSwitch(data.proctoring_tab_switch);
      setProctoringWebcam(data.proctoring_webcam);
      setPerQuestionTimerEnabled(data.per_question_timer_enabled === true);
      setPerQuestionTimeSeconds(data.per_question_time_seconds ?? '');
      setScheduledStartAt(toDateTimeLocal(data.scheduled_start_at ?? null));
      setScheduledEndAt(toDateTimeLocal(data.scheduled_end_at ?? null));
      setSelected((data.questions || []).map((q: SelectedQ) => ({ ...q, section_id: q.section_id ?? null, time_limit_seconds: q.time_limit_seconds ?? null })));
      setSections(data.sections || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load test');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadQuestions = useCallback(async () => {
    try {
      const data = await apiGet<Question[]>('/api/org/questions');
      setAllQuestions(Array.isArray(data) ? data : []);
    } catch {
      setAllQuestions([]);
    }
  }, []);

  useEffect(() => {
    loadTest();
    loadQuestions();
  }, [loadTest, loadQuestions]);

  useEffect(() => {
    apiGet<OrgFeatureFlags>('/api/org/feature-flags')
      .then(setFeatureFlags)
      .catch(() => setFeatureFlags(null));
  }, []);

  useEffect(() => {
    if (featureFlags && !featureFlags.globalQuestionBank && source === 'global') {
      setSource('private');
    }
  }, [featureFlags?.globalQuestionBank, source]);

  const saveConfig = useCallback(async () => {
    if (!id) return;
    setSaveStatus('Saving…');
    try {
      await apiPut(`/api/org/tests/${id}`, {
        name: name.trim() || test?.name,
        duration_minutes: duration,
        allow_copy_paste: allowCopyPaste,
        proctoring_tab_switch: proctoringTabSwitch,
        proctoring_webcam: proctoringWebcam,
        per_question_timer_enabled: perQuestionTimerEnabled,
        per_question_time_seconds: perQuestionTimerEnabled && perQuestionTimeSeconds !== '' ? Number(perQuestionTimeSeconds) || null : null,
        scheduled_start_at: scheduledStartAt.trim() || null,
        scheduled_end_at: scheduledEndAt.trim() || null,
      });
      setSaveStatus('Draft saved');
      setTimeout(() => setSaveStatus(''), 3000);
    } catch {
      setSaveStatus('Save failed');
    }
  }, [id, name, duration, allowCopyPaste, proctoringTabSwitch, proctoringWebcam, perQuestionTimerEnabled, perQuestionTimeSeconds, scheduledStartAt, scheduledEndAt, test?.name]);

  const saveQuestions = useCallback(async () => {
    if (!id) return;
    setSaveStatus('Saving…');
    try {
      await apiPut(`/api/org/tests/${id}/questions`, selected.map((q, i) => ({
        question_id: q.question_id,
        points: q.points,
        sort_order: i,
        section_id: q.section_id ?? null,
      })));
      setSaveStatus('Draft saved');
      setTimeout(() => setSaveStatus(''), 3000);
    } catch {
      setSaveStatus('Save failed');
    }
  }, [id, selected]);

  useEffect(() => {
    if (!id || !test) return;
    const t = setTimeout(saveConfig, 800);
    return () => clearTimeout(t);
  }, [name, duration, allowCopyPaste, proctoringTabSwitch, proctoringWebcam, perQuestionTimerEnabled, perQuestionTimeSeconds, scheduledStartAt, scheduledEndAt]);

  const filteredQuestions = useMemo(() => {
    let list = source === 'global'
      ? allQuestions.filter((q) => q.owner_type === 'SYSTEM')
      : allQuestions.filter((q) => q.owner_type === 'ORG');
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      list = list.filter((q) => q.title.toLowerCase().includes(s) || q.difficulty.toLowerCase().includes(s));
    }
    return list;
  }, [allQuestions, source, search]);

  const selectedIds = useMemo(() => new Set(selected.map((q) => q.question_id)), [selected]);

  const addQuestion = (q: Question) => {
    const points = DEFAULT_POINTS[q.difficulty as keyof typeof DEFAULT_POINTS] ?? 10;
    setSelected((prev) => [...prev, { question_id: q.id, sort_order: prev.length, points, title: q.title, difficulty: q.difficulty, section_id: currentSectionId }]);
  };

  const removeQuestion = (questionId: string) => {
    setSelected((prev) => prev.filter((x) => x.question_id !== questionId));
  };

  const updatePoints = (questionId: string, points: number) => {
    setSelected((prev) => prev.map((q) => q.question_id === questionId ? { ...q, points } : q));
  };

  const addSection = async () => {
    if (!id) return;
    try {
      const sec = await apiPost<Section>(`/api/org/tests/${id}/sections`, { name: 'New Section', allow_return: true });
      setSections((prev) => [...prev, sec]);
    } catch {
      setSaveStatus('Failed to add section');
    }
  };

  const updateSection = async (sectionId: string, patch: Partial<Section>) => {
    if (!id) return;
    try {
      const updated = await apiPut<Section>(`/api/org/tests/${id}/sections/${sectionId}`, patch);
      setSections((prev) => prev.map((s) => s.id === sectionId ? { ...s, ...updated } : s));
    } catch {
      setSaveStatus('Failed to update section');
    }
  };

  const deleteSection = async (sectionId: string) => {
    if (!id) return;
    if (!window.confirm('Remove this section? Questions in it will become unsectioned.')) return;
    try {
      await apiDelete(`/api/org/tests/${id}/sections/${sectionId}`);
      setSections((prev) => prev.filter((s) => s.id !== sectionId));
      setSelected((prev) => prev.map((q) => q.section_id === sectionId ? { ...q, section_id: null } : q));
    } catch {
      setSaveStatus('Failed to delete section');
    }
  };

  const selectedBySection = useMemo(() => {
    const unsectioned = selected.filter((q) => !q.section_id);
    const bySection = sections.map((sec) => ({ section: sec, questions: selected.filter((q) => q.section_id === sec.id) }));
    return { unsectioned, bySection };
  }, [selected, sections]);

  const handlePublish = async () => {
    if (!id) return;
    setPublishError('');
    setPublishLoading(true);
    try {
      const updated = await apiPatch<Test>(`/api/org/tests/${id}/publish`);
      setTest((prev) => (prev ? { ...prev, status: updated.status } : null));
      setPublishSuccess('Assessment published.');
      setTimeout(() => { setShowPublishModal(false); setPublishSuccess(''); }, 2000);
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setPublishLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => {
      saveQuestions().then(() => {
        setSaveStatus('Draft saved');
        setTimeout(() => setSaveStatus(''), 3000);
      }).catch(() => setSaveStatus('Save failed'));
    }, 1200);
    return () => clearTimeout(t);
  }, [id, selected, saveQuestions]);

  const totalMarks = selected.reduce((s, q) => s + q.points, 0);
  const byDiff = { easy: selected.filter((q) => q.difficulty === 'easy').length, medium: selected.filter((q) => q.difficulty === 'medium').length, hard: selected.filter((q) => q.difficulty === 'hard').length };

  useEffect(() => {
    if (!showCandidatePreview) {
      setPreviewQuestions([]);
      setPreviewQuestionIndex(0);
      return;
    }
    if (selected.length === 0) return;
    setPreviewQuestionLoading(true);
    setPreviewQuestions([]);
    setPreviewQuestionIndex(0);
    const ids = selected.map((q) => q.question_id);
    Promise.all(ids.map((questionId) => apiGet<FullQuestion>(`/api/org/questions/${questionId}`)))
      .then((results) => {
        const normalized = results.map((q) => {
          let bc = q.boilerplate_code;
          if (typeof bc === 'string') {
            try { bc = JSON.parse(bc) as Record<string, string>; } catch { bc = null; }
          }
          const code = typeof bc === 'object' && bc !== null
            ? (bc.python || bc.javascript || bc.java || Object.values(bc)[0] || '')
            : '';
          return {
            ...q,
            boilerplate_code: typeof bc === 'object' && bc !== null ? bc : { python: code || '' },
          };
        });
        setPreviewQuestions(normalized);
      })
      .catch(() => setPreviewQuestions([]))
      .finally(() => setPreviewQuestionLoading(false));
  }, [showCandidatePreview, selected.map((q) => q.question_id).join(',')]);

  if (loading) return <div className={styles.loading}>Loading test…</div>;
  if (error) return <div className={styles.error}>{error} <Link to="/admin/assessments">Back to Assessments</Link></div>;
  if (!test) return null;

  return (
    <div className={styles.page}>
      <div className={styles.breadcrumb}>
        <Link to="/admin">Dashboard</Link>
        {' > '}
        <Link to="/admin/assessments">Tests</Link>
        {' > '}
        <span style={{ color: '#e4e4e7' }}>Test Builder</span>
      </div>
      <div className={styles.topBar}>
        <h1 style={{ margin: 0, fontSize: 20 }}>Test Builder</h1>
        <div className={styles.topActions}>
          <button type="button" className={styles.topBtn} onClick={() => setShowPreview(true)}>Preview</button>
          <button type="button" className={styles.topBtn} onClick={() => setShowSettings(true)}>Settings</button>
          {test?.status !== 'active' && (
          <button type="button" className={styles.topBtnPrimary} onClick={() => { setShowPublishModal(true); setPublishError(''); setPublishSuccess(''); }}>
            Publish
          </button>
        )}
        </div>
      </div>

      <div className={styles.threeCol}>
        <aside className={styles.panel}>
          <div className={styles.panelTitle}>Test Configuration</div>
          <div className={styles.section}>
            <span className={styles.sectionLabel}>Basic info</span>
            <input className={styles.input} placeholder="Test name" value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 8 }} />
            <input type="number" min={1} max={480} className={styles.input} placeholder="Duration (mins)" value={duration} onChange={(e) => setDuration(Number(e.target.value) || 60)} />
          </div>
          {featureFlags && (featureFlags.disableCopyPaste || featureFlags.tabSwitch || featureFlags.webcam) && (
            <div className={styles.section}>
              <div className={styles.panelTitle}>Features (from your plan)</div>
              <p className={styles.sectionHint}>Options enabled by your platform admin for this tenant.</p>
              {featureFlags.disableCopyPaste && (
                <label className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>
                    Disable copy-paste
                    <div className={styles.toggleHint}>Blocks clipboard in IDE & MCQ areas</div>
                  </span>
                  <span className={`${styles.toggle} ${!allowCopyPaste ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setAllowCopyPaste(!allowCopyPaste)} onKeyDown={(e) => e.key === 'Enter' && setAllowCopyPaste(!allowCopyPaste)} />
                </label>
              )}
              {featureFlags.webcam && (
                <label className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>
                    Webcam proctoring
                    <div className={styles.toggleHint}>Records candidate face during session</div>
                  </span>
                  <span className={`${styles.toggle} ${proctoringWebcam ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setProctoringWebcam(!proctoringWebcam)} onKeyDown={(e) => e.key === 'Enter' && setProctoringWebcam(!proctoringWebcam)} />
                </label>
              )}
              {featureFlags.tabSwitch && (
                <label className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>
                    Auto-terminate on tab switch
                    <div className={styles.toggleHint}>Submits after tab-switch violations</div>
                  </span>
                  <span className={`${styles.toggle} ${proctoringTabSwitch ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setProctoringTabSwitch(!proctoringTabSwitch)} onKeyDown={(e) => e.key === 'Enter' && setProctoringTabSwitch(!proctoringTabSwitch)} />
                </label>
              )}
            </div>
          )}
          <div className={styles.section}>
            <span className={styles.sectionLabel}>Difficulty mix</span>
            <div className={styles.difficultyMix}>
              <button type="button" className={`${styles.diffBtn} ${styles.easy}`}>Easy</button>
              <button type="button" className={`${styles.diffBtn} ${styles.medium}`}>Medium</button>
              <button type="button" className={`${styles.diffBtn} ${styles.hard}`}>Hard</button>
            </div>
          </div>
          <div className={styles.section}>
            <div className={styles.panelTitle}>Weighted scoring</div>
            <div className={styles.ptsRow}><span>Easy</span><span className={styles.ptsValue}>{DEFAULT_POINTS.easy} pts</span></div>
            <div className={styles.ptsRow}><span>Medium</span><span className={styles.ptsValue}>{DEFAULT_POINTS.medium} pts</span></div>
            <div className={styles.ptsRow}><span>Hard</span><span className={styles.ptsValue}>{DEFAULT_POINTS.hard} pts</span></div>
          </div>
          <div className={styles.section}>
            <div className={styles.panelTitle}>Sections</div>
            <p className={styles.sectionHint}>Divide the assessment into sections with their own time and rules.</p>
            <label className={styles.sectionLabel}>Add new questions to</label>
            <select className={styles.select} value={currentSectionId ?? ''} onChange={(e) => setCurrentSectionId(e.target.value || null)}>
              <option value="">Unsectioned</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {sections.map((sec) => (
              <div key={sec.id} className={styles.sectionCard}>
                <div className={styles.sectionCardRow}>
                  <input
                    className={styles.input}
                    value={sec.name}
                    onChange={(e) => updateSection(sec.id, { name: e.target.value })}
                    placeholder="Section name"
                    style={{ flex: 1, marginBottom: 0 }}
                  />
                  <button type="button" className={styles.removeBtn} onClick={() => deleteSection(sec.id)} title="Remove section">×</button>
                </div>
                <input
                  type="number"
                  min={1}
                  max={480}
                  className={styles.input}
                  placeholder="Duration (mins)"
                  value={sec.duration_minutes ?? ''}
                  onChange={(e) => updateSection(sec.id, { duration_minutes: e.target.value === '' ? null : Number(e.target.value) })}
                  style={{ marginTop: 6, width: '100%' }}
                />
                <label className={styles.toggleRow} style={{ padding: '6px 0' }}>
                  <span className={styles.toggleLabel}>Allow return to this section</span>
                  <span className={`${styles.toggle} ${sec.allow_return ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => updateSection(sec.id, { allow_return: !sec.allow_return })} onKeyDown={(e) => e.key === 'Enter' && updateSection(sec.id, { allow_return: !sec.allow_return })} />
                </label>
              </div>
            ))}
            <button type="button" className={styles.addSectionBtn} onClick={addSection}>+ Add section</button>
          </div>
        </aside>

        <section className={styles.panel}>
          <div className={styles.panelTitle}>Question Selector</div>
          <div className={styles.sourceTabs}>
            {featureFlags?.globalQuestionBank !== false && (
              <button type="button" className={`${styles.sourceTab} ${source === 'global' ? styles.active : ''}`} onClick={() => setSource('global')}>Global Bank</button>
            )}
            <button type="button" className={`${styles.sourceTab} ${source === 'private' ? styles.active : ''}`} onClick={() => setSource('private')}>Private Bank (My Org)</button>
          </div>
          <input type="search" className={styles.search} placeholder="Search questions..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <p style={{ fontSize: 12, color: '#71717a', marginBottom: 12 }}>
            {source === 'global' ? 'HireMatrix Global Bank' : 'Your organization questions'} • {filteredQuestions.length} questions
          </p>
          <div className={styles.questionList}>
            {filteredQuestions.length === 0 ? (
              <div className={styles.emptySelect}>No questions in this bank yet.</div>
            ) : (
              filteredQuestions.map((q) => (
                <div key={q.id} className={styles.questionCard}>
                  <div className={styles.questionCardTitle}>{q.title}</div>
                  <div className={styles.questionCardMeta}>
                    <span className={`${styles.tag} ${styles[q.difficulty as keyof typeof styles] || ''}`}>{q.difficulty}</span>
                    <span className={styles.tag}>{q.question_type === 'MCQ' ? 'MCQ' : 'Coding'}</span>
                    <span className={styles.tag}>{q.owner_type === 'SYSTEM' ? 'Global' : 'Private'}</span>
                    <span className={styles.tag}>{DEFAULT_POINTS[q.difficulty as keyof typeof DEFAULT_POINTS] ?? 10} pts</span>
                  </div>
                  <button type="button" className={`${styles.addBtn} ${selectedIds.has(q.id) ? styles.added : ''}`} onClick={() => selectedIds.has(q.id) ? undefined : addQuestion(q)} disabled={selectedIds.has(q.id)}>
                    {selectedIds.has(q.id) ? '✓ Added' : '+ Add'}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <aside className={styles.panel}>
          <div className={styles.panelTitle}>Selected Questions</div>
          <div className={styles.summaryBox}>
            <div className={styles.summaryBoxTitle}>{totalMarks} TOTAL MARKS</div>
            <div className={styles.summaryBoxMeta}>{selected.length} QUESTIONS • {duration} MINUTES</div>
            <div className={styles.summaryBoxMeta}>{byDiff.easy} Easy • {byDiff.medium} Medium • {byDiff.hard} Hard</div>
          </div>
          {selected.length === 0 ? (
            <div className={styles.emptySelect}>Add questions from the bank.</div>
          ) : (
            <div className={styles.selectedList}>
              {selectedBySection.unsectioned.length > 0 && (
                <div className={styles.sectionGroup}>
                  <div className={styles.sectionGroupHeader}>Unsectioned</div>
                  {selectedBySection.unsectioned.map((q) => (
                    <div key={q.question_id} className={styles.selectedItem}>
                      <span className={styles.selectedNum}>{selected.findIndex((x) => x.question_id === q.question_id) + 1}</span>
                      <div className={styles.selectedTitle}>
                        {q.title.length > 40 ? q.title.slice(0, 40) + '…' : q.title}
                        <div className={styles.selectedMeta}>{q.difficulty} • <input type="number" min={0} className={styles.input} style={{ width: 56, display: 'inline-block', padding: 4, marginLeft: 4 }} value={q.points} onChange={(e) => updatePoints(q.question_id, Number(e.target.value) || 0)} /> pts</div>
                      </div>
                      <button type="button" className={styles.removeBtn} onClick={() => removeQuestion(q.question_id)} title="Remove">×</button>
                    </div>
                  ))}
                </div>
              )}
              {selectedBySection.bySection.map(({ section: sec, questions: secQuestions }) => (
                secQuestions.length > 0 && (
                  <div key={sec.id} className={styles.sectionGroup}>
                    <div className={styles.sectionGroupHeader}>
                      {sec.name}
                      <span className={styles.sectionGroupMeta}>
                        {sec.duration_minutes != null ? `${sec.duration_minutes} min` : '—'} • {sec.allow_return ? 'Can return' : 'No return'}
                      </span>
                    </div>
                    {secQuestions.map((q) => (
                      <div key={q.question_id} className={styles.selectedItem}>
                        <span className={styles.selectedNum}>{selected.findIndex((x) => x.question_id === q.question_id) + 1}</span>
                        <div className={styles.selectedTitle}>
                          {q.title.length > 40 ? q.title.slice(0, 40) + '…' : q.title}
                          <div className={styles.selectedMeta}>{q.difficulty} • <input type="number" min={0} className={styles.input} style={{ width: 56, display: 'inline-block', padding: 4, marginLeft: 4 }} value={q.points} onChange={(e) => updatePoints(q.question_id, Number(e.target.value) || 0)} /> pts</div>
                        </div>
                        <button type="button" className={styles.removeBtn} onClick={() => removeQuestion(q.question_id)} title="Remove">×</button>
                      </div>
                    ))}
                  </div>
                )
              ))}
            </div>
          )}
          <button type="button" className={styles.topBtn} style={{ width: '100%', marginTop: 12 }} onClick={() => setShowCandidatePreview(true)}>Preview as candidate</button>
          {saveStatus && <div className={styles.saveStatus}>Draft {saveStatus.toLowerCase()}</div>}
        </aside>
      </div>

      {showPreview && (
        <div className={styles.modalBackdrop} onClick={() => setShowPreview(false)} role="dialog" aria-label="Assessment preview">
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Assessment preview</h2>
              <button type="button" className={styles.modalClose} onClick={() => setShowPreview(false)}>×</button>
            </div>
            <div className={styles.modalBody}>
              <p className={styles.previewTestName}>{name || test?.name}</p>
              {test?.description && <p className={styles.previewMeta}>{test.description}</p>}
              <p className={styles.previewMeta}>{duration} min • {selected.length} questions • {totalMarks} total marks</p>
              <div className={styles.previewQuestionList}>
                {selected.map((q, i) => (
                  <div key={q.question_id} className={styles.previewQuestionItem}>
                    <span className={styles.previewQNum}>{i + 1}</span>
                    <span>{q.title}</span>
                    <span className={styles.tag}>{q.difficulty}</span>
                    <span className={styles.previewPts}>{q.points} pts</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPublishModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowPublishModal(false)} role="dialog" aria-label="Publish assessment">
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Publish assessment</h2>
              <button type="button" className={styles.modalClose} onClick={() => { setShowPublishModal(false); setPublishError(''); }}>×</button>
            </div>
            <div className={styles.modalBody}>
              {publishSuccess && <p className={styles.publishSuccess}>{publishSuccess}</p>}
              {publishError && <p className={styles.publishError}>{publishError}</p>}
              <p className={styles.publishDesc}>
                This will make the assessment active. Add at least one question before publishing.
              </p>
              <div className={styles.modalActions}>
                <button type="button" className={styles.topBtn} onClick={() => setShowPublishModal(false)}>Cancel</button>
                <button type="button" className={styles.topBtnPrimary} onClick={handlePublish} disabled={publishLoading}>
                  {publishLoading ? 'Publishing…' : 'Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className={styles.modalBackdrop} onClick={() => setShowSettings(false)} role="dialog" aria-label="Test settings">
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Test settings</h2>
              <button type="button" className={styles.modalClose} onClick={() => setShowSettings(false)}>×</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.section}>
                <span className={styles.sectionLabel}>Test name</span>
                <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Test name" />
              </div>
              <div className={styles.section}>
                <span className={styles.sectionLabel}>Duration (minutes)</span>
                <input type="number" min={1} max={480} className={styles.input} value={duration} onChange={(e) => setDuration(Number(e.target.value) || 60)} />
              </div>
              <div className={styles.section}>
                <div className={styles.panelTitle}>Schedule (optional)</div>
                <p className={styles.sectionHint}>If set, the invite link is only accessible between start and end. Before start, candidates see a countdown.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                  <div>
                    <span className={styles.sectionLabel}>Start (date & time)</span>
                    <input type="datetime-local" className={styles.input} value={scheduledStartAt} onChange={(e) => setScheduledStartAt(e.target.value)} style={{ marginTop: 4, display: 'block' }} />
                  </div>
                  <div>
                    <span className={styles.sectionLabel}>End (date & time)</span>
                    <input type="datetime-local" className={styles.input} value={scheduledEndAt} onChange={(e) => setScheduledEndAt(e.target.value)} style={{ marginTop: 4, display: 'block' }} />
                  </div>
                </div>
              </div>
              <div className={styles.section}>
                <div className={styles.panelTitle}>Timer for every question</div>
                <p className={styles.sectionHint}>When enabled, each question has a time limit and the candidate cannot switch until time is up.</p>
                <label className={styles.toggleRow}>
                  <span className={styles.toggleLabel}>Enable per-question timer</span>
                  <span className={`${styles.toggle} ${perQuestionTimerEnabled ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setPerQuestionTimerEnabled(!perQuestionTimerEnabled)} onKeyDown={(e) => e.key === 'Enter' && setPerQuestionTimerEnabled(!perQuestionTimerEnabled)} />
                </label>
                {perQuestionTimerEnabled && (
                  <div style={{ marginTop: 8 }}>
                    <span className={styles.sectionLabel}>Time per question (seconds)</span>
                    <input type="number" min={1} max={86400} className={styles.input} value={perQuestionTimeSeconds} onChange={(e) => setPerQuestionTimeSeconds(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g. 300" style={{ marginTop: 4 }} />
                  </div>
                )}
              </div>
              {featureFlags && (featureFlags.disableCopyPaste || featureFlags.tabSwitch || featureFlags.webcam) && (
                <div className={styles.section}>
                  <div className={styles.panelTitle}>Features (from your plan)</div>
                  {featureFlags.disableCopyPaste && (
                    <label className={styles.toggleRow}>
                      <span className={styles.toggleLabel}>Disable copy-paste</span>
                      <span className={`${styles.toggle} ${!allowCopyPaste ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setAllowCopyPaste(!allowCopyPaste)} onKeyDown={(e) => e.key === 'Enter' && setAllowCopyPaste(!allowCopyPaste)} />
                    </label>
                  )}
                  {featureFlags.webcam && (
                    <label className={styles.toggleRow}>
                      <span className={styles.toggleLabel}>Webcam proctoring</span>
                      <span className={`${styles.toggle} ${proctoringWebcam ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setProctoringWebcam(!proctoringWebcam)} onKeyDown={(e) => e.key === 'Enter' && setProctoringWebcam(!proctoringWebcam)} />
                    </label>
                  )}
                  {featureFlags.tabSwitch && (
                    <label className={styles.toggleRow}>
                      <span className={styles.toggleLabel}>Auto-terminate on tab switch</span>
                      <span className={`${styles.toggle} ${proctoringTabSwitch ? styles.on : ''}`} role="button" tabIndex={0} onClick={() => setProctoringTabSwitch(!proctoringTabSwitch)} onKeyDown={(e) => e.key === 'Enter' && setProctoringTabSwitch(!proctoringTabSwitch)} />
                    </label>
                  )}
                </div>
              )}
              <div className={styles.modalActions}>
                <button type="button" className={styles.topBtn} onClick={() => setShowSettings(false)}>Cancel</button>
                <button type="button" className={styles.topBtnPrimary} onClick={() => { saveConfig(); setShowSettings(false); }}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCandidatePreview && (
        <div className={styles.candidateOverlay} role="dialog" aria-label="Preview as candidate">
          <header className={styles.candidateHeader}>
            <span>Preview as candidate – {test?.name} ({duration} min, {selected.length} questions)</span>
            <button type="button" className={styles.previewCloseBtn} onClick={() => setShowCandidatePreview(false)}>Close</button>
          </header>
          <div className={styles.candidateBody}>
            {selected.length === 0 ? (
              <div className={styles.candidateEmpty}>Add questions to the assessment to preview as candidate.</div>
            ) : previewQuestionLoading ? (
              <div className={styles.candidateEmpty}>Loading assessment…</div>
            ) : previewQuestions.length === 0 ? (
              <div className={styles.candidateEmpty}>Could not load questions.</div>
            ) : (() => {
              const idx = Math.min(previewQuestionIndex, previewQuestions.length - 1);
              const q = previewQuestions[idx];
              const hasPrev = idx > 0;
              const hasNext = idx < previewQuestions.length - 1;
              const code = typeof q.boilerplate_code === 'object' && q.boilerplate_code
                ? (q.boilerplate_code.python || q.boilerplate_code.javascript || q.boilerplate_code.java || Object.values(q.boilerplate_code)[0] || '')
                : '';
              return (
                <>
                  <div className={styles.candidateNav}>
                    <span className={styles.candidateNavLabel}>Questions</span>
                    <div className={styles.candidateNavStrip}>
                      {previewQuestions.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          className={`${styles.candidateNavBtn} ${i === idx ? styles.candidateNavBtnActive : ''}`}
                          onClick={() => setPreviewQuestionIndex(i)}
                          aria-label={`Question ${i + 1}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>
                    <div className={styles.candidateNavArrows}>
                      <button type="button" className={styles.candidateArrow} onClick={() => setPreviewQuestionIndex((i) => Math.max(0, i - 1))} disabled={!hasPrev} aria-label="Previous question">← Prev</button>
                      <span className={styles.candidateNavCounter}>Question {idx + 1} of {previewQuestions.length}</span>
                      <button type="button" className={styles.candidateArrow} onClick={() => setPreviewQuestionIndex((i) => Math.min(previewQuestions.length - 1, i + 1))} disabled={!hasNext} aria-label="Next question">Next →</button>
                    </div>
                  </div>
                  <div className={styles.candidateContent}>
                  <section className={styles.candidateProblem}>
                    <h2 className={styles.candidateTitle}>{q.title}</h2>
                    <div className={styles.candidateMeta}>
                      <span className={styles.candidateTag}>{q.difficulty}</span>
                      <span className={styles.candidateTime}>{q.est_time_mins ?? 30} min</span>
                    </div>
                    <div className={styles.candidateDescription} dangerouslySetInnerHTML={{ __html: simpleMarkdownToHtml(q.description || '') }} />
                    {q.test_cases?.filter((tc) => !tc.is_hidden).length > 0 && (
                      <>
                        <h3 className={styles.candidateExamplesTitle}>Examples</h3>
                        {q.test_cases.filter((tc) => !tc.is_hidden).map((tc, i) => (
                          <div key={i} className={styles.candidateExample}>
                            <div className={styles.candidateExampleLabel}>Input</div>
                            <pre className={styles.candidateExamplePre}>{tc.input_text || '(none)'}</pre>
                            <div className={styles.candidateExampleLabel}>Output</div>
                            <pre className={styles.candidateExamplePre}>{tc.expected_output || '(none)'}</pre>
                          </div>
                        ))}
                      </>
                    )}
                  </section>
                  <section className={styles.candidateEditor}>
                    <div className={styles.candidateEditorLabel}>Starter code – Question {idx + 1}</div>
                    <div className={styles.candidateEditorWrap}>
                      <Editor
                        height="100%"
                        language="python"
                        value={code}
                        theme="vs-dark"
                        options={{ readOnly: true, minimap: { enabled: false }, fontSize: 14 }}
                      />
                    </div>
                  </section>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
