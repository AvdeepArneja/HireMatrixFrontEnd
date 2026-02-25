import { useEffect } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { getSuperAdminToken, clearSuperAdminToken } from '../api/client';
import PlatformOverview from '../pages/superadmin/PlatformOverview';
import Placeholder from '../pages/superadmin/Placeholder';
import styles from './SuperAdminLayout.module.css';

const WORKERS: Array<{ id: string; cpu: number; ram: number; status: string }> = [];

export default function SuperAdminLayout() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!getSuperAdminToken()) {
      navigate('/platform/login', { replace: true });
    }
  }, [navigate]);

  if (!getSuperAdminToken()) {
    return null;
  }

  return (
    <div className={styles.root}>
      <aside className={styles.sidebar}>
        <nav className={styles.nav}>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>GLOBAL</div>
            <NavLink to="/superadmin" end className={styles.navLink}>
              Overview
            </NavLink>
            <NavLink to="/superadmin/analytics" className={styles.navLink}>
              Analytics
            </NavLink>
          </div>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>MANAGEMENT</div>
            <NavLink to="/superadmin/tenants" className={styles.navLink}>
              Tenant Directory
              {WORKERS.length > 0 && <span className={styles.badge}>0</span>}
            </NavLink>
            <NavLink to="/superadmin/access" className={styles.navLink}>
              User Access Control
            </NavLink>
            <NavLink to="/superadmin/subscriptions" className={styles.navLink}>
              Subscription Plans
            </NavLink>
          </div>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>CONTENT</div>
            <NavLink to="/superadmin/questions" className={styles.navLink}>
              Global Question Bank
            </NavLink>
            <NavLink to="/superadmin/templates" className={styles.navLink}>
              Test Templates
            </NavLink>
          </div>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>HEALTH</div>
            <NavLink to="/superadmin/logs" className={styles.navLink}>
              System Logs
            </NavLink>
          </div>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>EXECUTION WORKERS</div>
            {WORKERS.length === 0 ? (
              <span className={styles.rootAccess}>No workers</span>
            ) : (
              WORKERS.map((w) => (
                <div
                  key={w.id}
                  className={`${styles.workerRow} ${styles[`worker_${w.status}`]}`}
                  title={`${w.id}: CPU ${w.cpu}%, RAM ${w.ram}%`}
                >
                  <span className={styles.workerId}>{w.id}</span>
                  <span className={styles.workerStats}>{w.cpu}% CPU · {w.ram}% RAM</span>
                </div>
              ))
            )}
          </div>
          <div className={styles.navSection}>
            <div className={styles.sectionLabel}>superadmin</div>
            <span className={styles.rootAccess}>root access</span>
          </div>
        </nav>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <h1 className={styles.appTitle}>HireMatrix SUPERADMIN</h1>
          <input
            type="search"
            placeholder="Search tenants, org_id, users..."
            className={styles.search}
            aria-label="Search"
          />
          <div className={styles.topbarRight}>
            <span className={styles.alertOk}>No workers</span>
            <button
              type="button"
              className={styles.userButton}
              aria-label="Sign out"
              onClick={() => {
                clearSuperAdminToken();
                navigate('/platform/login', { replace: true });
              }}
            >
              Sign out
            </button>
          </div>
        </header>
        <div className={styles.content}>
          <Routes>
            <Route index element={<PlatformOverview />} />
            <Route path="analytics" element={<Placeholder title="Analytics" />} />
            <Route path="tenants" element={<Placeholder title="Tenant Directory" />} />
            <Route path="access" element={<Placeholder title="User Access Control" />} />
            <Route path="subscriptions" element={<Placeholder title="Subscription Plans" />} />
            <Route path="questions" element={<Placeholder title="Global Question Bank" />} />
            <Route path="templates" element={<Placeholder title="Test Templates" />} />
            <Route path="logs" element={<Placeholder title="System Logs" />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
