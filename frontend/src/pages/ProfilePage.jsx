import { useState } from 'react';
import { Save, KeyRound, LogOut, Zap } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    familyMemberCount: user?.familyMemberCount || 1,
    profileImage: user?.profileImage || '',
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [utility, setUtility] = useState({
    utilityProvider: user?.flat?.utilityProvider || 'Torrent Power',
    electricityConsumerNumber: user?.flat?.electricityConsumerNumber || '',
  });

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/auth/profile', profile);
      if (res.success) {
        showToast('Profile updated successfully!', 'success');
        await refreshUser();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/auth/change-password', passwords);
      if (res.success) {
        showToast('Password updated successfully!', 'success');
        setPasswords({ currentPassword: '', newPassword: '' });
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleVacateFlat = async () => {
    if (!window.confirm('Vacate/sell your flat? This releases the flat for a new resident.')) return;
    try {
      const res = await api.post('/flats/vacate');
      if (res.success) {
        showToast(res.message, 'success');
        await refreshUser();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUtilitySave = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/flats/my-utility', utility);
      if (res.success) {
        showToast(res.message, 'success');
        await refreshUser();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Profile &amp; Security</h1>
        <p className="text-sm text-slate-500">Update personal information, password, or flat ownership</p>
      </div>

      <div className="card-surface p-6 flex items-center gap-4">
        <img
          src={
            user?.profileImage ||
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
          }
          alt={user?.fullName}
          className="w-16 h-16 rounded-2xl object-cover border-2 border-cyan-200"
        />
        <div>
          <h3 className="font-extrabold text-lg text-slate-900">{user?.fullName}</h3>
          <p className="text-xs text-slate-500">{user?.email}</p>
          <p className="text-xs font-bold text-[#0096c7] mt-1 uppercase">
            {user?.role} {user?.blockName || user?.block?.name ? `• ${user?.blockName || user?.block?.name}` : ''}
            {user?.flatNumber ? ` • Flat ${user.flatNumber}` : ''}
          </p>
        </div>
      </div>

      <form onSubmit={handleProfileSave} className="card-surface p-6 space-y-4">
        <h3 className="font-extrabold text-slate-900">Account Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Family Members</label>
            <input
              type="number"
              min="1"
              value={profile.familyMemberCount}
              onChange={(e) => setProfile({ ...profile, familyMemberCount: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Avatar URL</label>
            <input
              type="text"
              value={profile.profileImage}
              onChange={(e) => setProfile({ ...profile, profileImage: e.target.value })}
              className="input-field"
            />
          </div>
        </div>
        <button type="submit" className="btn-aqua">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>

      <form onSubmit={handlePasswordChange} className="card-surface p-6 space-y-4">
        <h3 className="font-extrabold text-slate-900">Change Password</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="input-field"
            />
          </div>
        </div>
        <button type="submit" className="btn-aqua-outline">
          <KeyRound className="w-4 h-4" /> Update Password
        </button>
      </form>

      {user?.flatNumber && (
        <form onSubmit={handleUtilitySave} className="card-surface p-6 space-y-4">
          <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" /> My Electricity Utility Settings (Flat {user.flatNumber})
          </h3>
          <p className="text-xs text-slate-500">
            Link your Torrent Power or GEB Consumer/Service Number so monthly electricity bills can be synced directly to your flat.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Utility Provider</label>
              <select
                value={utility.utilityProvider}
                onChange={(e) => setUtility({ ...utility, utilityProvider: e.target.value })}
                className="input-field"
              >
                <option value="Torrent Power">Torrent Power</option>
                <option value="DGVCL">DGVCL</option>
                <option value="UGVCL">UGVCL</option>
                <option value="MGVCL">MGVCL</option>
                <option value="PGVCL">PGVCL</option>
                <option value="Society Sub-Meter">Society Sub-Meter</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Consumer / Service Number</label>
              <input
                type="text"
                value={utility.electricityConsumerNumber}
                onChange={(e) => setUtility({ ...utility, electricityConsumerNumber: e.target.value })}
                placeholder="e.g. TP-A101-1042"
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-aqua-outline">
            <Save className="w-4 h-4" /> Save Utility Details
          </button>
        </form>
      )}

      {user?.role === 'resident' && user?.flatNumber && (
        <div className="card-surface p-6 border-rose-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-rose-700">Vacate / Sell Flat ({user.flatNumber})</h3>
            <p className="text-xs text-slate-500">Release this flat so a new buyer/tenant can register with it.</p>
          </div>
          <button onClick={handleVacateFlat} className="btn-aqua-outline text-rose-600 border-rose-300 hover:bg-rose-50 shrink-0">
            <LogOut className="w-4 h-4" /> Vacate Flat
          </button>
        </div>
      )}
    </div>
  );
}
