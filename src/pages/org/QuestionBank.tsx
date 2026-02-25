import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiDelete } from '../../api/client';
import styles from './QuestionBank.module.css';

export type QuestionRow = {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  owner_type: string;
  question_type?: string;
  created_at: string;
  updated_at?: string;
};

export default function QuestionBank() {
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | 'global' | 'org'>('all');

  const fetchQuestions = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await apiGet<QuestionRow[]>('/api/org/questions');
      setQuestions(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load questions');
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const filtered =
    tab === 'all' ? questions
    : tab === 'global' ? questions.filter((q) => q.owner_type === 'SYSTEM')
    : questions.filter((q) => q.owner_type === 'ORG');

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this question? This cannot be undone.')) return;
    try {
      await apiDelete(`/api/org/questions/${id}`);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Delete failed');
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Question Bank</h1>
          <p className={styles.subtitle}>Global questions (read-only) and your organization’s private questions.</p>
        </div>
        <Link to="/admin/questions/new" className={styles.newBtn}>+ New Question</Link>
      </header>

      <div className={styles.tabs}>
        <button type="button" className={`${styles.tab} ${tab === 'all' ? styles.active : ''}`} onClick={() => setTab('all')}>
          All
        </button>
        <button type="button" className={`${styles.tab} ${tab === 'global' ? styles.active : ''}`} onClick={() => setTab('global')}>
          Global Bank
        </button>
        <button type="button" className={`${styles.tab} ${tab === 'org' ? styles.active : ''}`} onClick={() => setTab('org')}>
          My Org
        </button>
      </div>

      <div className={styles.panel}>
        {loading ? (
          <div className={styles.loading}>Loading…</div>
        ) : error ? (
          <div className={styles.error}>{error}</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            {tab === 'org' ? 'No private questions yet. Create one with + New Question.' : 'No questions in this bank.'}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Difficulty</th>
                  <th>Source</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id}>
                    <td className={styles.colTitle}>{q.title}</td>
                    <td>
                      <span className={`${styles.badge} ${q.question_type === 'MCQ' ? styles.mcq : ''}`}>
                        {q.question_type === 'MCQ' ? 'MCQ' : 'Coding'}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.colDifficulty} ${styles[`difficulty${q.difficulty.charAt(0).toUpperCase() + q.difficulty.slice(1)}` as keyof typeof styles] || ''}`}>
                        {q.difficulty}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.badge} ${q.owner_type === 'SYSTEM' ? styles.global : styles.org}`}>
                        {q.owner_type === 'SYSTEM' ? 'Global' : 'My Org'}
                      </span>
                    </td>
                    <td>{new Date(q.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className={styles.actions}>
                        {q.owner_type === 'ORG' && (
                          <>
                            <Link to={`/admin/questions/${q.id}/edit`} className={styles.actionBtn}>Edit</Link>
                            <button type="button" className={`${styles.actionBtn} ${styles.danger}`} onClick={() => handleDelete(q.id)}>Delete</button>
                          </>
                        )}
                        {q.owner_type === 'SYSTEM' && <span className={styles.badge}>Read-only</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
