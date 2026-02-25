import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiGet } from '../../api/client';
import type { Assessment } from './OrgDashboard';
import styles from './OrgDashboard.module.css';

const formatDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

export default function AssessmentsList() {
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [tableTab, setTableTab] = useState<'all' | 'active' | 'draft' | 'closed'>('all');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchTests = useCallback(async () => {
    setFetchError(null);
    setLoading(true);
    try {
      const data = await apiGet<Assessment[]>('/api/org/tests');
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setFetchError(message === 'Unauthorized' ? 'Not signed in.' : 'Could not load assessments. Is the backend running?');
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const filteredAssessments =
    tableTab === 'all' ? assessments
    : assessments.filter((a) => a.status === tableTab);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Assessments</h1>
        <p className={styles.subtitle}>View and manage your tests.</p>
      </header>

      <section className={styles.tableSection}>
        <div className={styles.tabs}>
          {(['all', 'active', 'draft', 'closed'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`${styles.tab} ${tableTab === t ? styles.tabActive : ''}`}
              onClick={() => setTableTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div className={styles.tableWrap}>
          {loading ? (
            <div className={styles.emptyState}>Loading…</div>
          ) : fetchError ? (
            <div className={styles.emptyState}>
              <p className={styles.errorText}>{fetchError}</p>
              <button type="button" className={styles.retryBtn} onClick={() => fetchTests()}>
                Retry
              </button>
            </div>
          ) : filteredAssessments.length === 0 ? (
            <div className={styles.emptyState}>
              No assessments yet.{' '}
              <button type="button" className={styles.retryBtn} onClick={() => navigate('/admin/assessments/new')}>
                Create one
              </button>
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>TEST NAME</th>
                  <th>CREATED</th>
                  <th>INVITED / DONE</th>
                  <th>PASS / FAIL</th>
                  <th>AVG TIME</th>
                  <th>INTEGRITY</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssessments.map((a) => (
                  <tr key={a.id}>
                    <td className={styles.colName}><Link to={`/admin/assessments/${a.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{a.name}</Link></td>
                    <td>{formatDate(a.created_at)}</td>
                    <td>{a.invited_count ?? 0}/{a.done_count ?? 0}</td>
                    <td>
                      <span className={styles.pass}>{a.pass_count ?? 0}✓</span>
                      {' / '}
                      <span className={styles.fail}>{a.fail_count ?? 0}✗</span>
                    </td>
                    <td>{a.avg_time_minutes != null ? `${a.avg_time_minutes}m` : '—'}</td>
                    <td>{a.integrity_pct != null ? `${a.integrity_pct}%` : '—'}</td>
                    <td>
                      <span className={a.status === 'active' ? styles.statusActive : a.status === 'closed' ? styles.statusClosed : ''}>
                        • {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
