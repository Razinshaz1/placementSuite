import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { usePlacementSuite } from '../store/usePlacementSuite';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0] || 'U';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProfilePage() {
  const { state, user, updateProfile, changePassword } = usePlacementSuite();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(
    state.profile.displayName || user?.displayName || '',
  );
  const [headline, setHeadline] = useState(state.profile.headline || '');
  const [bio, setBio] = useState(state.profile.bio || '');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const initials = getInitials(
    displayName || state.profile.displayName || user?.displayName || '',
    user?.email ?? '',
  );

  const handleAvatarUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.has(file.type)) {
      setAvatarError('Upload a .jpg, .png, or .webp image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image must be 2 MB or smaller.');
      return;
    }

    setAvatarBusy(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      updateProfile({ avatarDataUrl: dataUrl });
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : 'Failed to process image.',
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarError(null);
    updateProfile({ avatarDataUrl: '' });
  };

  const handleSaveDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateProfile({
      displayName: displayName.trim(),
      headline: headline.trim(),
      bio: bio.trim(),
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2600);
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwBusy(true);
    const result = await changePassword(currentPassword, newPassword);
    setPwBusy(false);

    if (!result.ok) {
      setPwError(result.error ?? 'Could not update password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPwSuccess('Password updated successfully.');
  };

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__copy">
          <h1 className="page-title">Profile</h1>
          <p className="page-sub">
            Manage your avatar, account details, and workspace password.
          </p>
        </div>
      </header>

      {/* Profile Photo */}
      <section className="section" aria-labelledby="profile-photo-heading">
        <h2 id="profile-photo-heading" className="section-title">
          Profile photo
        </h2>
        <div className="settings-list">
          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Avatar</span>
              <span className="settings-row__desc">
                Shown in the sidebar account area. JPG, PNG, or WebP up to 2 MB.
              </span>
            </div>
            <div className="settings-row__control">
              <div className="profile-upload-row">
                <div className="profile-avatar-lg">
                  {state.profile.avatarDataUrl ? (
                    <img
                      src={state.profile.avatarDataUrl}
                      alt={displayName || user?.email || 'Profile avatar'}
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <div className="profile-upload-actions">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleAvatarUpload(e)}
                  />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={avatarBusy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={14} strokeWidth={1.75} aria-hidden="true" />
                    {avatarBusy ? 'Processing…' : 'Upload photo'}
                  </button>
                  {state.profile.avatarDataUrl ? (
                    <button
                      type="button"
                      className="btn-danger-ghost"
                      onClick={handleRemoveAvatar}
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
              {avatarError ? (
                <span className="field-error" role="alert">
                  {avatarError}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Account Details */}
      <section className="section" aria-labelledby="profile-details-heading">
        <h2 id="profile-details-heading" className="section-title">
          Account details
        </h2>
        <form className="settings-list" onSubmit={handleSaveDetails}>
          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Display Name / Username</span>
              <span className="settings-row__desc">
                Used across your sidebar account menu and workspace.
              </span>
            </div>
            <div className="settings-row__control">
              <input
                type="text"
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Target Role / Headline</span>
              <span className="settings-row__desc">
                Optional role focus shown under your profile summary.
              </span>
            </div>
            <div className="settings-row__control">
              <input
                type="text"
                className="input"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g., Full Stack Developer · React & Node.js"
              />
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Short Bio</span>
              <span className="settings-row__desc">
                Brief note about your background or placement goals.
              </span>
            </div>
            <div className="settings-row__control">
              <textarea
                className="textarea"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Final-year CS student focused on frontend and product engineering roles…"
              />
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Email</span>
              <span className="settings-row__desc">
                Read-only login identifier for your account.
              </span>
            </div>
            <div className="settings-row__control">
              <input
                type="email"
                className="input input--readonly"
                value={user?.email ?? ''}
                readOnly
              />
              <div className="settings-inline-actions" style={{ marginTop: 6 }}>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
                {profileSaved ? (
                  <span className="mint-chip" role="status">
                    <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                    Changes saved
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="section" aria-labelledby="profile-password-heading">
        <h2 id="profile-password-heading" className="section-title">
          Change password
        </h2>
        <form
          className="settings-list"
          onSubmit={(e) => void handleChangePassword(e)}
          noValidate
        >
          <div className="settings-row">
            <div className="settings-row__label">
              <span className="settings-row__title">Password</span>
              <span className="settings-row__desc">
                Confirm your current password and pick a new one with at least 8
                characters.
              </span>
            </div>
            <div className="settings-row__control">
              {pwError ? (
                <div className="notice notice--err auth-notice" role="alert">
                  <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{pwError}</span>
                </div>
              ) : null}
              {pwSuccess ? (
                <div className="auth-success" role="status">
                  <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{pwSuccess}</span>
                </div>
              ) : null}

              <label className="field">
                <span className="field__label">Current Password</span>
                <div className="password-wrap">
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    className="input password-input"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="field">
                <span className="field__label">New Password</span>
                <div className="password-wrap">
                  <input
                    type={showNew ? 'text' : 'password'}
                    className="input password-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  >
                    {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="field">
                <span className="field__label">Confirm New Password</span>
                <div className="password-wrap">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    className="input password-input"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm
                        ? 'Hide confirm new password'
                        : 'Show confirm new password'
                    }
                  >
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <div className="settings-inline-actions" style={{ marginTop: 4 }}>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={pwBusy}
                >
                  {pwBusy ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
