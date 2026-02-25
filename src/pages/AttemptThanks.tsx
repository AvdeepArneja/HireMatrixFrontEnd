import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AttemptThanks() {
  const navigate = useNavigate();
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (secondsLeft <= 0) {
      navigate('/login', { replace: true });
      return;
    }
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [secondsLeft, navigate]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0c0c0e',
        color: '#fafafa',
        padding: 24,
      }}
    >
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 16 }}>Thank you</h1>
      <p style={{ fontSize: 18, color: '#a1a1aa', marginBottom: 24, textAlign: 'center' }}>
        Your assessment has been submitted successfully.
      </p>
      <p style={{ fontSize: 14, color: '#71717a' }}>
        Redirecting to HireMatrix in {secondsLeft} second{secondsLeft !== 1 ? 's' : ''}…
      </p>
    </div>
  );
}
