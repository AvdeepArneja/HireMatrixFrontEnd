import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import styles from './LoginOrg.module.css';

const ORG_LOGIN_EMAIL = 'admin@mountblue.com';
const ORG_LOGIN_PASSWORD = 'MountBlue';

/** Org Admin / Recruiter login — reached from Access Account "For Companies" → Login */
export default function LoginOrg() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const emailTrim = email.trim().toLowerCase();
    if (emailTrim !== ORG_LOGIN_EMAIL || password !== ORG_LOGIN_PASSWORD) {
      setError('Invalid email or password. Use admin@mountblue.com / MountBlue');
      return;
    }
    navigate('/admin', { replace: true });
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>HireMatrix</h1>
        <p className={styles.subtitle}>Company login</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <p className={styles.error}>{error}</p>}
          <label className={styles.label}>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
              className={styles.input}
              placeholder="Enter your email"
              autoComplete="email"
            />
          </label>
          <label className={styles.label}>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              className={styles.input}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className={styles.button}>
            Login
          </button>
        </form>
        <p className={styles.registerPrompt}>
          Don&apos;t have an account?{' '}
          <Link to="/login/org/register" className={styles.link}>Request registration</Link>
        </p>
        <p className={styles.back}>
          <Link to="/login" className={styles.link}>← Back to access</Link>
        </p>
      </div>
    </div>
  );
}
