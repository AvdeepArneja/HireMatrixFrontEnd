import { useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './RegisterOrg.module.css';

export type PlanId = 'free' | 'next' | 'pro' | 'pro_max';

export const PLANS: { id: PlanId; name: string; features: string[] }[] = [
  {
    id: 'free',
    name: 'Free',
    features: ['Up to 20 students', 'Create & run tests', 'Basic proctoring'],
  },
  {
    id: 'next',
    name: 'Next',
    features: ['Everything in Free', 'Access to global question bank', 'Up to 20 students'],
  },
  {
    id: 'pro',
    name: 'Pro',
    features: ['Everything in Next', 'Up to 100 students', 'Global question bank'],
  },
  {
    id: 'pro_max',
    name: 'Pro Max',
    features: [
      'Everything in Pro',
      'Full-screen enforcement',
      'Disable copy-paste',
      'Webcam proctoring',
      'All proctoring & security features',
    ],
  },
];

export type OrgRegistrationDetails = {
  organizationName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  message?: string;
};

export default function RegisterOrg() {
  const [step, setStep] = useState<'form' | 'plans'>('form');
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const [details, setDetails] = useState<OrgRegistrationDetails>({
    organizationName: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    message: '',
  });
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { organizationName, contactName, contactEmail } = details;
    if (!organizationName.trim()) {
      setError('Organization name is required');
      return;
    }
    if (!contactName.trim()) {
      setError('Contact name is required');
      return;
    }
    if (!contactEmail.trim()) {
      setError('Contact email is required');
      return;
    }
    setStep('plans');
  };

  const [submitting, setSubmitting] = useState(false);

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) {
      setError('Please select a plan');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/register-org', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          organizationName: details.organizationName.trim(),
          contactName: details.contactName.trim(),
          contactEmail: details.contactEmail.trim(),
          contactPhone: details.contactPhone?.trim() || undefined,
          message: details.message?.trim() || undefined,
          planId: selectedPlan,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || res.statusText);
      }
      setSubmitSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitSuccess) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>Request received</h1>
          <p className={styles.subtitle}>
            Thanks for your interest. We’ll review your details and get back to you at{' '}
            <strong>{details.contactEmail}</strong>.
          </p>
          <p className={styles.subtitle}>Selected plan: <strong>{PLANS.find((p) => p.id === selectedPlan)?.name}</strong></p>
          <Link to="/login/org" className={styles.button}>
            Back to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Request registration</h1>
        <p className={styles.subtitle}>
          {step === 'form'
            ? 'Tell us about your organization.'
            : 'Choose a plan for your organization.'}
        </p>

        {step === 'form' ? (
          <form onSubmit={handleDetailsSubmit} className={styles.form}>
            {error && <p className={styles.error}>{error}</p>}
            <label className={styles.label}>
              Organization name
              <input
                type="text"
                value={details.organizationName}
                onChange={(e) => setDetails((d) => ({ ...d, organizationName: e.target.value }))}
                className={styles.input}
                placeholder="Your company name"
                autoComplete="organization"
              />
            </label>
            <label className={styles.label}>
              Contact name
              <input
                type="text"
                value={details.contactName}
                onChange={(e) => setDetails((d) => ({ ...d, contactName: e.target.value }))}
                className={styles.input}
                placeholder="Full name"
                autoComplete="name"
              />
            </label>
            <label className={styles.label}>
              Contact email
              <input
                type="email"
                value={details.contactEmail}
                onChange={(e) => setDetails((d) => ({ ...d, contactEmail: e.target.value }))}
                className={styles.input}
                placeholder="you@company.com"
                autoComplete="email"
              />
            </label>
            <label className={styles.label}>
              Contact phone
              <input
                type="tel"
                value={details.contactPhone}
                onChange={(e) => setDetails((d) => ({ ...d, contactPhone: e.target.value }))}
                className={styles.input}
                placeholder="Optional"
                autoComplete="tel"
              />
            </label>
            <label className={styles.label}>
              Message
              <textarea
                value={details.message ?? ''}
                onChange={(e) => setDetails((d) => ({ ...d, message: e.target.value }))}
                className={styles.textarea}
                placeholder="Anything else you'd like us to know (optional)"
                rows={3}
              />
            </label>
            <div className={styles.actions}>
              <button type="submit" className={styles.button}>
                Next: Choose plan
              </button>
              <Link to="/login/org" className={styles.linkButton}>
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <form onSubmit={handlePlanSubmit} className={styles.form}>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.planGrid}>
              {PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  className={`${styles.planCard} ${selectedPlan === plan.id ? styles.planCardSelected : ''}`}
                  onClick={() => setSelectedPlan(plan.id)}
                >
                  <span className={styles.planName}>{plan.name}</span>
                  <ul className={styles.planFeatures}>
                    {plan.features.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.linkButton} onClick={() => setStep('form')}>
                ← Back
              </button>
              <button type="submit" className={styles.button} disabled={!selectedPlan || submitting}>
                {submitting ? 'Submitting…' : 'Submit request'}
              </button>
            </div>
          </form>
        )}

        <p className={styles.back}>
          <Link to="/login/org" className={styles.link}>← Back to login</Link>
        </p>
      </div>
    </div>
  );
}
