import { useEffect, useState } from 'react';
import { KeyRound, Save, ShieldCheck, User } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Navbar from '../components/Navbar.jsx';
import { formatTimestamp } from '../utils/dateUtils.js';

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [profileStatus, setProfileStatus] = useState({ type: '', message: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState({ type: '', message: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setBio(user.bio || '');
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileStatus({ type: '', message: '' });

    if (name.trim().length < 2) {
      setProfileStatus({ type: 'error', message: 'Name must be at least 2 characters.' });
      return;
    }

    setSavingProfile(true);
    try {
      const data = await apiRequest('/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          bio: bio.trim(),
        }),
      });
      setUser(data.user);
      setProfileStatus({ type: 'success', message: data.message || 'Profile updated.' });
    } catch (err) {
      setProfileStatus({ type: 'error', message: err.message || 'Failed to update profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordStatus({ type: '', message: '' });

    if (newPassword.length < 6) {
      setPasswordStatus({
        type: 'error',
        message: 'New password must be at least 6 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      const data = await apiRequest('/profile/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus({
        type: 'success',
        message: data.message || 'Password updated successfully.',
      });
    } catch (err) {
      setPasswordStatus({
        type: 'error',
        message: err.message || 'Failed to change password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1>Account &amp; Profile</h1>
            <p className="page-subtitle">
              View and update your personal details or change your password.
            </p>
          </div>
          <div className="privacy-badge">
            <ShieldCheck size={16} />
            <span>Private Account</span>
          </div>
        </div>

        <div className="profile-grid">
          <section className="card">
            <div className="card-header">
              <User size={18} />
              <h2>Profile Details</h2>
            </div>

            <div className="account-summary">
              <div className="account-avatar-lg">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div>
                <div className="account-name">{user?.name}</div>
                <div className="account-email">{user?.email}</div>
                <div className="account-joined">
                  Member since {formatTimestamp(user?.createdAt)}
                </div>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="stack-form">
              {profileStatus.message && (
                <div className={`alert alert-${profileStatus.type}`}>
                  {profileStatus.message}
                </div>
              )}

              <div className="form-group">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-bio">Bio / Note</label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Optional short note about yourself..."
                  maxLength={300}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <Save size={16} />
                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-header">
              <KeyRound size={18} />
              <h2>Change Password</h2>
            </div>

            <form onSubmit={handlePasswordSubmit} className="stack-form">
              {passwordStatus.message && (
                <div className={`alert alert-${passwordStatus.type}`}>
                  {passwordStatus.message}
                </div>
              )}

              <div className="form-group">
                <label htmlFor="current-password">Current Password</label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-password">New Password</label>
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  required
                  autoComplete="new-password"
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirm-new-password">Confirm New Password</label>
                <input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                  autoComplete="new-password"
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                <KeyRound size={16} />
                <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
