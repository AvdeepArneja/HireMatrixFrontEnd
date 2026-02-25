import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import styles from './LoginOrg.module.css';

/** Org Admin / Recruiter login — reached from Access Account "For Companies" → Login */
export default function LoginOrg() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('/admin', { replace: true });
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>HireMatrix</h1>
        <p className={styles.subtitle}>Company login</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.label}>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="you@company.com"
              autoComplete="email"
            />
          </label>
          <label className={styles.label}>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={styles.input}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className={styles.button}>
            Login
          </button>
        </form>
        <p className={styles.back}>
          <Link to="/login" className={styles.link}>← Back to access</Link>
        </p>
      </div>
    </div>
  );
}
