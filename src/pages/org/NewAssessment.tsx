import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiPost } from '../../api/client';
import styles from './NewAssessment.module.css';

export default function NewAssessment() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
      setError('Duration must be between 1 and 480 minutes');
      return;
    }
    setSubmitting(true);
    try {
      await apiPost('/api/org/tests', {
        name: name.trim(),
        description: description.trim() || null,
        duration_minutes: duration,
        allow_copy_paste: false,
        proctoring_tab_switch: true,
        proctoring_webcam: false,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create assessment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>New Assessment</h1>
        <p className={styles.subtitle}>Create a new test. You can add questions and invite candidates after.</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <p className={styles.error}>{error}</p>}
          <label className={styles.label}>
            Name *
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={styles.input}
              placeholder="e.g. Senior Backend Engineer"
              maxLength={255}
            />
          </label>
          <label className={styles.label}>
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={styles.textarea}
              placeholder="Optional description"
              rows={3}
            />
          </label>
          <label className={styles.label}>
            Duration (minutes) *
            <input
              type="number"
              min={1}
              max={480}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
              className={styles.input}
            />
          </label>
          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={() => navigate('/admin')}>
              Cancel
            </button>
            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? 'Creating…' : 'Create assessment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
