import { useState, type FormEvent } from 'react';
import { AVATAR_COLORS, type ThemePref } from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { ApiClientError } from '../../lib/api.js';
import { useChangePassword, useMe, useUpdateProfile } from '../auth/queries.js';

export function ProfilePage() {
  const { data: user } = useMe();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? AVATAR_COLORS[0]);
  const [themePref, setThemePref] = useState<ThemePref>(user?.themePref ?? 'system');
  const [skillsText, setSkillsText] = useState((user?.skills ?? []).join(', '));
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  if (!user) return null;

  const onSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    const skills = skillsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 30);

    try {
      await updateProfile.mutateAsync({
        displayName,
        bio,
        timezone,
        avatarColor,
        themePref,
        skills,
      });
      setProfileMsg('Profile saved');
    } catch (err) {
      setProfileErr(err instanceof ApiClientError ? err.message : 'Failed to save profile');
    }
  };

  const onSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated');
    } catch (err) {
      setPwErr(err instanceof ApiClientError ? err.message : 'Failed to update password');
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Profile &amp; Preferences</h1>
        <p className="text-sm text-[var(--text-muted)]">{user.email}</p>
      </div>

      <form
        onSubmit={onSaveProfile}
        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg shrink-0"
            style={{ backgroundColor: avatarColor }}
          >
            {(displayName || user.displayName).slice(0, 2).toUpperCase()}
          </div>
          <div className="flex flex-wrap gap-2">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Select color ${c}`}
                onClick={() => setAvatarColor(c)}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  avatarColor === c ? 'ring-2 ring-offset-2 ring-[var(--accent)] scale-110' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <Input
          label="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />

        <div className="space-y-1.5">
          <label htmlFor="bio" className="block text-xs font-medium text-[var(--text-muted)]">
            Bio
          </label>
          <textarea
            id="bio"
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={300}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            placeholder="What do you build at hackathons?"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Timezone (IANA)"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="Asia/Kolkata"
          />
          <div className="space-y-1.5">
            <label
              htmlFor="theme-pref"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Theme
            </label>
            <select
              id="theme-pref"
              value={themePref}
              onChange={(e) => setThemePref(e.target.value as ThemePref)}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </div>

        <Input
          label="Skills (comma-separated, max 30)"
          value={skillsText}
          onChange={(e) => setSkillsText(e.target.value)}
          placeholder="react, python, figma, ml"
        />

        {profileErr && <p className="text-xs text-[var(--danger)]">{profileErr}</p>}
        {profileMsg && <p className="text-xs text-[var(--success)]">{profileMsg}</p>}

        <Button type="submit" disabled={updateProfile.isPending}>
          {updateProfile.isPending ? 'Saving...' : 'Save profile'}
        </Button>
      </form>

      <form
        onSubmit={onSavePassword}
        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold">Change password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Current password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="New password (min 8 chars)"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        {pwErr && <p className="text-xs text-[var(--danger)]">{pwErr}</p>}
        {pwMsg && <p className="text-xs text-[var(--success)]">{pwMsg}</p>}
        <Button type="submit" variant="secondary" disabled={changePassword.isPending}>
          {changePassword.isPending ? 'Updating...' : 'Update password'}
        </Button>
      </form>
    </div>
  );
}
