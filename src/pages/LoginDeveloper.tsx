import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import styles from './LoginOrg.module.css';

/**
 * Developer/Candidate login — reached from Access Account "For Developers" → Login.
 * Candidates typically join via magic link; this can be email-only or a simple login.
 */
export default function LoginDeveloper() {
  const [email, setEmail] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // In production: request magic link. For now, could redirect to a "check your email" page
    navigate('/admin', { replace: true });
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>HireMatrix</h1>
        <p className={styles.subtitle}>Developer login</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.label}>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="you@email.com"
              autoComplete="email"
            />
          </label>
          <p className={styles.hint}>
            We&apos;ll send you a magic link to sign in. No password needed.
          </p>
          <button type="submit" className={styles.button}>
            Send magic link
          </button>
        </form>
        <p className={styles.back}>
          <Link to="/login" className={styles.link}>← Back to access</Link>
        </p>
      </div>
    </div>
  );
}
