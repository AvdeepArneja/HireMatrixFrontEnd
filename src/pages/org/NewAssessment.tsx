import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiPost } from '../../api/client';
import styles from './NewAssessment.module.css';

export default function NewAssessment() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [passingPercentage, setPassingPercentage] = useState(75);
  const [scheduledStartAt, setScheduledStartAt] = useState('');
  const [scheduledEndAt, setScheduledEndAt] = useState('');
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
    const passing = Math.max(0, Math.min(100, Number(passingPercentage) || 75));
    setSubmitting(true);
    try {
      await apiPost('/api/org/tests', {
        name: name.trim(),
        description: description.trim() || null,
        duration_minutes: duration,
        passing_percentage: passing,
        scheduled_start_at: scheduledStartAt.trim() || null,
        scheduled_end_at: scheduledEndAt.trim() || null,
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
          <label className={styles.label}>
            Passing marks (%)
            <input
              type="number"
              min={0}
              max={100}
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(Number(e.target.value) ?? 75)}
              className={styles.input}
              title="Candidates need this percentage of total marks to pass"
            />
            <span className={styles.hint}>Candidates pass if their score is at least {passingPercentage}% of total marks.</span>
          </label>
          <div className={styles.label}>
            <span>Schedule (optional)</span>
            <span className={styles.hint}>If set, the invite link is only accessible between start and end. Leave empty for no schedule.</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                Start (date & time)
                <input
                  type="datetime-local"
                  value={scheduledStartAt}
                  onChange={(e) => setScheduledStartAt(e.target.value)}
                  className={styles.input}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                End (date & time)
                <input
                  type="datetime-local"
                  value={scheduledEndAt}
                  onChange={(e) => setScheduledEndAt(e.target.value)}
                  className={styles.input}
                />
              </label>
            </div>
          </div>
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
