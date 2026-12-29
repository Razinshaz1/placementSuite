import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { usePlacementSuite } from '../store/usePlacementSuite';

type AuthMode = 'signin' | 'signup' | 'magic';

export function LoginPage() {
  const {
    user,
    authReady,
    signInWithPassword,
    signUpWithPassword,
    signInWithMagicLink,
  } = usePlacementSuite();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-loading">Checking session…</div>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const clearForm = () => {
    setDisplayName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'magic') {
      setSubmitting(true);
      const result = await signInWithMagicLink(normalizedEmail);
      setSubmitting(false);
      if (!result.ok) {
        setError(result.error ?? 'Could not send email code.');
        return;
      }
      setInfo(
        `We sent a one-time sign-in link to ${normalizedEmail}. Open it to access your workspace.`,
      );
      return;
    }

    if (mode === 'signin') {
      if (!password) {
        setError('Enter your password.');
        return;
      }
      setSubmitting(true);
      const result = await signInWithPassword(normalizedEmail, password);
      setSubmitting(false);
      if (!result.ok) {
        setError(result.error ?? 'Invalid email or password.');
        return;
      }
      clearForm();
      navigate('/', { replace: true });
      return;
    }

    // Sign Up
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError('Enter your full name or username.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await signUpWithPassword(trimmedName, normalizedEmail, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not create account.');
      return;
    }

    // Clear all form inputs immediately after a successful signup.
    clearForm();

    if (result.needsEmailConfirmation) {
      setMode('signin');
      setInfo('Account created! Please sign in.');
      return;
    }

    navigate('/', { replace: true });
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-brand">
          <span className="brand__mark" aria-hidden="true">
            PS
          </span>
          <span className="auth-brand__name">The Placement Suite</span>
        </div>

        <div className="auth-card">
          <div className="auth-card__head">
            <h1 className="auth-card__title">
              {mode === 'signup'
                ? 'Create your workspace'
                : mode === 'magic'
                  ? 'Sign in with email code'
                  : 'Welcome back'}
            </h1>
            <p className="auth-card__desc">
              {mode === 'signup'
                ? 'Set up a private account for your jobs, resume, and applications.'
                : mode === 'magic'
                  ? 'Enter your email and we will send a one-time sign-in link.'
                  : 'Sign in to access your private job matches, resume, and tracker.'}
            </p>
          </div>

          {mode !== 'magic' ? (
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={mode === 'signin' ? 'auth-tab auth-tab--active' : 'auth-tab'}
                onClick={() => switchMode('signin')}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={mode === 'signup' ? 'auth-tab auth-tab--active' : 'auth-tab'}
                onClick={() => switchMode('signup')}
              >
                Sign Up
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="notice notice--err auth-notice" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {info ? (
            <div className="auth-success" role="status">
              <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{info}</span>
            </div>
          ) : null}

          <form className="form-stack" onSubmit={(e) => void handleSubmit(e)} noValidate>
            {mode === 'signup' ? (
              <label className="field">
                <span className="field__label">Full Name / Username</span>
                <input
                  type="text"
                  className="input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aarav Sharma"
                  autoComplete="name"
                  required
                />
              </label>
            ) : null}

            <label className="field">
              <span className="field__label">Email</span>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            {mode !== 'magic' ? (
              <label className="field">
                <span className="field__label">Password</span>
                <div className="password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'
                    }
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff size={16} strokeWidth={1.75} />
                    ) : (
                      <Eye size={16} strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </label>
            ) : null}

            {mode === 'signup' ? (
              <label className="field">
                <span className="field__label">Confirm Password</span>
                <div className="password-wrap">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="input password-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={16} strokeWidth={1.75} />
                    ) : (
                      <Eye size={16} strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </label>
            ) : null}

            <button
              type="submit"
              className="btn-primary auth-submit"
              disabled={submitting}
            >
              {mode === 'magic' ? (
                <>
                  <Mail size={15} strokeWidth={1.75} aria-hidden="true" />
                  {submitting ? 'Sending link…' : 'Send Email Code'}
                </>
              ) : mode === 'signup' ? (
                submitting ? 'Creating account…' : 'Create Account'
              ) : submitting ? (
                'Signing in…'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {isSupabaseConfigured ? (
            <div className="auth-alt">
              {mode === 'magic' ? (
                <button
                  type="button"
                  className="auth-alt__link"
                  onClick={() => switchMode('signin')}
                >
                  Back to password sign in
                </button>
              ) : (
                <button
                  type="button"
                  className="auth-alt__link"
                  onClick={() => switchMode('magic')}
                >
                  Use email code instead
                </button>
              )}
            </div>
          ) : null}
        </div>

        <p className="auth-footnote">
          {isSupabaseConfigured
            ? 'Your workspace is isolated to your account and synced securely.'
            : 'Accounts are stored privately in this browser with PBKDF2-SHA256 password hashing.'}
        </p>
      </div>
    </div>
  );
}
