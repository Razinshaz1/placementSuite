import { useEffect, useState, type FormEvent } from 'react';
import { Check, Mail, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { usePlacementSuite } from '../store/usePlacementSuite';

export function LoginModal() {
  const {
    showLoginModal,
    user,
    isGuest,
    continueAsGuest,
    closeLoginModal,
    signInWithMagicLink,
  } = usePlacementSuite();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!showLoginModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isGuest) {
        closeLoginModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLoginModal, isGuest, closeLoginModal]);

  if (!showLoginModal || user) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSentTo(null);
    setSubmitting(true);

    const result = await signInWithMagicLink(email);
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.error ?? 'Could not send magic link.');
      return;
    }

    setSentTo(email.trim());
  };

  return (
    <div
      className="auth-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => {
        if (isGuest) closeLoginModal();
      }}
    >
      <div
        className="auth-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="auth-card__top">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              PS
            </span>
            <span className="brand__text">
              <span className="brand__name">The Placement Suite</span>
              <span className="brand__sub">Cloud Sync · Magic Link</span>
            </span>
          </div>
          {isGuest ? (
            <button
              type="button"
              className="notif-dismiss"
              onClick={closeLoginModal}
              aria-label="Close sign in dialog"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        <h2 id="auth-modal-title" className="auth-card__title">
          Sign in to sync your placement data
        </h2>
        <p className="auth-card__desc">
          Enter your email to receive a passwordless magic link. Your resume,
          saved jobs, analyses, and application pipeline stay scoped securely to
          your account.
        </p>

        {!isSupabaseConfigured ? (
          <div className="inline-notice" style={{ marginBottom: 0 }}>
            Supabase environment variables are not set on this build. Continue as
            Guest to use local storage cache.
          </div>
        ) : sentTo ? (
          <div className="auth-success" role="status">
            <Check size={18} strokeWidth={2.2} aria-hidden="true" />
            <div>
              <strong>Magic link sent!</strong> Check{' '}
              <span className="font-mono">{sentTo}</span> and click the link to
              sign in.
            </div>
          </div>
        ) : (
          <form className="suite-form" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field__label">Email Address</span>
              <input
                type="email"
                className="field__input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            {errorMsg ? <p className="field-error" style={{ margin: 0 }}>{errorMsg}</p> : null}

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
              style={{ width: '100%' }}
            >
              <Mail size={15} strokeWidth={1.85} aria-hidden="true" />
              {submitting ? 'Sending link…' : 'Send Magic Link'}
            </button>
          </form>
        )}

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn-secondary"
          style={{ width: '100%' }}
          onClick={continueAsGuest}
        >
          Continue as Guest (Local Only)
        </button>
      </div>
    </div>
  );
}
