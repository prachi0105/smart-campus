import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import studentService from '../../services/studentService';
import UserAvatar from '../../components/common/UserAvatar';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';

const SETTINGS_TABS = [
  { key: 'general', label: 'General Settings', icon: 'tune' },
  { key: 'profile', label: 'Profile Settings', icon: 'person' },
  { key: 'roles', label: 'User & Role Settings', icon: 'admin_panel_settings' },
  { key: 'notifications', label: 'Notification Settings', icon: 'notifications' },
  { key: 'assets', label: 'Asset Configuration', icon: 'inventory_2' },
  { key: 'security', label: 'Security Settings', icon: 'security' },
  { key: 'appearance', label: 'Appearance', icon: 'palette' },
];

/**
 * System Settings page recreated from system_settings.html with persistent
 * AppContext settings synchronization.
 */
export default function SystemSettings() {
  const {
    currentUser,
    systemSettings,
    setSystemSettings,
    updateSystemSettings,
    updateProfile,
    uploadAvatar,
    changePassword,
    notificationPreferences,
    setNotificationPreferences,
    myStudentProfile,
    setMyStudentProfile,
  } = useAppState();
  const toast = useToast();

  const isSuperAdmin = currentUser?.role === 'Super Admin';
  const isStudent = currentUser?.role === 'Student';
  const visibleTabs = SETTINGS_TABS.filter((tab) => {
    if (['general', 'roles', 'assets', 'security'].includes(tab.key)) {
      return isSuperAdmin;
    }
    return true;
  });

  const [activeTab, setActiveTab] = useState(isSuperAdmin ? 'general' : 'profile');
  const [logoName, setLogoName] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const nameInputRef = useRef(null);

  const [generalForm, setGeneralForm] = useState({
    institutionName: systemSettings.institutionName,
    timezone: systemSettings.timezone,
    address: systemSettings.address,
    contactEmail: systemSettings.contactEmail,
    contactPhone: systemSettings.contactPhone,
  });
  const [generalErrors, setGeneralErrors] = useState({});

  const [profileForm, setProfileForm] = useState({
    name: currentUser.name,
    email: currentUser.email,
    phone: currentUser.phone || '+91 98450 11223',
  });

  const [assetConfigForm, setAssetConfigForm] = useState({
    assetPrefix: systemSettings.assetPrefix,
    assetStatuses: systemSettings.assetStatuses,
    assetCategories: systemSettings.assetCategories,
    maintCategories: systemSettings.maintCategories,
  });

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');

  const [twoFaConfirmOpen, setTwoFaConfirmOpen] = useState(false);

  const [studentNotifPrefs, setStudentNotifPrefs] = useState({
    academicAnnouncements: true,
    hodAnnouncements: true,
    facultyNotifications: true,
    placementAnnouncements: true,
    examinationReminders: true,
    attendanceNotifications: true,
    eventNotifications: true,
    urgentAlerts: true,
  });

  const [studentAppearance, setStudentAppearance] = useState({
    theme: localStorage.getItem('scams_theme') || 'light',
    density: localStorage.getItem('scams_density') || 'comfortable',
  });

  useEffect(() => {
    if (myStudentProfile?.preferences?.notifications) {
      setStudentNotifPrefs((prev) => ({
        ...prev,
        ...myStudentProfile.preferences.notifications,
        urgentAlerts: true,
      }));
    }
    if (myStudentProfile?.preferences?.appearance) {
      setStudentAppearance((prev) => ({
        ...prev,
        ...myStudentProfile.preferences.appearance,
      }));
    }
  }, [myStudentProfile]);

  const applyAppearanceToDocument = (theme, density) => {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const effectiveDark = theme === 'dark' || (theme === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', effectiveDark);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
    localStorage.setItem('scams_theme', theme);
    localStorage.setItem('scams_density', density);
  };

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!generalForm.institutionName.trim()) {
      errs.institutionName = 'Institution name is required.';
    }
    if (!generalForm.contactEmail.trim() || !generalForm.contactEmail.includes('@')) {
      errs.contactEmail = 'Enter a valid contact email.';
    }
    setGeneralErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    try {
      if (updateSystemSettings) {
        await updateSystemSettings(generalForm);
      } else {
        setSystemSettings((prev) => ({ ...prev, ...generalForm }));
      }
      toast.success('General settings saved successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to save settings');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      toast.error('Name is required.');
      return;
    }
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
      });
      toast.success('Profile settings saved to your account.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to save profile');
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pwForm.current) {
      setPwError('Current password is required.');
      return;
    }
    if (pwForm.next.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (pwForm.next !== pwForm.confirm) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwError('');
    try {
      await changePassword({
        currentPassword: pwForm.current,
        newPassword: pwForm.next,
      });
      setPasswordModalOpen(false);
      setPwForm({ current: '', next: '', confirm: '' });
      toast.success('Password updated securely.');
    } catch (err) {
      setPwError(err.response?.data?.message || err.message || 'Failed to change password');
    }
  };

  const handleConfirmTwoFa = async () => {
    const nextVal = !Boolean(systemSettings?.security?.twoFactorEnabled ?? systemSettings.twoFactorEnabled);
    try {
      if (isSuperAdmin && updateSystemSettings) {
        await updateSystemSettings({ security: { twoFactorEnabled: nextVal } });
      }
      setSystemSettings((prev) => ({
        ...prev,
        twoFactorEnabled: nextVal,
        security: { ...(prev.security || {}), twoFactorEnabled: nextVal },
      }));
      setTwoFaConfirmOpen(false);
      toast.success(`2FA policy flag ${nextVal ? 'enabled' : 'disabled'} in system settings.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update 2FA policy');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1"
        >
          <Link to="/" className="hover:text-light-primary transition-colors">
            Dashboard
          </Link>
          <span>/</span>
          <span className="text-light-on-surface font-medium">Settings</span>
        </nav>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          System Settings
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
          Manage system configuration, preferences, and administrative controls.
        </p>
      </div>

      {/* Left Navigation + Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 items-start">
        <aside className="xl:col-span-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-3 shadow-xs">
          <nav aria-label="Settings Categories" className="flex flex-col gap-1">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-left transition-colors font-label text-label-lg ${
                    isActive
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 shadow-xs">
          {/* 1. General Settings */}
          {activeTab === 'general' && (
            <form onSubmit={handleSaveGeneral} className="space-y-5" noValidate>
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  General Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Institution identity, campus contact details, and regional time zone.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="w-16 h-16 rounded-md bg-sidebar text-on-sidebar flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                    school
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="font-title text-title-sm text-light-on-surface">
                    Institution Logo
                  </p>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low font-body text-body-sm text-light-on-surface-variant cursor-pointer">
                    <span>{logoName || 'Upload institution logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => setLogoName(e.target.files?.[0]?.name || '')}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Institution Name <span className="text-light-error">*</span>
                  </label>
                  <input
                    type="text"
                    value={generalForm.institutionName}
                    onChange={(e) =>
                      setGeneralForm((p) => ({ ...p, institutionName: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                  {generalErrors.institutionName && (
                    <p className="mt-1 font-body text-body-sm text-light-error">
                      {generalErrors.institutionName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Time Zone
                  </label>
                  <select
                    value={generalForm.timezone}
                    onChange={(e) =>
                      setGeneralForm((p) => ({ ...p, timezone: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  >
                    <option value="IST">Asia/Kolkata (IST UTC+05:30)</option>
                    <option value="UTC">UTC (Coordinated Universal Time)</option>
                    <option value="EST">America/New_York (EST UTC-05:00)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-label text-label-md text-light-on-surface mb-1">
                  Campus Address
                </label>
                <input
                  type="text"
                  value={generalForm.address}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, address: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Contact Email <span className="text-light-error">*</span>
                  </label>
                  <input
                    type="email"
                    value={generalForm.contactEmail}
                    onChange={(e) =>
                      setGeneralForm((p) => ({ ...p, contactEmail: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                  {generalErrors.contactEmail && (
                    <p className="mt-1 font-body text-body-sm text-light-error">
                      {generalErrors.contactEmail}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={generalForm.contactPhone}
                    onChange={(e) =>
                      setGeneralForm((p) => ({ ...p, contactPhone: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() =>
                    setGeneralForm({
                      institutionName: systemSettings.institutionName,
                      timezone: systemSettings.timezone,
                      address: systemSettings.address,
                      contactEmail: systemSettings.contactEmail,
                      contactPhone: systemSettings.contactPhone,
                    })
                  }
                  className="h-9 px-4 rounded-md border border-light-outline-variant font-label text-label-md text-light-on-surface"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}

          {/* 2. Profile Settings */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5" noValidate>
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Profile Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Update your profile details, profile picture, and account credentials.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center gap-3.5">
                  <UserAvatar
                    name={currentUser.name}
                    avatarUrl={currentUser.avatarUrl}
                    sizeClass="w-14 h-14"
                    textClass="text-title-lg"
                  />
                  <div>
                    <p className="font-title text-title-sm text-light-on-surface">
                      {currentUser.name}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {currentUser.role} · ID: {currentUser.userCode || 'USR'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => nameInputRef.current?.focus()}
                    className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      edit
                    </span>
                    <span>Edit Profile</span>
                  </button>
                  <label className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1.5 cursor-pointer">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      photo_camera
                    </span>
                    <span>{avatarUploading ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={avatarUploading}
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setAvatarUploading(true);
                        try {
                          await uploadAvatar(file);
                          toast.success('Profile picture updated.');
                        } catch (err) {
                          toast.error(
                            err.response?.data?.message || err.message || 'Failed to upload photo'
                          );
                        } finally {
                          setAvatarUploading(false);
                        }
                      }}
                    />
                  </label>
                  {currentUser.avatarUrl && (
                    <button
                      type="button"
                      disabled={avatarUploading}
                      onClick={async () => {
                        setAvatarUploading(true);
                        try {
                          await updateProfile({ avatarUrl: '' });
                          toast.success('Reverted to default initial avatar.');
                        } catch (err) {
                          toast.error(
                            err.response?.data?.message || err.message || 'Failed to remove photo'
                          );
                        } finally {
                          setAvatarUploading(false);
                        }
                      }}
                      className="h-9 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-error hover:bg-light-error-container/20"
                    >
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(true)}
                    className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container"
                  >
                    Change Password
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Full Name <span className="text-light-error">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Email <span className="text-light-error">*</span>
                  </label>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
              </div>

              <div>
                <label className="block font-label text-label-md text-light-on-surface mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-light-outline-variant">
                <button
                  type="submit"
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}

          {/* 3. User & Role Settings */}
          {activeTab === 'roles' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  User &amp; Role Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Available campus roles, permission scopes, and access configuration.
                </p>
              </div>

              <div className="rounded-md border border-light-outline-variant overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">
                        Role
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">
                        Permissions Overview
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                    {[
                      ['Super Admin', 'Full system, asset, notice & security access'],
                      ['Department Admin', 'Manage department assets, faculty & notices'],
                      ['Maintenance Technician', 'Update repair tickets, costs & completion logs'],
                      ['Faculty / Student', 'View assigned assets, submit maintenance requests'],
                    ].map(([role, scope]) => (
                      <tr key={role}>
                        <td className="px-3 py-2.5 font-title text-title-sm">{role}</td>
                        <td className="px-3 py-2.5 text-light-on-surface-variant">{scope}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge label="Active" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                <div>
                  <p className="font-title text-title-sm text-light-on-surface">
                    Require Super Admin Approval for New Coordinators
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Hold elevated role grants until manually verified
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={systemSettings.requireCoordinatorApproval}
                  onChange={(e) =>
                    setSystemSettings((p) => ({
                      ...p,
                      requireCoordinatorApproval: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded border-light-outline text-light-primary"
                />
              </label>

              <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => toast.success('User & Role settings saved.')}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {/* 4. Notification Settings (synced with AppContext notificationPreferences) */}
          {activeTab === 'notifications' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Notification Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {isStudent
                    ? 'Choose which campus, department, faculty, and placement alerts you receive.'
                    : 'Control global email, in-app, asset, maintenance, and notice alert channels.'}
                </p>
              </div>

              {isStudent ? (
                <>
                  <div className="space-y-3">
                    {[
                      ['academicAnnouncements', 'Academic Announcements', 'Curriculum updates, syllabus, and academic circulars', false],
                      ['hodAnnouncements', 'HOD Announcements', 'Departmental notices from your Head of Department', false],
                      ['facultyNotifications', 'Faculty Notifications', 'Class updates and subject announcements from faculty', false],
                      ['placementAnnouncements', 'Placement & Internship Announcements', 'Drives, internship openings, and TPO notices', false],
                      ['examinationReminders', 'Examination Reminders', 'Timetables, hall tickets, and exam deadlines', false],
                      ['attendanceNotifications', 'Attendance Notifications', 'Attendance alerts and shortage warnings', false],
                      ['eventNotifications', 'Event & Workshop Notifications', 'TechFests, seminars, and campus workshops', false],
                      ['urgentAlerts', 'Urgent Campus Alerts', 'Mandatory emergency and safety announcements', true],
                    ].map(([key, title, desc, mandatory]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-title text-title-sm text-light-on-surface">{title}</p>
                            {mandatory && (
                              <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-label text-[10px]">
                                Mandatory
                              </span>
                            )}
                          </div>
                          <p className="font-body text-body-sm text-light-on-surface-variant">{desc}</p>
                        </div>
                        <input
                          type="checkbox"
                          disabled={mandatory}
                          checked={mandatory ? true : Boolean(studentNotifPrefs[key])}
                          onChange={(e) =>
                            setStudentNotifPrefs((p) => ({ ...p, [key]: e.target.checked }))
                          }
                          className="w-4 h-4 rounded border-light-outline text-light-primary disabled:opacity-60"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await studentService.updatePreferences({
                            notifications: studentNotifPrefs,
                          });
                          if (res?.data) setMyStudentProfile(res.data);
                          toast.success('Notification preferences saved.');
                        } catch (err) {
                          toast.error(err.response?.data?.message || 'Failed to save preferences');
                        }
                      }}
                      className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                    >
                      Save Preferences
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-3">
                    {[
                      ['email', 'Email Notifications', 'Send critical alerts to administrator email'],
                      ['inApp', 'In-App Notifications', 'Show live badge counters in top navbar'],
                      ['overdueAssignments', 'Overdue Asset Alerts', 'Notify on overdue returns and custody alerts'],
                      ['criticalMaintenance', 'Maintenance Alerts', 'Notify on high-priority repair requests and SLA breaches'],
                      ['screenOffline', 'Notice & Screen Alerts', 'Notify when digital notices publish or screens go offline'],
                    ].map(([key, title, desc]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant cursor-pointer"
                      >
                        <div>
                          <p className="font-title text-title-sm text-light-on-surface">{title}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">{desc}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(notificationPreferences[key])}
                          onChange={(e) =>
                            setNotificationPreferences((p) => ({ ...p, [key]: e.target.checked }))
                          }
                          className="w-4 h-4 rounded border-light-outline text-light-primary"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isSuperAdmin && updateSystemSettings) {
                            await updateSystemSettings({ notificationPreferences });
                            toast.success('Notification settings saved to MongoDB.');
                          } else {
                            toast.success('Notification preferences updated for session.');
                          }
                        } catch (err) {
                          toast.error(err.response?.data?.message || err.message || 'Failed to save preferences');
                        }
                      }}
                      className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                    >
                      Save Changes
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 5. Asset Configuration */}
          {activeTab === 'assets' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Asset Configuration
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Standardize asset ID prefixes, categories, statuses, and maintenance types.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Asset ID Prefix
                  </label>
                  <input
                    type="text"
                    value={assetConfigForm.assetPrefix}
                    onChange={(e) =>
                      setAssetConfigForm((p) => ({ ...p, assetPrefix: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm text-light-on-surface"
                  />
                </div>
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Asset Status Options
                  </label>
                  <input
                    type="text"
                    value={assetConfigForm.assetStatuses}
                    onChange={(e) =>
                      setAssetConfigForm((p) => ({ ...p, assetStatuses: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
              </div>

              <div>
                <label className="block font-label text-label-md text-light-on-surface mb-1">
                  Asset Categories
                </label>
                <input
                  type="text"
                  value={assetConfigForm.assetCategories}
                  onChange={(e) =>
                    setAssetConfigForm((p) => ({ ...p, assetCategories: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                />
              </div>

              <div>
                <label className="block font-label text-label-md text-light-on-surface mb-1">
                  Maintenance Types
                </label>
                <input
                  type="text"
                  value={assetConfigForm.maintCategories}
                  onChange={(e) =>
                    setAssetConfigForm((p) => ({ ...p, maintCategories: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (updateSystemSettings) {
                        await updateSystemSettings(assetConfigForm);
                      } else {
                        setSystemSettings((p) => ({ ...p, ...assetConfigForm }));
                      }
                      toast.success('Asset configuration saved.');
                    } catch (err) {
                      toast.error(err.response?.data?.message || err.message || 'Failed to save configuration');
                    }
                  }}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {/* 6. Security Settings */}
          {activeTab === 'security' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Security Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Security policies, session timeout, 2FA toggle, and recent login activity.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Password Policy
                  </label>
                  <select
                    value={systemSettings.passwordPolicy}
                    onChange={(e) =>
                      setSystemSettings((p) => ({ ...p, passwordPolicy: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  >
                    <option value="strong">Strong (10+ chars, uppercase, number, symbol)</option>
                    <option value="standard">Standard (8+ chars, alphanumeric)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Session Timeout
                  </label>
                  <select
                    value={systemSettings.sessionTimeout}
                    onChange={(e) =>
                      setSystemSettings((p) => ({ ...p, sessionTimeout: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  >
                    <option value="30">30 Minutes</option>
                    <option value="60">60 Minutes</option>
                    <option value="120">2 Hours</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
                <div>
                  <p className="font-title text-title-sm text-light-on-surface">
                    Two-Factor Authentication Policy Flag
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Persist organization-wide 2FA policy preference (TOTP challenge not yet enforced on sign-in)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(systemSettings.security?.twoFactorEnabled ?? systemSettings.twoFactorEnabled)}
                  onChange={() => setTwoFaConfirmOpen(true)}
                  className="w-4 h-4 rounded border-light-outline text-light-primary cursor-pointer"
                />
              </div>

              <div>
                <p className="font-title text-title-sm text-light-on-surface mb-2">
                  Current Authenticated Session
                </p>
                <div className="rounded-md border border-light-outline-variant overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                          Account
                        </th>
                        <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                          Role
                        </th>
                        <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                          Last Sign-In
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                      <tr>
                        <td className="px-3 py-2">{currentUser?.email || 'Authenticated User'}</td>
                        <td className="px-3 py-2 font-mono">{currentUser?.role || '—'}</td>
                        <td className="px-3 py-2 tabular-nums">
                          {currentUser?.lastLoginAt
                            ? new Date(currentUser.lastLoginAt).toLocaleString()
                            : 'Active Session'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (isSuperAdmin && updateSystemSettings) {
                        await updateSystemSettings({
                          security: {
                            passwordPolicy: systemSettings.security?.passwordPolicy || systemSettings.passwordPolicy || 'strong',
                            sessionTimeoutMinutes: Number(systemSettings.security?.sessionTimeoutMinutes || systemSettings.sessionTimeout || 60),
                            twoFactorEnabled: Boolean(systemSettings.security?.twoFactorEnabled ?? systemSettings.twoFactorEnabled),
                          },
                        });
                        toast.success('Security policies saved to MongoDB.');
                      }
                    } catch (err) {
                      toast.error(err.response?.data?.message || err.message || 'Failed to save security policies');
                    }
                  }}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {/* 7. Appearance */}
          {activeTab === 'appearance' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-light-outline-variant">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Appearance
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Customize theme mode, sidebar behavior, and interface density.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Theme Mode
                  </label>
                  <select
                    value={isStudent ? studentAppearance.theme : systemSettings.theme}
                    onChange={(e) =>
                      isStudent
                        ? setStudentAppearance((p) => ({ ...p, theme: e.target.value }))
                        : setSystemSettings((p) => ({ ...p, theme: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  >
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                    <option value="system">System Default</option>
                  </select>
                </div>
                {!isStudent && (
                  <div>
                    <label className="block font-label text-label-md text-light-on-surface mb-1">
                      Sidebar Preference
                    </label>
                    <select
                      value={systemSettings.sidebarPref}
                      onChange={(e) =>
                        setSystemSettings((p) => ({ ...p, sidebarPref: e.target.value }))
                      }
                      className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                    >
                      <option value="expanded">Expanded (256px)</option>
                      <option value="compact">Compact Icons</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="block font-label text-label-md text-light-on-surface mb-1">
                    Layout Density
                  </label>
                  <select
                    value={isStudent ? studentAppearance.density : systemSettings.density}
                    onChange={(e) =>
                      isStudent
                        ? setStudentAppearance((p) => ({ ...p, density: e.target.value }))
                        : setSystemSettings((p) => ({ ...p, density: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  >
                    <option value="comfortable">Comfortable</option>
                    <option value="compact">Compact</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (isStudent) {
                        applyAppearanceToDocument(studentAppearance.theme, studentAppearance.density);
                        const res = await studentService.updatePreferences({
                          appearance: studentAppearance,
                        });
                        if (res?.data) setMyStudentProfile(res.data);
                        toast.success('Appearance preferences saved.');
                      } else if (isSuperAdmin && updateSystemSettings) {
                        applyAppearanceToDocument(systemSettings.theme || 'light', systemSettings.density || 'comfortable');
                        await updateSystemSettings({
                          appearance: {
                            theme: systemSettings.theme || 'light',
                            sidebarPref: systemSettings.sidebarPref || 'expanded',
                            density: systemSettings.density || 'comfortable',
                          },
                        });
                        toast.success('Appearance preferences saved to MongoDB.');
                      } else {
                        applyAppearanceToDocument(systemSettings.theme || 'light', systemSettings.density || 'comfortable');
                        toast.success('Appearance preferences updated for session.');
                      }
                    } catch (err) {
                      toast.error(err.response?.data?.message || err.message || 'Failed to save appearance');
                    }
                  }}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Change Password"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="h-9 px-4 rounded-md border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="pw-change-form"
              className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Update Password
            </button>
          </>
        }
      >
        <form id="pw-change-form" onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Current Password
            </label>
            <input
              type="password"
              value={pwForm.current}
              onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              New Password
            </label>
            <input
              type="password"
              value={pwForm.next}
              onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              value={pwForm.confirm}
              onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
          {pwError && <p className="font-body text-body-sm text-light-error">{pwError}</p>}
        </form>
      </Modal>

      {/* Sensitive Change Confirmation */}
      <ConfirmationDialog
        isOpen={twoFaConfirmOpen}
        onClose={() => setTwoFaConfirmOpen(false)}
        onConfirm={handleConfirmTwoFa}
        title="Confirm Security Change"
        message="Changing Two-Factor Authentication settings affects administrator sign-in verification. Continue?"
        confirmLabel="Confirm"
      />
    </div>
  );
}
