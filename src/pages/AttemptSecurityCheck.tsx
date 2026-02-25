import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

export default function AttemptSecurityCheck() {
  const { inviteToken } = useParams<{ inviteToken: string }>();
  const navigate = useNavigate();
  const [fullscreenOn, setFullscreenOn] = useState(false);
  const [webcamOn, setWebcamOn] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [testName, setTestName] = useState<string>('');
  const [proctoringTabSwitch, setProctoringTabSwitch] = useState(false);
  const [proctoringWebcam, setProctoringWebcam] = useState(false);
  const [flagsLoaded, setFlagsLoaded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const onFullscreenChange = () => {
      setFullscreenOn(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!inviteToken) return;
    let cancelled = false;
    fetch(`/api/invites/redeem/${inviteToken}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.testName) setTestName(data.testName);
        setProctoringTabSwitch(data?.proctoringTabSwitch === true);
        setProctoringWebcam(data?.proctoringWebcam === true);
        setFlagsLoaded(true);
      })
      .catch(() => setFlagsLoaded(true));
    return () => { cancelled = true; };
  }, [inviteToken]);

  useEffect(() => {
    if (!flagsLoaded || !proctoringWebcam) return;
    setWebcamError(null);
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        streamRef.current = stream;
        setWebcamOn(true);
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((err) => {
        setWebcamOn(false);
        setWebcamError(err?.message || 'Could not access webcam. Please allow camera access.');
      });
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setWebcamOn(false);
    };
  }, [flagsLoaded, proctoringWebcam]);

  useEffect(() => {
    if (webcamOn && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [webcamOn]);

  useEffect(() => {
    if (!flagsLoaded || !inviteToken) return;
    if (!proctoringTabSwitch && !proctoringWebcam) {
      navigate(`/attempt/${inviteToken}/start`, { replace: true });
    }
  }, [flagsLoaded, inviteToken, proctoringTabSwitch, proctoringWebcam, navigate]);

  const requestFullscreen = () => {
    document.documentElement.requestFullscreen().catch(() => {
      setFullscreenOn(false);
    });
  };

  const canStart = (proctoringTabSwitch ? fullscreenOn : true) && (proctoringWebcam ? webcamOn : true);

  const handleStart = () => {
    if (!canStart || !inviteToken) return;
    navigate(`/attempt/${inviteToken}/start`, { replace: true });
  };

  if (!inviteToken) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0b0f', color: '#fafafa' }}>
        <p>Invalid link.</p>
      </div>
    );
  }

  if (!flagsLoaded || (!proctoringTabSwitch && !proctoringWebcam)) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0b0f', color: '#a1a1aa' }}>
        <p>Loading…</p>
      </div>
    );
  }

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
      <div style={{ width: '100%', maxWidth: 520, border: '1px solid #27272a', borderRadius: 12, padding: 28 }}>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Security check</div>
        <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 24px' }}>
          {testName ? `Before you start "${testName}"` : 'Before you start'}
          {(proctoringTabSwitch && proctoringWebcam) ? ' — enable fullscreen and webcam to continue.' : proctoringTabSwitch ? ' — enable fullscreen to continue.' : ' — enable webcam to continue.'}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {proctoringTabSwitch && (
            <div
              style={{
                padding: 16,
                background: fullscreenOn ? 'rgba(34, 197, 94, 0.1)' : 'rgba(39, 39, 42, 0.5)',
                border: `1px solid ${fullscreenOn ? '#22c55e' : '#3f3f46'}`,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Fullscreen</div>
                <div style={{ fontSize: 13, color: '#a1a1aa' }}>You must take the test in fullscreen mode.</div>
              </div>
              {fullscreenOn ? (
                <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 14 }}>✓ On</span>
              ) : (
                <button
                  type="button"
                  onClick={requestFullscreen}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4f46e5',
                    color: '#fff',
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Enter fullscreen
                </button>
              )}
            </div>
          )}

          {proctoringWebcam && (
            <div
              style={{
                padding: 16,
                background: webcamOn ? 'rgba(34, 197, 94, 0.1)' : 'rgba(39, 39, 42, 0.5)',
                border: `1px solid ${webcamOn ? '#22c55e' : '#3f3f46'}`,
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Webcam</div>
                  <div style={{ fontSize: 13, color: '#a1a1aa' }}>Your camera must be on during the assessment.</div>
                </div>
                {webcamOn && <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 14 }}>✓ On</span>}
              </div>
              {webcamOn && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{ width: 160, height: 120, objectFit: 'cover', borderRadius: 8, background: '#27272a' }}
                    title="Webcam preview"
                  />
                  <span style={{ fontSize: 13, color: '#a1a1aa' }}>Camera preview</span>
                </div>
              )}
              {webcamError && (
                <p style={{ margin: 0, fontSize: 13, color: '#f87171' }}>{webcamError}</p>
              )}
            </div>
          )}
        </div>

        <div style={{ marginTop: 28, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button
            type="button"
            onClick={handleStart}
            disabled={!canStart}
            style={{
              padding: '12px 24px',
              borderRadius: 10,
              border: 'none',
              background: canStart ? '#4f46e5' : '#3f3f46',
              color: '#fff',
              fontWeight: 700,
              fontSize: 15,
              cursor: canStart ? 'pointer' : 'not-allowed',
            }}
          >
            Start assessment
          </button>
        </div>
        {!canStart && (
          <p style={{ marginTop: 12, fontSize: 13, color: '#71717a', textAlign: 'center' }}>
            {proctoringTabSwitch && proctoringWebcam
              ? 'Enable fullscreen and webcam to unlock the Start button.'
              : proctoringTabSwitch
                ? 'Enter fullscreen to unlock the Start button.'
                : 'Enable webcam to unlock the Start button.'}
          </p>
        )}
      </div>
    </div>
  );
}
