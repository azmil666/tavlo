import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { useAuth } from './AuthContext';
import { AuthShell } from './AuthShell';

const authInputClass =
  'border-[#D6CEC0]! bg-white! hover:border-[#ABA192]! focus-visible:outline-[#C8533D]!';

const authSubmitClass =
  'w-full bg-[#C8533D]! text-[#FCFBF7]! hover:bg-[#B24430]! shadow-[0_2px_10px_rgba(178,68,48,0.22)] focus-visible:outline-[#C8533D]!';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const rawNext = searchParams.get('next');
  const safeNext = rawNext && rawNext.startsWith('/app') ? rawNext : '/app';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      errors.email = 'Please enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      navigate(safeNext, { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
      } else {
        setFormError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to Tavlo"
      subtitle="Return to your personal knowledge workspace."
      footer={
        <>
          <Link
            to="/register"
            className="font-medium text-[#236B67] hover:text-[#174A47] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8533D]"
          >
            Need an account? Get started
          </Link>
          <Link
            to="/"
            className="hover:text-[#1C241E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8533D]"
          >
            Back to home
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {formError ? <Toast variant="error" title={formError} /> : null}

        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          className={
            fieldErrors.email ? 'bg-white focus-visible:outline-[#C8533D]' : authInputClass
          }
          required
        />

        <div className="space-y-1.5">
          <Input
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            className={
              fieldErrors.password ? 'bg-white focus-visible:outline-[#C8533D]' : authInputClass
            }
            required
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="text-xs font-medium text-[#236B67] transition-colors hover:text-[#174A47] focus-visible:outline-2 focus-visible:outline-[#C8533D]"
            >
              {showPassword ? 'Hide password' : 'Show password'}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={authSubmitClass}
          loading={submitting}
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
