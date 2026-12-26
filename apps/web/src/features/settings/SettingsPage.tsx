import type { AuthUserDto, AuthWorkspaceDto } from '@tavlo/shared';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError, apiRequest } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';

export function SettingsPage() {
  const { user, workspace, setUser, setWorkspace, logout } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);

  const [workspaceName, setWorkspaceName] = useState(workspace?.name ?? 'Personal Workspace');
  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    setProfileMessage(null);
    setProfileSaving(true);
    try {
      const res = await apiRequest<{ user: AuthUserDto }>('/api/v1/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: displayName.trim() }),
      });
      setUser(res.user);
      setDisplayName(res.user.displayName ?? '');
      setProfileMessage({ variant: 'success', text: 'Profile updated.' });
    } catch (error: unknown) {
      setProfileMessage({
        variant: 'error',
        text: error instanceof ApiClientError ? error.message : 'Unable to update profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleWorkspaceSave = async (event: FormEvent) => {
    event.preventDefault();
    setWorkspaceMessage(null);
    const trimmed = workspaceName.trim();
    if (!trimmed) {
      setWorkspaceMessage({ variant: 'error', text: 'Workspace name cannot be empty.' });
      return;
    }

    setWorkspaceSaving(true);
    try {
      const updated = await apiRequest<AuthWorkspaceDto>('/api/v1/workspace', {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed }),
      });
      setWorkspace(updated);
      setWorkspaceName(updated.name);
      setWorkspaceMessage({ variant: 'success', text: 'Workspace name updated.' });
    } catch (error: unknown) {
      setWorkspaceMessage({
        variant: 'error',
        text: error instanceof ApiClientError ? error.message : 'Unable to update workspace name.',
      });
    } finally {
      setWorkspaceSaving(false);
    }
  };

  const handlePasswordSave = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordMessage(null);

    if (!currentPassword) {
      setPasswordMessage({ variant: 'error', text: 'Current password is required.' });
      return;
    }
    if (newPassword.length < 10) {
      setPasswordMessage({
        variant: 'error',
        text: 'New password must be at least 10 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ variant: 'error', text: 'New passwords do not match.' });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await apiRequest<{ user: AuthUserDto }>('/api/v1/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage({
        variant: 'success',
        text: 'Password updated and other sessions revoked.',
      });
    } catch (error: unknown) {
      setPasswordMessage({
        variant: 'error',
        text: error instanceof ApiClientError ? error.message : 'Unable to change password.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/app"
              className="text-sm text-ink-secondary hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
            >
              ← Back to workspace
            </Link>
          </div>
          <span className="text-base font-semibold tracking-tight text-ink">Tavlo Settings</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
        <div className="border-b border-hairline pb-4">
          <h1 className="text-3xl font-bold tracking-tight text-ink">Account & Workspace</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage your personal profile, workspace identity, and password.
          </p>
        </div>

        {/* Profile Section */}
        <section
          aria-labelledby="profile-heading"
          className="rounded-lg border border-hairline bg-elevated p-6"
        >
          <h2 id="profile-heading" className="text-xl font-bold tracking-tight text-ink">
            Profile
          </h2>
          <form className="mt-4 space-y-4" onSubmit={handleProfileSave}>
            {profileMessage ? (
              <Toast variant={profileMessage.variant} title={profileMessage.text} />
            ) : null}
            <Input label="Email address" name="email" value={user?.email ?? ''} disabled />
            <Input
              label="Display name"
              name="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
            <Button type="submit" variant="primary" loading={profileSaving}>
              Save profile
            </Button>
          </form>
        </section>

        {/* Workspace Section */}
        <section
          aria-labelledby="workspace-heading"
          className="rounded-lg border border-hairline bg-elevated p-6"
        >
          <h2 id="workspace-heading" className="text-xl font-bold tracking-tight text-ink">
            Workspace
          </h2>
          <form className="mt-4 space-y-4" onSubmit={handleWorkspaceSave}>
            {workspaceMessage ? (
              <Toast variant={workspaceMessage.variant} title={workspaceMessage.text} />
            ) : null}
            <Input
              label="Workspace name"
              name="workspaceName"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" loading={workspaceSaving}>
              Save workspace name
            </Button>
          </form>
        </section>

        {/* Password Section */}
        <section
          aria-labelledby="password-heading"
          className="rounded-lg border border-hairline bg-elevated p-6"
        >
          <h2 id="password-heading" className="text-xl font-bold tracking-tight text-ink">
            Change Password
          </h2>
          <form className="mt-4 space-y-4" onSubmit={handlePasswordSave} noValidate>
            {passwordMessage ? (
              <Toast variant={passwordMessage.variant} title={passwordMessage.text} />
            ) : null}
            <Input
              label="Current password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              hint="Minimum 10 characters."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm new password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="secondary" loading={passwordSaving}>
              Update password
            </Button>
          </form>
        </section>

        {/* Session / Logout Section */}
        <section
          aria-labelledby="session-heading"
          className="flex flex-col items-start justify-between gap-4 rounded-lg border border-hairline bg-surface p-6 sm:flex-row sm:items-center"
        >
          <div>
            <h2 id="session-heading" className="text-lg font-bold tracking-tight text-ink">
              Session
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Sign out of this device and revoke your active session cookie.
            </p>
          </div>
          <Button variant="danger" onClick={() => void handleLogout()}>
            Sign out
          </Button>
        </section>
      </main>
    </div>
  );
}
