import { useState, useEffect, useCallback, useRef } from 'react';
import { apiGet, apiPost } from '../../api/client';
import type { Assessment } from './OrgDashboard';
import styles from './OrgDashboard.module.css';

export interface InviteRow {
  id: string;
  candidateEmail: string;
  candidateName: string | null;
  status: string;
  createdAt: string;
  submittedAt: string | null;
  expiresAt: string;
}

const formatDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

export default function Candidates() {
  const [publishedTests, setPublishedTests] = useState<Assessment[]>([]);
  const [invitesByTestId, setInvitesByTestId] = useState<Record<string, InviteRow[]>>({});
  const [loadingTests, setLoadingTests] = useState(true);
  const [loadingInvitesFor, setLoadingInvitesFor] = useState<Set<string>>(new Set());
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [uploadTargetTestId, setUploadTargetTestId] = useState<string | null>(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvMessage, setCsvMessage] = useState<{ testId: string; type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchTests = useCallback(async () => {
    setFetchError(null);
    setLoadingTests(true);
    try {
      const data = await apiGet<Assessment[]>('/api/org/tests');
      const list = Array.isArray(data) ? data : [];
      setPublishedTests(list.filter((t) => t.status === 'active'));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setFetchError(message === 'Unauthorized' ? 'Not signed in.' : 'Could not load assessments.');
      setPublishedTests([]);
    } finally {
      setLoadingTests(false);
    }
  }, []);

  const fetchInvitesForTest = useCallback(async (testId: string) => {
    setLoadingInvitesFor((prev) => new Set(prev).add(testId));
    try {
      const data = await apiGet<InviteRow[]>(`/api/org/tests/${testId}/invites`);
      setInvitesByTestId((prev) => ({ ...prev, [testId]: Array.isArray(data) ? data : [] }));
    } catch (err) {
      setInvitesByTestId((prev) => ({ ...prev, [testId]: [] }));
    } finally {
      setLoadingInvitesFor((prev) => {
        const next = new Set(prev);
        next.delete(testId);
        return next;
      });
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  useEffect(() => {
    publishedTests.forEach((t) => fetchInvitesForTest(t.id));
  }, [publishedTests, fetchInvitesForTest]);

  const handleCsvSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setCsvMessage(null);
    const testId = uploadTargetTestId;
    if (!file || !testId) {
      setUploadTargetTestId(null);
      return;
    }
    setCsvUploading(true);
    try {
      const csvContent = await file.text();
      if (!csvContent.trim()) {
        setCsvMessage({ testId, type: 'error', text: 'File is empty.' });
        return;
      }
      await apiPost<{ jobId: string }>(`/api/org/tests/${testId}/import-csv`, {
        csv: csvContent,
        expires_in_days: 7,
      });
      setCsvMessage({ testId, type: 'success', text: 'Import started. Invites will appear shortly.' });
      setTimeout(() => fetchInvitesForTest(testId), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setCsvMessage({ testId, type: 'error', text: message });
    } finally {
      setCsvUploading(false);
      setUploadTargetTestId(null);
    }
  };

  const openFileForTest = (testId: string) => {
    setUploadTargetTestId(testId);
    setCsvMessage(null);
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Candidates</h1>
        <p className={styles.subtitle}>
          Upload a CSV per assessment to invite candidates and view who has been invited.
        </p>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCsvSelect}
        disabled={csvUploading}
        style={{ display: 'none' }}
      />

      {loadingTests ? (
        <div className={styles.emptyState}>Loading assessments…</div>
      ) : fetchError ? (
        <div className={styles.emptyState}>
          <p className={styles.errorText}>{fetchError}</p>
          <button type="button" className={styles.retryBtn} onClick={() => fetchTests()}>
            Retry
          </button>
        </div>
      ) : publishedTests.length === 0 ? (
        <div className={styles.emptyState}>
          No published assessments. Publish one from Assessments to invite candidates here.
        </div>
      ) : (
        <div className={styles.cardGrid}>
          {publishedTests.map((test) => {
            const invites = invitesByTestId[test.id] ?? [];
            const loadingInvites = loadingInvitesFor.has(test.id);
            const msg = csvMessage?.testId === test.id ? csvMessage : null;
            return (
              <article key={test.id} className={styles.assessmentCard}>
                <h2 className={styles.chartTitle} style={{ marginBottom: 8 }}>{test.name}</h2>
                <p className={styles.chartDesc} style={{ marginBottom: 12 }}>
                  CSV: <code className={styles.code}>email</code> required, <code className={styles.code}>name</code> optional.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                  <button
                    type="button"
                    className={styles.retryBtn}
                    disabled={csvUploading}
                    onClick={() => openFileForTest(test.id)}
                  >
                    {csvUploading && uploadTargetTestId === test.id ? 'Uploading…' : 'Upload CSV'}
                  </button>
                  {msg?.type === 'success' && <span style={{ color: '#22c55e', fontSize: 14 }}>{msg.text}</span>}
                  {msg?.type === 'error' && <span className={styles.errorText}>{msg.text}</span>}
                </div>
                <h3 className={styles.chartTitle} style={{ fontSize: 14, marginBottom: 8 }}>Invited</h3>
                {loadingInvites ? (
                  <div className={styles.emptyState} style={{ padding: 16 }}>Loading…</div>
                ) : invites.length === 0 ? (
                  <div className={styles.emptyState} style={{ padding: 16 }}>No one invited yet.</div>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>NAME</th>
                          <th>EMAIL</th>
                          <th>STATUS</th>
                          <th>INVITED</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invites.map((inv) => (
                          <tr key={inv.id}>
                            <td className={styles.colName}>{inv.candidateName || '—'}</td>
                            <td>{inv.candidateEmail}</td>
                            <td>
                              <span
                                className={
                                  inv.status === 'submitted'
                                    ? styles.statusActive
                                    : inv.status === 'pending'
                                      ? ''
                                      : styles.partial
                                }
                              >
                                {inv.status}
                              </span>
                            </td>
                            <td>{formatDate(inv.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
