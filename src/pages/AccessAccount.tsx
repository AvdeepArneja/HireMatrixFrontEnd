import { useNavigate } from 'react-router-dom';
import styles from './AccessAccount.module.css';

/**
 * Main login/access page for developers and orgs.
 * Two-panel layout: For Companies (orgs/recruiters) | For Developers (candidates).
 * Super Admin uses a separate URL: /platform/login
 */
export default function AccessAccount() {
  const navigate = useNavigate();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.logo}>HireMatrix</div>
        <nav className={styles.nav}>
          <span className={styles.navItem}>Products</span>
          <span className={styles.navItem}>Solutions</span>
          <span className={styles.navItem}>Resources</span>
          <span className={styles.navItem}>Pricing</span>
        </nav>
        <div className={styles.headerActions}>
          <button type="button" className={styles.headerBtnSecondary} onClick={() => {}}>
            Log In
          </button>
          <button type="button" className={styles.headerBtnPrimary} onClick={() => {}}>
            Create a free account
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.panels}>
          <section className={styles.panel}>
            <span className={styles.tag}>BUSINESS</span>
            <h2 className={styles.panelTitle}>For Companies</h2>
            <p className={styles.panelDesc}>
              Thousands of companies have embraced the new way to hire and upskill developers
              across roles and throughout their careers.
            </p>
            <button
              type="button"
              className={styles.loginBtn}
              onClick={() => navigate('/login/org')}
            >
              Login
            </button>
            <p className={styles.noAccount}>
              Don&apos;t have an account?{' '}
              <a href="#contact-sales" className={styles.link}>Contact sales</a>
              {' or '}
              <a href="#free-trial" className={styles.link}>Get free trial</a>
            </p>
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>For Developers</h2>
            <p className={styles.panelDesc}>
              Join developers worldwide: practice coding skills, prepare for interviews,
              and get hired.
            </p>
            <button
              type="button"
              className={styles.loginBtn}
              onClick={() => navigate('/login/developer')}
            >
              Login
            </button>
            <p className={styles.noAccount}>
              Don&apos;t have an account?{' '}
              <a href="#signup" className={styles.link}>Sign up.</a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
