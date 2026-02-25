import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiGet } from '../../api/client';
import styles from './OrgDashboard.module.css';

export interface LeaderboardEntry {
  rank: number;
  candidateName: string;
  candidateEmail: string;
  totalScore: number;
  maxScore: number;
}

export interface TestLeaderboardResponse {
  testId: string;
  testName: string;
  leaderboard: LeaderboardEntry[];
}

export default function TestLeaderboard() {
  const { testId } = useParams<{ testId: string }>();
  const [data, setData] = useState<TestLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!testId) return;
    setFetchError(null);
    setLoading(true);
    try {
      const res = await apiGet<TestLeaderboardResponse>(`/api/org/leaderboard/tests/${testId}`);
      setData(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setFetchError(message === 'Unauthorized' ? 'Not signed in.' : 'Could not load leaderboard.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  if (!testId) {
    return (
      <div className={styles.page}>
        <p className={styles.errorText}>Missing test ID.</p>
        <Link to="/admin/leaderboard" className={styles.retryBtn} style={{ display: 'inline-block', marginTop: 8, textDecoration: 'none' }}>
          Back to Leaderboard
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/admin/leaderboard" style={{ fontSize: 14, color: '#71717a', marginBottom: 8, display: 'inline-block', textDecoration: 'none' }}>
          ← Back to Leaderboard
        </Link>
        <h1 className={styles.title}>{data?.testName ?? 'Leaderboard'}</h1>
        <p className={styles.subtitle}>Candidates sorted by score (highest first).</p>
      </header>

      <section className={styles.tableSection}>
        <div className={styles.tableWrap}>
          {loading ? (
            <div className={styles.emptyState}>Loading…</div>
          ) : fetchError ? (
            <div className={styles.emptyState}>
              <p className={styles.errorText}>{fetchError}</p>
              <button type="button" className={styles.retryBtn} onClick={() => fetchLeaderboard()}>
                Retry
              </button>
            </div>
          ) : !data || data.leaderboard.length === 0 ? (
            <div className={styles.emptyState}>No submissions for this test yet.</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>RANK</th>
                  <th>NAME</th>
                  <th>EMAIL</th>
                  <th>SCORE</th>
                </tr>
              </thead>
              <tbody>
                {data.leaderboard.map((e) => (
                  <tr key={e.rank}>
                    <td>{e.rank}</td>
                    <td className={styles.colName}>{e.candidateName}</td>
                    <td>{e.candidateEmail}</td>
                    <td>
                      <strong>{e.totalScore}</strong>
                      {e.maxScore > 0 && <span style={{ color: '#71717a' }}> / {e.maxScore}</span>}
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
