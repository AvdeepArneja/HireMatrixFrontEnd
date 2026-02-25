import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setSuperAdminToken } from '../api/client';
import styles from './SuperAdminLogin.module.css';

/**
 * Super Admin login — separate URL and UI from main access.
 * URL: /platform/login (not linked from public pages).
 */
export default function SuperAdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/superadmin/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error || 'Login failed');
        return;
      }
      const token = (data as { token?: string }).token;
      if (!token) {
        setError('Invalid response');
        return;
      }
      setSuperAdminToken(token);
      navigate('/superadmin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.badge}>PLATFORM</div>
        <h1 className={styles.title}>Platform Admin</h1>
        <p className={styles.subtitle}>Super Admin access only</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && (
            <p style={{ color: '#f87171', fontSize: 14, margin: 0 }}>{error}</p>
          )}
          <label className={styles.label}>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="superadmin@hirematrix.dev"
              autoComplete="email"
              required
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
              required
            />
          </label>
          <button type="submit" className={styles.button} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
