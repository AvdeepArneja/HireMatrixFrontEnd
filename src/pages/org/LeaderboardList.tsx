import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../../api/client';
import styles from './OrgDashboard.module.css';

export interface LeaderboardTest {
  id: string;
  name: string;
  submittedCount: number;
}

export default function LeaderboardList() {
  const [tests, setTests] = useState<LeaderboardTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchTests = useCallback(async () => {
    setFetchError(null);
    setLoading(true);
    try {
      const data = await apiGet<LeaderboardTest[]>('/api/org/leaderboard/tests');
      setTests(Array.isArray(data) ? data : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setFetchError(message === 'Unauthorized' ? 'Not signed in.' : 'Could not load leaderboard tests.');
      setTests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Leaderboard</h1>
        <p className={styles.subtitle}>View scores by test. Only tests with at least one submission appear here.</p>
      </header>

      <section className={styles.tableSection}>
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
          ) : tests.length === 0 ? (
            <div className={styles.emptyState}>
              No active tests yet. Invite candidates and have them submit a test to see leaderboards here.
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>TEST NAME</th>
                  <th>SUBMISSIONS</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {tests.map((t) => (
                  <tr key={t.id}>
                    <td className={styles.colName}>{t.name}</td>
                    <td>{t.submittedCount}</td>
                    <td>
                      <Link to={`/admin/leaderboard/${t.id}`} className={styles.retryBtn} style={{ display: 'inline-block', textDecoration: 'none' }}>
                        View leaderboard
                      </Link>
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
