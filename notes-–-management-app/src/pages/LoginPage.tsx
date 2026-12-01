import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, NotebookPen, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { user, login, loginDemo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/home" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      showToast('Welcome back!');
      navigate('/home', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to log in. Please check your credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginDemo();
      showToast('Sample workspace ready!');
      navigate('/home', { replace: true });
    } catch {
      setError('Could not launch sample workspace. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-hero-brand">
          <div className="sidebar-brand-icon" aria-hidden="true">
            <NotebookPen size={22} />
          </div>
          <div>
            <div className="sidebar-brand-title">Notes</div>
            <div className="sidebar-brand-sub">Management App</div>
          </div>
        </div>

        <div className="auth-hero-content">
          <h1 className="auth-hero-title">Capture ideas clearly. Find them in seconds.</h1>
          <p className="auth-hero-desc">
            A calm, focused workspace for your daily notes, checklists, study summaries, and
            timed reminders.
          </p>
          <ul className="auth-feature-list">
            <li>
              <CheckCircle2 size={18} />
              Rich text notes with headings, links, images & checklists
            </li>
            <li>
              <CheckCircle2 size={18} />
              Color-coded categories, tags, pinning & live search
            </li>
            <li>
              <CheckCircle2 size={18} />
              Smart reminders, auto-save, dark mode & PDF/TXT export
            </li>
          </ul>
        </div>

        <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.72)' }}>
          Capture • Organize • Save
        </div>
      </div>

      <main className="auth-form-side">
        <div className="auth-card">
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Sign in to your notes</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Enter your email and password to open your workspace.
            </p>
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="form-input"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '4px' }}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Log In'}
            </button>
          </form>

          <div className="auth-divider">or</div>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%' }}
            onClick={handleDemo}
            disabled={submitting}
          >
            <Sparkles size={16} />
            Explore with Sample Notes
          </button>

          <p className="auth-switch">
            New here? <Link to="/signup">Create an account</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
