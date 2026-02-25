import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { apiGet, apiPost, apiPut } from '../../api/client';
import styles from './QuestionBank.module.css';

type Question = {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  owner_type: string;
  boilerplate_code?: Record<string, string> | null;
};

export default function QuestionForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const q = await apiGet<Question>(`/api/org/questions/${id}`);
        if (!cancelled) {
          setTitle(q.title);
          setDescription(q.description || '');
          setDifficulty((q.difficulty as 'easy' | 'medium' | 'hard') || 'medium');
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    setSaving(true);
    try {
      if (isEdit && id) {
        await apiPut(`/api/org/questions/${id}`, { title: title.trim(), description: description.trim() || null, difficulty });
      } else {
        await apiPost('/api/org/questions', { title: title.trim(), description: description.trim() || null, difficulty });
      }
      navigate('/admin/questions', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className={styles.loading}>Loading question…</div>;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{isEdit ? 'Edit Question' : 'New Question'}</h1>
          <p className={styles.subtitle}>
            {isEdit ? 'Update your private question.' : 'Add a question to your organization’s bank. It will appear in the Test Builder.'}
          </p>
        </div>
      </header>
      <form onSubmit={handleSubmit} className={styles.formPage}>
        {error && <p className={styles.formError}>{error}</p>}
        <div className={styles.formSection}>
          <label className={styles.formLabel}>Title *</label>
          <input
            type="text"
            className={styles.formInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Two Sum - return indices of two numbers that add up to target"
            maxLength={500}
          />
        </div>
        <div className={styles.formSection}>
          <label className={styles.formLabel}>Description</label>
          <textarea
            className={styles.formTextarea}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Problem statement, examples, constraints..."
          />
        </div>
        <div className={styles.formSection}>
          <label className={styles.formLabel}>Difficulty</label>
          <select
            className={styles.formSelect}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <div className={styles.formActions}>
          <button type="submit" className={styles.newBtn} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save' : 'Create question'}
          </button>
          <Link to="/admin/questions" className={styles.cancelBtn}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
