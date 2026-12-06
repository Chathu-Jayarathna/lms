import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import {
  User as UserIcon,
  Lock,
  ShieldCheck,
  Mail,
  CheckCircle2,
  Upload,
  Trash2,
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  // Profile Edit & Personal Learning Settings State
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(String(user?.dailyGoalMinutes ?? 30));
  const [emailNotifications, setEmailNotifications] = useState(user?.emailNotifications ?? true);
  const [studyReminders, setStudyReminders] = useState(user?.studyReminders ?? true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setTimezone(user.timezone || 'UTC');
      setDailyGoalMinutes(String(user.dailyGoalMinutes ?? 30));
      setEmailNotifications(user.emailNotifications ?? true);
      setStudyReminders(user.studyReminders ?? true);
    }
  }, [user]);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileError(null);
    setProfileSuccess(null);
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await api.postFormData('/api/v1/uploads/profile-image', formData);
      setProfileSuccess('Profile image updated securely.');
      await refreshUser();
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to upload profile image (PNG/JPEG/WEBP/GIF, max 5 MB).');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.avatarFileId) return;
    setUploadingAvatar(true);
    setProfileError(null);
    try {
      await api.delete(`/api/v1/uploads/files/${user.avatarFileId}`);
      setProfileSuccess('Profile image removed.');
      await refreshUser();
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to remove profile image.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!name.trim()) {
      setProfileError('Name cannot be empty.');
      return;
    }

    setProfileSaving(true);
    try {
      const parsedGoal = Math.min(480, Math.max(5, parseInt(dailyGoalMinutes, 10) || 30));
      await api.patch('/api/v1/auth/profile', {
        name: name.trim(),
        bio: bio.trim() || null,
        timezone: timezone.trim() || 'UTC',
        dailyGoalMinutes: parsedGoal,
        emailNotifications,
        studyReminders,
      });
      setProfileSuccess('Profile and personal learning settings saved.');
      await refreshUser();
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile settings.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation password do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await api.put('/api/v1/auth/password', {
        currentPassword,
        newPassword,
      });

      setPasswordSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || 'Profile avatar'}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shadow-sm shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-sky-600 text-white flex items-center justify-center font-extrabold text-2xl shadow-sm shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
            )}

            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {user?.name}
                </h1>
                <Badge variant="info" size="sm">
                  {user?.role}
                </Badge>
                <Badge variant="success" size="sm">
                  {user?.accountStatus || 'ACTIVE'}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
                <Mail className="w-3.5 h-3.5" />
                {user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => void handleAvatarUpload(e)}
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              icon={<Upload className="w-3.5 h-3.5" />}
              isLoading={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
            >
              {user?.avatarUrl ? 'Change Photo' : 'Upload Photo'}
            </Button>
            {user?.avatarFileId && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                icon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                onClick={() => void handleRemoveAvatar()}
                disabled={uploadingAvatar}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Account Information & Profile Edit */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-sky-600" />
              Personal Profile
            </CardTitle>
            <CardDescription>
              Manage your personal identification details in the learning management system.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {profileSuccess && (
              <Alert variant="success" className="mb-4" onClose={() => setProfileSuccess(null)}>
                {profileSuccess}
              </Alert>
            )}

            {profileError && (
              <Alert variant="danger" className="mb-4" onClose={() => setProfileError(null)}>
                {profileError}
              </Alert>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
                disabled={profileSaving}
              />

              <Input
                label="Email Address"
                value={user?.email || ''}
                disabled
                helperText={
                  user?.role === 'INSTRUCTOR'
                    ? 'Email address is permanently linked to your trainer credentials.'
                    : 'Email address is permanently linked to your student credentials.'
                }
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {user?.role === 'INSTRUCTOR' ? 'Trainer Bio & Teaching Focus' : 'Learning Bio & Goals'}
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={2}
                  maxLength={500}
                  disabled={profileSaving}
                  placeholder={
                    user?.role === 'INSTRUCTOR'
                      ? 'Share your facilitation expertise, industry background, or office hours...'
                      : 'Share your employability goals or focus track...'
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="e.g. Asia/Kolkata or UTC"
                  disabled={profileSaving}
                />

                <Input
                  label="Daily Study Goal (Minutes)"
                  type="number"
                  min={5}
                  max={480}
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(e.target.value)}
                  disabled={profileSaving}
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                    disabled={profileSaving}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  Receive course announcements & assessment email notifications
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studyReminders}
                    onChange={(e) => setStudyReminders(e.target.checked)}
                    disabled={profileSaving}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  Enable daily study goal reminders
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={profileSaving}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Card 2: Security & Password Update */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-600" />
              Security & Credentials
            </CardTitle>
            <CardDescription>
              Update your password to keep your student account protected.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {passwordSuccess && (
              <Alert variant="success" className="mb-4" onClose={() => setPasswordSuccess(null)}>
                {passwordSuccess}
              </Alert>
            )}

            {passwordError && (
              <Alert variant="danger" className="mb-4" onClose={() => setPasswordError(null)}>
                {passwordError}
              </Alert>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input
                label="Current Password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                disabled={passwordSaving}
              />

              <Input
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                disabled={passwordSaving}
                helperText="Must be at least 8 characters with upper, lower, and numbers."
              />

              <Input
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                disabled={passwordSaving}
              />

              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={passwordSaving}
                icon={<Lock className="w-4 h-4" />}
              >
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Security Architecture Details Card */}
      <Card className="border-slate-200 bg-slate-50/50">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-bold text-slate-900">
                Enterprise Session & Access Security
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your learning profile is safeguarded with encrypted credentials, cryptographically signed JSON Web Tokens (JWT), and SameSite HttpOnly cookie mechanisms. Role-based boundaries ensure private access to assessments and personal learning logs.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
