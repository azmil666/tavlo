import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { TavloBrandMark } from '../../components/ui/TavloBrandMark';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { useAuth } from './AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      errors.email = 'Please enter a valid email address';
    }
    if (password.length < 10) {
      errors.password = 'Password must be at least 10 characters';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({
        email: trimmedEmail,
        password,
        displayName: displayName.trim() || undefined,
      });
      navigate('/app', { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
      } else {
        setFormError('Unable to create account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-canvas px-4 py-12 text-ink">
      <img
        src="/images/hero-workspace.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 blur-[2px]"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(229,241,252,0.75) 0%, rgba(247,248,245,0.92) 60%, rgba(239,244,240,0.95) 100%)',
        }}
        aria-hidden="true"
      />
      <main className="relative z-10 mx-auto w-full max-w-md rounded-3xl border border-hairline bg-elevated/95 p-6 shadow-xl backdrop-blur-md sm:p-8">
        <div className="border-b border-hairline pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-serif text-xl font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
          >
            <TavloBrandMark className="h-6 w-6 shrink-0" />
            <span>Tavlo</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">Create your workspace</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Start a private, connected knowledge space in seconds.
          </p>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          {formError ? <Toast variant="error" title={formError} /> : null}

          <Input
            label="Display name"
            name="displayName"
            type="text"
            autoComplete="name"
            placeholder="Your name (optional)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />

          <Input
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            required
          />

          <div className="space-y-1">
            <Input
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 10 characters"
              hint="Minimum 10 characters."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
              >
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>
          </div>

          <Button type="submit" variant="primary" className="w-full" loading={submitting}>
            {submitting ? 'Creating workspace…' : 'Create workspace'}
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4 text-xs text-ink-secondary">
          <Link
            to="/login"
            className="font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Already have an account? Sign in
          </Link>
          <Link
            to="/"
            className="hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
