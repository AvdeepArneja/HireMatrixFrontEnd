import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../../api/client';
import styles from './OrgDashboard.module.css';

export type Assessment = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  duration_minutes: number;
  status: 'draft' | 'active' | 'closed';
  invited_count?: number;
  done_count?: number;
  pass_count?: number;
  fail_count?: number;
  avg_time_minutes?: number | null;
  integrity_pct?: number | null;
};

const subtitleDate = () => {
  const d = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

type OrgMe = { name: string; slug: string };

export default function OrgDashboard() {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [orgName, setOrgName] = useState<string>('MountBlue');
  const [tableTab, setTableTab] = useState<'all' | 'active' | 'draft' | 'closed'>('all');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<OrgMe>('/api/org/me').then((o) => setOrgName(o.name)).catch(() => {});
  }, []);

  const fetchTests = useCallback(async () => {
    setFetchError(null);
    setLoading(true);
    try {
      const data = await apiGet<Assessment[]>('/api/org/tests');
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setFetchError(message === 'Unauthorized' ? 'Not signed in.' : 'Could not load assessments. Is the backend running at http://localhost:3000?');
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  // Refetch when user comes back to this tab (e.g. after creating an assessment in another tab)
  useEffect(() => {
    const onFocus = () => fetchTests();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchTests]);

  const filteredAssessments =
    tableTab === 'all' ? assessments
    : assessments.filter((a) => a.status === tableTab);

  const activeCount = assessments.filter((a) => a.status === 'active').length;
  const draftCount = assessments.filter((a) => a.status === 'draft').length;
  const totalInvited = assessments.reduce((s, a) => s + (a.invited_count ?? 0), 0);
  const totalDone = assessments.reduce((s, a) => s + (a.done_count ?? 0), 0);
  const totalPass = assessments.reduce((s, a) => s + (a.pass_count ?? 0), 0);
  const hasScores = totalDone > 0;
  const avgScorePct = hasScores ? Math.round(((totalPass / totalDone) * 100)) : 0;
  const integrityAlerts: { candidate: string; detail: string }[] = [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Recruitment Command Center</h1>
        <p className={styles.subtitle}>{orgName} | live dashboard | {subtitleDate()}</p>
      </header>

      <div className={styles.metrics}>
        <div className={styles.card}>
          <div className={styles.cardIcon} style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' }}>📊</div>
          <div className={styles.cardMain}>
            <div className={styles.cardValue}>{activeCount} Active Tests</div>
            <div className={styles.cardMeta}>{draftCount} drafts pending</div>
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardIcon} style={{ background: 'rgba(249, 115, 22, 0.2)', color: '#fb923c' }}>👤</div>
          <div className={styles.cardMain}>
            <div className={styles.cardValue}>0 Pending Invites</div>
            <div className={styles.cardMeta}>{totalInvited} total sent</div>
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardIcon} style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80' }}>📈</div>
          <div className={styles.cardMain}>
            <div className={styles.cardValue}>{hasScores ? `${avgScorePct}%` : '—'} Avg Score (Overall)</div>
            <div className={styles.cardMeta}>all active tests</div>
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardIcon} style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171' }}>🛡</div>
          <div className={styles.cardMain}>
            <div className={styles.cardValue}>— Proctoring Integrity</div>
            <div className={styles.cardMeta}>{integrityAlerts.length} high-severity flags</div>
          </div>
        </div>
      </div>

      <div className={styles.chartSection}>
        <h3 className={styles.chartTitle}>Score Trend - This Week</h3>
        <p className={styles.chartDesc}>Average candidate score across all active assessments.</p>
        {!hasScores ? (
          <div className={styles.emptyChart}>No score data yet</div>
        ) : (
          <div className={styles.chartLegend}>
            <span>No trend data yet</span>
          </div>
        )}
      </div>

      <div className={styles.twoCol}>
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
              <div className={styles.emptyState}>No assessments yet. Create one with New Assessment.</div>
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

        <div className={styles.rightPanels}>
          <section className={styles.panel}>
            <h3 className={styles.panelTitle}>
              <span className={styles.panelIconGreen}>●</span> Security Health
            </h3>
            <ul className={styles.securityList}>
              <li><span className={styles.securityLabel}>Webcam Monitoring</span><span className={styles.on}>ON</span></li>
              <li><span className={styles.securityLabel}>Tab Switch Detection</span><span className={styles.on}>ON</span></li>
              <li><span className={styles.securityLabel}>Copy-Paste Block</span><span className={styles.on}>ON</span></li>
              <li><span className={styles.securityLabel}>IP Monitoring</span><span className={styles.on}>ON</span></li>
              <li><span className={styles.securityLabel}>Full-Screen Lock</span><span className={styles.partial}>PARTIAL</span></li>
            </ul>
          </section>
          <section className={styles.panel}>
            <h3 className={styles.panelTitle}>
              <span className={styles.panelIconRed}>⚠</span> Integrity Alerts
              {integrityAlerts.length > 0 && <span className={styles.highBadge}>{integrityAlerts.length} HIGH</span>}
            </h3>
            <ul className={styles.alertsList}>
              {integrityAlerts.length === 0 ? (
                <li className={styles.alertItem}>
                  <span className={styles.alertDetail}>No alerts</span>
                </li>
              ) : (
                integrityAlerts.map((alert) => (
                  <li key={alert.candidate} className={styles.alertItem}>
                    <span className={styles.alertName}>{alert.candidate}</span>
                    <span className={styles.alertDetail}>{alert.detail}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
