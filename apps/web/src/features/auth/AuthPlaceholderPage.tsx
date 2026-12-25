import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export interface AuthPlaceholderPageProps {
  mode: 'login' | 'register';
}

export function AuthPlaceholderPage({ mode }: AuthPlaceholderPageProps) {
  const isRegister = mode === 'register';

  return (
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-4 py-12 text-ink">
      <div className="mx-auto w-full max-w-md rounded-lg border border-hairline bg-elevated p-6 sm:p-8">
        <div className="border-b border-hairline pb-4">
          <Link to="/" className="font-serif text-lg font-semibold text-ink">
            Tavlo
          </Link>
          <h1 className="mt-3 font-serif text-2xl font-semibold text-ink">
            {isRegister ? 'Create your workspace' : 'Sign in to Tavlo'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Authentication is scheduled for Phase 03. This screen is a Phase 01 layout placeholder.
          </p>
        </div>

        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          {isRegister ? (
            <Input label="Display name" name="displayName" placeholder="Your name" disabled />
          ) : null}
          <Input
            label="Email address"
            name="email"
            type="email"
            placeholder="you@example.com"
            disabled
          />
          <Input
            label="Password"
            name="password"
            type="password"
            placeholder="••••••••••"
            disabled
          />
          <Button type="submit" variant="primary" className="w-full" disabled>
            {isRegister ? 'Create workspace (Phase 03)' : 'Sign in (Phase 03)'}
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4 text-xs text-ink-secondary">
          <Link
            to={isRegister ? '/login' : '/register'}
            className="hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            {isRegister ? 'Already have an account? Sign in' : 'Need an account? Get started'}
          </Link>
          <Link
            to="/app"
            className="font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Preview /app
          </Link>
        </div>
      </div>
    </div>
  );
}
