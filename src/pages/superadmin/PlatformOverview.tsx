import { useState, useEffect, useCallback } from 'react';
import { superAdminApiGet, superAdminApiPatch } from '../../api/client';
import styles from './PlatformOverview.module.css';

export interface OrgFeatures {
  fullscreen: boolean;
  tabSwitch: boolean;
  webcam: boolean;
  disableCopyPaste: boolean;
  disableExtensions: boolean;
  globalQuestionBank: boolean;
}

export interface OrgRow {
  id: string;
  name: string;
  slug: string;
  subscriptionTier: string;
  candidateInviteLimit: number;
  proctoringEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  features?: OrgFeatures;
}

const DEFAULT_FEATURES: OrgFeatures = {
  fullscreen: true,
  tabSwitch: true,
  webcam: false,
  disableCopyPaste: true,
  disableExtensions: false,
  globalQuestionBank: true,
};

const FEATURE_LABELS: { key: keyof OrgFeatures; label: string }[] = [
  { key: 'fullscreen', label: 'Fullscreen' },
  { key: 'tabSwitch', label: 'Tab switch proctoring' },
  { key: 'webcam', label: 'Webcam proctoring' },
  { key: 'disableCopyPaste', label: 'Disable copy-paste' },
  { key: 'disableExtensions', label: 'Disable extensions' },
  { key: 'globalQuestionBank', label: 'Global question bank' },
];

const formatDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

export default function PlatformOverview() {
  const [live] = useState(true);
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [featuresModalOrg, setFeaturesModalOrg] = useState<OrgRow | null>(null);
  const [featuresDraft, setFeaturesDraft] = useState<OrgFeatures>(DEFAULT_FEATURES);
  const [featuresSaving, setFeaturesSaving] = useState(false);
  const [featuresError, setFeaturesError] = useState<string | null>(null);
  const executionTrend: Array<{ hour: number; count: number }> = [];
  const mrrData: Array<{ month: string; value: number }> = [];
  const totalTenants = orgs.length;
  const criticalWorkers = 0;
  const workerTotal = 0;

  const fetchOrgs = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await superAdminApiGet<OrgRow[]>('/api/super-admin/organizations');
      setOrgs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations');
      setOrgs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrgs();
  }, [fetchOrgs]);

  const openFeaturesModal = (org: OrgRow) => {
    setFeaturesModalOrg(org);
    setFeaturesDraft(org.features ?? DEFAULT_FEATURES);
    setFeaturesError(null);
  };

  const closeFeaturesModal = () => {
    setFeaturesModalOrg(null);
    setFeaturesError(null);
  };

  const setFeature = (key: keyof OrgFeatures, value: boolean) => {
    setFeaturesDraft((prev) => ({ ...prev, [key]: value }));
  };

  const saveFeatures = async () => {
    if (!featuresModalOrg) return;
    setFeaturesSaving(true);
    setFeaturesError(null);
    try {
      await superAdminApiPatch(`/api/super-admin/organizations/${featuresModalOrg.id}/features`, {
        fullscreen: featuresDraft.fullscreen,
        tabSwitch: featuresDraft.tabSwitch,
        webcam: featuresDraft.webcam,
        disableCopyPaste: featuresDraft.disableCopyPaste,
        disableExtensions: featuresDraft.disableExtensions,
        globalQuestionBank: featuresDraft.globalQuestionBank,
      });
      await fetchOrgs();
      closeFeaturesModal();
    } catch (err) {
      setFeaturesError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setFeaturesSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>Platform Overview</h2>
          <p className={styles.subtitle}>
            All registered organizations. Set feature flags per tenant.
          </p>
        </div>
        <span className={styles.liveBadge}>{live ? 'Live' : 'Paused'}</span>
      </header>

      <div className={styles.metrics}>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total Tenants</div>
          <div className={styles.cardValue}>{totalTenants}</div>
          <div className={styles.cardMeta}>registered organizations</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Live Candidates</div>
          <div className={styles.cardValue}>—</div>
          <div className={styles.cardMeta}>active test sessions</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>System Health</div>
          <div className={styles.cardValue}>{workerTotal ? `A ${workerTotal - criticalWorkers}/${workerTotal}` : '—'}</div>
          <div className={styles.cardMeta}>{criticalWorkers ? `${criticalWorkers} critical` : 'No workers'}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Monthly MRR</div>
          <div className={styles.cardValue}>—</div>
          <div className={styles.cardMeta}>—</div>
        </div>
      </div>

      <div className={styles.twoCol}>
        <section className={styles.tenantSection}>
          <p className={styles.tenantDesc}>
            Each row is scoped to a unique org_id. Use Features to set tenant-level flags.
          </p>
          <div className={styles.tenantHeader}>
            <h3 className={styles.sectionTitle}>Tenant Directory</h3>
            <button type="button" className={styles.newTenantBtn}>+ New Tenant</button>
          </div>
          <div className={styles.tableWrap}>
            {loading ? (
              <div className={styles.emptyState}>Loading…</div>
            ) : error ? (
              <div className={styles.emptyState}>
                <p style={{ color: '#f87171', marginBottom: 8 }}>{error}</p>
                <button type="button" onClick={() => fetchOrgs()} style={{ padding: '8px 16px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 8 }}>Retry</button>
              </div>
            ) : orgs.length === 0 ? (
              <div className={styles.emptyState}>No organizations yet.</div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ORG_ID</th>
                    <th>ORGANIZATION</th>
                    <th>SLUG</th>
                    <th>TIER</th>
                    <th>INVITE LIMIT</th>
                    <th>CREATED</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {orgs.map((o) => (
                    <tr key={o.id}>
                      <td><code className={styles.code}>{o.id}</code></td>
                      <td>
                        <div className={styles.orgCell}>
                          <span className={styles.orgName}>{o.name}</span>
                        </div>
                      </td>
                      <td><span className={styles.tier}>{o.slug}</span></td>
                      <td><span className={styles.tier}>{o.subscriptionTier}</span></td>
                      <td>{o.candidateInviteLimit}</td>
                      <td>{formatDate(o.createdAt)}</td>
                      <td>
                        <span className={styles.statusActive}>Active</span>
                      </td>
                      <td>
                        <button type="button" className={styles.featuresBtn} onClick={() => openFeaturesModal(o)} title="Feature flags">
                          Features
                        </button>
                        <button type="button" className={styles.iconBtn} title="More">⋯</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <div className={styles.rightCol}>
          <section className={styles.dockerSection}>
            <div className={styles.dockerHeader}>
              <h3 className={styles.sectionTitle}>Code execution - last 24h</h3>
              <span className={styles.engineUp}>—</span>
            </div>
            {executionTrend.length === 0 ? (
              <div className={styles.emptyChart}>No execution data</div>
            ) : (
              <div className={styles.chart}>
                <svg viewBox="0 0 400 120" className={styles.chartSvg}>
                  <polyline
                    fill="none"
                    stroke="url(#execGrad)"
                    strokeWidth="2"
                    points={executionTrend.map((d, i) =>
                      `${(i / (executionTrend.length - 1 || 1)) * 380 + 10},${120 - (d.count / 200) * 100}`
                    ).join(' ')}
                  />
                  <defs>
                    <linearGradient id="execGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            )}
            <div className={styles.workerGrid}>
              {orgs.length === 0 && executionTrend.length === 0 ? (
                <div className={styles.emptyWorkers}>No workers</div>
              ) : null}
            </div>
          </section>

          <section className={styles.revenueSection}>
            <h3 className={styles.sectionTitle}>MRR last 6 months</h3>
            {mrrData.length === 0 ? (
              <div className={styles.emptyChart}>No revenue data</div>
            ) : (
              <>
                <div className={styles.revenueBar}>
                  {mrrData.map((d) => (
                    <div key={d.month} className={styles.revenueBarItem}>
                      <div
                        className={styles.revenueBarFill}
                        style={{ height: `${(d.value / 70) * 100}%` }}
                      />
                      <span className={styles.revenueBarLabel}>{d.month}</span>
                    </div>
                  ))}
                </div>
                <p className={styles.revenueGrowth}>—</p>
              </>
            )}
          </section>
        </div>
      </div>

      {featuresModalOrg && (
        <div className={styles.modalBackdrop} onClick={closeFeaturesModal} role="dialog" aria-modal="true" aria-labelledby="features-modal-title">
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 id="features-modal-title" className={styles.modalTitle}>Feature flags</h2>
            <p className={styles.modalSubtitle}>{featuresModalOrg.name} ({featuresModalOrg.slug})</p>
            {FEATURE_LABELS.map(({ key, label }) => (
              <div key={key} className={styles.featureRow}>
                <span className={styles.featureLabel}>{label}</span>
                <button
                  type="button"
                  className={styles.toggle}
                  data-on={featuresDraft[key] ? 'true' : 'false'}
                  onClick={() => setFeature(key, !featuresDraft[key])}
                  aria-pressed={featuresDraft[key]}
                  aria-label={`${label} ${featuresDraft[key] ? 'on' : 'off'}`}
                />
              </div>
            ))}
            {featuresError && <p style={{ color: '#f87171', fontSize: 14, marginTop: 12 }}>{featuresError}</p>}
            <div className={styles.modalActions}>
              <button type="button" className={styles.modalBtn} onClick={closeFeaturesModal}>Cancel</button>
              <button type="button" className={styles.modalBtnPrimary} onClick={saveFeatures} disabled={featuresSaving}>
                {featuresSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
