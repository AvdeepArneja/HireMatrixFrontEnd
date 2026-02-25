import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

type RedeemResponse = {
  inviteId: string;
  testId: string;
  testName: string;
  durationMinutes: number | null;
  candidateEmail: string;
  candidateName: string | null;
  allowCopyPaste?: boolean;
  proctoringTabSwitch?: boolean;
  proctoringWebcam?: boolean;
  /** When link is outside schedule window */
  access?: 'ok' | 'scheduled';
  /** ISO date string - test starts at this time (when access === 'scheduled') */
  startsAt?: string;
};

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

function CountdownToStart({ testName, startsAt, onRefresh }: { testName: string; startsAt: string; onRefresh: () => void }) {
  const [leftMs, setLeftMs] = useState(() => Math.max(0, new Date(startsAt).getTime() - Date.now()));
  useEffect(() => {
    const end = new Date(startsAt).getTime();
    const tick = () => {
      const now = Date.now();
      const rem = Math.max(0, end - now);
      setLeftMs(rem);
      if (rem === 0) onRefresh();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startsAt, onRefresh]);
  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>{testName}</div>
      <div style={{ color: '#a1a1aa', marginBottom: 24 }}>This test has not started yet.</div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: '#71717a', marginBottom: 8 }}>Time until test starts</div>
        <div style={{ fontFamily: 'monospace', fontSize: 36, fontWeight: 700, letterSpacing: 4, color: '#fafafa' }}>
          {formatCountdown(leftMs)}
        </div>
        <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>hr : min : sec</div>
      </div>
      {leftMs === 0 && (
        <p style={{ color: '#22c55e', fontWeight: 600 }}>The test is now open. Refreshing…</p>
      )}
    </div>
  );
}

export default function AttemptInstructions() {
  const { inviteToken } = useParams<{ inviteToken: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<RedeemResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!inviteToken) {
        setError('Missing invite token.');
        setLoading(false);
        return;
      }
      try {
        const resp = await fetch(`/api/invites/redeem/${inviteToken}`);
        const json = (await resp.json()) as any;
        if (!resp.ok) {
          const msg = typeof json?.error === 'string' ? json.error : 'Could not redeem invite link.';
          throw new Error(msg);
        }
        if (!cancelled) setData(json as RedeemResponse);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const start = () => {
    if (!inviteToken) return;
    const needsSecurity = data?.proctoringWebcam || data?.proctoringTabSwitch;
    navigate(needsSecurity ? `/attempt/${inviteToken}/security` : `/attempt/${inviteToken}/start`);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 24,
        background: '#0b0b0f',
        color: '#fafafa',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ width: '100%', maxWidth: 820, border: '1px solid #27272a', borderRadius: 12, padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>HireMatrix Assessment</div>
          <div style={{ color: '#a1a1aa', fontSize: 13 }}>Instructions</div>
        </div>

        <div style={{ height: 1, background: '#27272a', margin: '16px 0' }} />

        {loading ? (
          <div style={{ color: '#a1a1aa' }}>Loading invite…</div>
        ) : error ? (
          <div>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>This link can’t be used.</div>
            <div style={{ color: '#a1a1aa' }}>{error}</div>
          </div>
        ) : data?.access === 'scheduled' && data.startsAt ? (
          <CountdownToStart testName={data.testName} startsAt={data.startsAt} onRefresh={() => window.location.reload()} />
        ) : data ? (
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>{data.testName}</div>
            <div style={{ color: '#a1a1aa', marginBottom: 18 }}>
              {data.durationMinutes ? `${data.durationMinutes} min` : 'No time limit set'}
              {' · '}
              {data.candidateName ? data.candidateName : data.candidateEmail}
            </div>

            <ul style={{ display: 'grid', gap: 10, lineHeight: 1.5, marginBottom: 18, paddingLeft: 20 }}>
              <li>
                <strong>Make sure you have a stable internet connection</strong> and enough time to finish the assessment.
              </li>
              <li>
                Click <strong>Start</strong> when you’re ready. The coding environment will open next.
              </li>
              <li>
                Your work is auto-saved periodically while you type.
              </li>
            </ul>

            {((data.allowCopyPaste === false) || data.proctoringWebcam || data.proctoringTabSwitch) && (
              <div style={{ marginBottom: 18, padding: 14, background: 'rgba(39, 39, 42, 0.6)', borderRadius: 8, border: '1px solid #3f3f46' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: '#e4e4e7' }}>Proctoring & rules for this assessment</div>
                <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, lineHeight: 1.5, fontSize: 14, color: '#a1a1aa' }}>
                  {data.allowCopyPaste === false && (
                    <li>
                      <strong style={{ color: '#fafafa' }}>Copy-paste is disabled</strong> — Blocks clipboard in IDE &amp; MCQ areas.
                    </li>
                  )}
                  {data.proctoringWebcam && (
                    <li>
                      <strong style={{ color: '#fafafa' }}>Webcam proctoring</strong> — Records candidate face during session.
                    </li>
                  )}
                  {data.proctoringTabSwitch && (
                    <li>
                      <strong style={{ color: '#fafafa' }}>Auto-terminate on tab switch</strong> — Switching tabs may submit your test after violations.
                    </li>
                  )}
                </ul>
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={start}
                style={{
                  background: '#4f46e5',
                  border: '1px solid #4f46e5',
                  color: 'white',
                  padding: '10px 16px',
                  borderRadius: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Start
              </button>
            </div>
          </div>
        ) : (
          <div style={{ color: '#a1a1aa' }}>No invite data.</div>
        )}
      </div>
    </div>
  );
}

