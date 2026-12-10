import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, Camera, Lock, Trash2, User } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { PasswordInput } from '../components/common/PasswordInput';
import { UserAvatar } from '../components/common/UserAvatar';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export default function SettingsPage() {
  const { user, workspace, isOwner, setUser, updateWorkspaceNameLocal } = useAuth();

  const [wsName, setWsName] = useState(workspace?.name || '');
  const [savingWs, setSavingWs] = useState(false);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const fileInputRef = useRef(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    setSavingWs(true);
    try {
      const res = await api.patch('/workspaces/current', { name: wsName.trim() });
      updateWorkspaceNameLocal(res.data.data.workspace.name);
      toast.success('Workspace name updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingWs(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileName.trim()) return;
    setSavingProfile(true);
    try {
      const res = await api.patch('/auth/profile', {
        name: profileName.trim(),
        jobTitle: jobTitle.trim(),
      });
      setUser(res.data.data.user);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size === 0) {
      toast.error('Selected image file is empty.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Profile photo must be 5 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);

    setUploadingAvatar(true);
    try {
      const res = await api.post('/auth/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUser(res.data.data.user);
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload profile photo'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setRemovingAvatar(true);
    try {
      const res = await api.delete('/auth/profile/avatar');
      setUser(res.data.data.user);
      toast.success('Profile photo removed');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove profile photo'));
    } finally {
      setRemovingAvatar(false);
    }
  };

  const hasPassword = user?.hasPassword !== false;

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await api.patch('/auth/password', {
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (!hasPassword) {
        setUser((prev) => (prev ? { ...prev, hasPassword: true } : prev));
      }
      toast.success(hasPassword ? 'Password updated successfully' : 'Password set successfully');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update password'));
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* Workspace Settings */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Workspace Settings</h2>
              <p className="text-xs text-slate-500">Manage your current workspace details.</p>
            </div>
          </div>
          <Badge tone={isOwner ? 'emerald' : 'slate'}>{workspace?.role}</Badge>
        </div>

        <form onSubmit={handleSaveWorkspace} className="space-y-4">
          <div>
            <label htmlFor="wsName" className="block text-sm font-medium text-slate-700 mb-1">
              Workspace name
            </label>
            <input
              id="wsName"
              type="text"
              disabled={!isOwner}
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {!isOwner && (
              <p className="mt-1 text-xs text-slate-400">
                Only workspace owners can rename the workspace.
              </p>
            )}
          </div>
          {isOwner && (
            <Button type="submit" loading={savingWs}>
              Save Workspace
            </Button>
          )}
        </form>
      </section>

      {/* Profile Settings */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Profile Settings</h2>
            <p className="text-xs text-slate-500">
              Update your profile photo and personal display information.
            </p>
          </div>
        </div>

        {/* Profile Photo Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
          <UserAvatar src={user?.profileImage} name={user?.name} size="lg" />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelected}
                className="hidden"
                aria-label="Upload profile photo"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploadingAvatar}
                disabled={removingAvatar}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="w-3.5 h-3.5" />
                {user?.profileImage ? 'Change Photo' : 'Upload Photo'}
              </Button>

              {user?.profileImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={removingAvatar}
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-slate-400">JPG, PNG, or WEBP up to 5 MB.</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label htmlFor="profileName" className="block text-sm font-medium text-slate-700 mb-1">
              Full name
            </label>
            <input
              id="profileName"
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label htmlFor="jobTitle" className="block text-sm font-medium text-slate-700 mb-1">
              Role / Job title
            </label>
            <input
              id="jobTitle"
              type="text"
              placeholder="e.g. Product Manager"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-slate-50 text-slate-500"
            />
          </div>
          <Button type="submit" loading={savingProfile}>
            Save Profile
          </Button>
        </form>
      </section>

      {/* Update Password */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {hasPassword ? 'Update Password' : 'Set Password'}
              </h2>
              <p className="text-xs text-slate-500">
                {hasPassword
                  ? 'Change your account password. Use at least 8 characters.'
                  : 'Add an email/password login alongside your Google account.'}
              </p>
            </div>
          </div>
          {user?.googleConnected && <Badge tone="emerald">Google Linked</Badge>}
        </div>

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          {hasPassword && (
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Current password
              </label>
              <PasswordInput
                id="currentPassword"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                New password
              </label>
              <PasswordInput
                id="newPassword"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Confirm new password
              </label>
              <PasswordInput
                id="confirmPassword"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
          </div>

          <Button type="submit" loading={updatingPassword}>
            Update Password
          </Button>
        </form>
      </section>
    </div>
  );
}
