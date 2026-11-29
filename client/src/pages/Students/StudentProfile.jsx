import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  GraduationCap,
  ShieldCheck,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import studentService from '../../services/studentService';
import { calculateProfileCompletion } from '../../utils/studentHelpers';
import UserAvatar from '../../components/common/UserAvatar';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';

function fmtDateInput(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function fmtDateDisplay(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function InfoField({ label, value }) {
  return (
    <div className="space-y-0.5">
      <p className="font-label text-label-sm text-light-on-surface-variant">{label}</p>
      <p className="font-body text-body-md text-light-on-surface font-medium break-words">
        {value || '—'}
      </p>
    </div>
  );
}

/**
 * Academic Student Profile page displaying Profile Header, Completeness,
 * Personal Information, Academic Information, Guardian Information, and Academic Details.
 */
export default function StudentProfile() {
  const { id: routeStudentId } = useParams();
  const {
    currentUser,
    setCurrentUser,
    setMyStudentProfile,
  } = useAppState();
  const toast = useToast();

  const isViewingSelf = !routeStudentId || String(routeStudentId) === String(currentUser?._id);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    personalEmail: '',
    alternateMobile: '',
    currentAddress: '',
    permanentAddress: '',
    city: '',
    state: '',
    pinCode: '',
    fatherName: '',
    motherName: '',
    guardianName: '',
    guardianPhone: '',
    emergencyContactNumber: '',
    relationship: '',
  });

  const syncEditForm = useCallback((p) => {
    if (!p) return;
    const u = p.user || {};
    const per = p.personal || {};
    const g = p.guardian || {};
    setEditForm({
      name: u.name || '',
      phone: u.phone || '',
      dateOfBirth: fmtDateInput(per.dateOfBirth),
      gender: per.gender || '',
      personalEmail: per.personalEmail || '',
      alternateMobile: per.alternateMobile || '',
      currentAddress: per.currentAddress || '',
      permanentAddress: per.permanentAddress || '',
      city: per.city || '',
      state: per.state || '',
      pinCode: per.pinCode || '',
      fatherName: g.fatherName || per.fatherName || '',
      motherName: g.motherName || per.motherName || '',
      guardianName: g.guardianName || '',
      guardianPhone: g.guardianPhone || '',
      emergencyContactNumber: g.emergencyContactNumber || per.emergencyContact?.phone || '',
      relationship: g.relationship || per.emergencyContact?.relation || '',
    });
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = routeStudentId
        ? await studentService.getById(routeStudentId)
        : await studentService.getMe();
      if (res?.data) {
        setProfile(res.data);
        if (isViewingSelf) setMyStudentProfile(res.data);
        syncEditForm(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load student profile');
    } finally {
      setLoading(false);
    }
  }, [routeStudentId, isViewingSelf, setMyStudentProfile, syncEditForm, toast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const completion = useMemo(() => calculateProfileCompletion(profile), [profile]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await studentService.uploadProfilePicture(file);
      if (res?.data) {
        setProfile(res.data);
        if (isViewingSelf) {
          setMyStudentProfile(res.data);
          setCurrentUser((prev) =>
            prev ? { ...prev, avatarUrl: res.data.user?.avatarUrl || prev.avatarUrl } : prev
          );
        }
        toast.success('Profile picture updated.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload profile picture');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!editForm.name.trim() || editForm.name.trim().length < 2) {
      errs.name = 'Full name must be at least 2 characters.';
    }
    if (editForm.personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.personalEmail.trim())) {
      errs.personalEmail = 'Enter a valid email address.';
    }
    if (editForm.pinCode && !/^\d{4,10}$/.test(editForm.pinCode.trim())) {
      errs.pinCode = 'PIN code must be 4–10 digits.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted fields.');
      return;
    }

    setSaving(true);
    try {
      const res = await studentService.updateMe({
        user: {
          name: editForm.name.trim(),
          phone: editForm.phone.trim(),
        },
        personal: {
          dateOfBirth: editForm.dateOfBirth || null,
          gender: editForm.gender.trim(),
          personalEmail: editForm.personalEmail.trim(),
          alternateMobile: editForm.alternateMobile.trim(),
          currentAddress: editForm.currentAddress.trim(),
          permanentAddress: editForm.permanentAddress.trim(),
          city: editForm.city.trim(),
          state: editForm.state.trim(),
          pinCode: editForm.pinCode.trim(),
          fatherName: editForm.fatherName.trim(),
          motherName: editForm.motherName.trim(),
          emergencyContact: {
            name: editForm.guardianName.trim() || editForm.fatherName.trim(),
            phone: editForm.emergencyContactNumber.trim(),
            relation: editForm.relationship.trim(),
          },
        },
        guardian: {
          fatherName: editForm.fatherName.trim(),
          motherName: editForm.motherName.trim(),
          guardianName: editForm.guardianName.trim(),
          guardianPhone: editForm.guardianPhone.trim(),
          emergencyContactNumber: editForm.emergencyContactNumber.trim(),
          relationship: editForm.relationship.trim(),
        },
      });
      if (res?.data) {
        setProfile(res.data);
        if (isViewingSelf) {
          setMyStudentProfile(res.data);
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  name: res.data.user?.name || prev.name,
                  phone: res.data.user?.phone || prev.phone,
                }
              : prev
          );
        }
        setEditOpen(false);
        toast.success('Profile updated successfully.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner label="Loading student profile..." />
      </div>
    );
  }

  if (!profile) {
    return (
      <EmptyState
        icon="person_off"
        title="Student Profile Not Found"
        description="You may not have permission to view this student record."
      />
    );
  }

  const studentUser = profile.user || {};
  const personal = profile.personal || {};
  const academic = profile.academic || {};
  const guardian = profile.guardian || {};
  const dept = academic.department || {};
  const hodName = dept?.hod?.name || '';

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
        <Link to="/" className="hover:text-light-primary">
          Dashboard
        </Link>
        <span>/</span>
        {routeStudentId && (
          <>
            <Link to="/students" className="hover:text-light-primary">
              Student Directory
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-light-on-surface font-medium">Student Profile</span>
      </nav>

      {/* A. Profile Header */}
      <section className="rounded-xl border border-light-outline-variant bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <UserAvatar
              name={studentUser.name}
              avatarUrl={studentUser.avatarUrl}
              sizeClass="w-16 h-16"
              textClass="text-xl"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  {studentUser.name}
                </h1>
                <StatusBadge label={studentUser.status || 'Active'} tone="success" />
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {dept.code ? `${dept.code} · ` : ''}
                {academic.branch || 'Branch not assigned'}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-label text-label-sm text-light-on-surface-variant">
                <span>
                  Student ID / Enrollment:{' '}
                  <strong className="text-light-on-surface font-mono">
                    {personal.enrollmentNumber || studentUser.userCode || '—'}
                  </strong>
                </span>
                <span>
                  Semester: <strong className="text-light-on-surface">{academic.currentSemester || '—'}</strong>
                </span>
                <span>
                  Academic Year: <strong className="text-light-on-surface">{academic.academicYear || '—'}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isViewingSelf && (
              <>
                <label className="h-9 px-3.5 rounded-lg border border-light-outline-variant bg-slate-50 hover:bg-slate-100 text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload / Change Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploadingPhoto}
                    className="sr-only"
                    onChange={handlePhotoUpload}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    syncEditForm(profile);
                    setFormErrors({});
                    setEditOpen(true);
                  }}
                  className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-label-md inline-flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Profile</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Profile Completeness Bar */}
        <div className="mt-5 pt-4 border-t border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 max-w-md space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-label text-light-on-surface font-medium">
                Profile Completion: <strong className="text-blue-700">{completion.percentage}%</strong>
              </span>
              <span className="text-light-on-surface-variant">
                {completion.completedCount}/{completion.totalCount} essential fields
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>
          </div>

          {completion.incomplete.length > 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Missing: <span className="text-amber-700 font-medium">{completion.incomplete.map((i) => i.label).join(', ')}</span>
            </p>
          ) : (
            <p className="font-label text-label-sm text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>All essential profile fields complete</span>
            </p>
          )}
        </div>
      </section>

      {/* Main Academic & Personal Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* B. Personal Information */}
        <section className="rounded-xl border border-light-outline-variant bg-white p-5 shadow-xs space-y-4">
          <header className="flex items-center gap-2 pb-3 border-b border-light-outline-variant">
            <UserIcon className="w-4 h-4 text-blue-600" />
            <h2 className="font-title text-title-md text-light-on-surface">Personal Information</h2>
          </header>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InfoField label="Full Name" value={studentUser.name} />
            <InfoField label="Email Address (College)" value={studentUser.email} />
            <InfoField label="Phone Number" value={studentUser.phone} />
            <InfoField label="Date of Birth" value={fmtDateDisplay(personal.dateOfBirth)} />
            <InfoField label="Gender" value={personal.gender} />
            <InfoField label="Personal Email" value={personal.personalEmail} />
            <InfoField label="Father's Name" value={guardian.fatherName || personal.fatherName} />
            <InfoField label="Mother's Name" value={guardian.motherName || personal.motherName} />
            <InfoField label="Emergency Contact Number" value={guardian.emergencyContactNumber || personal.emergencyContact?.phone} />
            <InfoField label="City / State / PIN" value={[personal.city, personal.state, personal.pinCode].filter(Boolean).join(', ')} />
            <div className="sm:col-span-2">
              <InfoField label="Current Address" value={personal.currentAddress} />
            </div>
            <div className="sm:col-span-2">
              <InfoField label="Permanent Address" value={personal.permanentAddress} />
            </div>
          </div>
        </section>

        {/* C. Academic Information */}
        <section className="rounded-xl border border-light-outline-variant bg-white p-5 shadow-xs space-y-4">
          <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <h2 className="font-title text-title-md text-light-on-surface">Academic Information</h2>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-label text-light-on-surface-variant">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              Admin Controlled
            </span>
          </header>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InfoField label="Enrollment Number" value={personal.enrollmentNumber} />
            <InfoField label="University Roll Number" value={academic.rollNumber} />
            <InfoField label="College Registration Number" value={personal.universityRegNumber} />
            <InfoField label="Department" value={dept.name ? `${dept.name} (${dept.code})` : dept.code} />
            <InfoField label="Branch" value={academic.branch} />
            <InfoField label="Course / Degree" value={[academic.degree, academic.course].filter(Boolean).join(' · ')} />
            <InfoField label="Academic Session" value={academic.academicSession || academic.batch} />
            <InfoField label="Admission Year" value={academic.admissionYear} />
            <InfoField label="Current Academic Year" value={academic.academicYear} />
            <InfoField label="Current Semester" value={academic.currentSemester} />
            <InfoField label="Section" value={academic.section} />
            <InfoField label="Batch" value={academic.batch} />
            <InfoField label="Class / Division" value={academic.division || (academic.section ? `Division ${academic.section}` : '')} />
            <InfoField label="Current Year of Study" value={academic.currentYearOfStudy} />
            <InfoField label="Academic Status" value={academic.academicStatus} />
          </div>
        </section>

        {/* D. Guardian Information */}
        <section className="rounded-xl border border-light-outline-variant bg-white p-5 shadow-xs space-y-4">
          <header className="flex items-center gap-2 pb-3 border-b border-light-outline-variant">
            <Users className="w-4 h-4 text-blue-600" />
            <h2 className="font-title text-title-md text-light-on-surface">Guardian Information</h2>
          </header>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InfoField label="Father's Name" value={guardian.fatherName || personal.fatherName} />
            <InfoField label="Mother's Name" value={guardian.motherName || personal.motherName} />
            <InfoField label="Guardian Name" value={guardian.guardianName || personal.emergencyContact?.name} />
            <InfoField label="Guardian Contact Number" value={guardian.guardianPhone} />
            <InfoField label="Emergency Contact Number" value={guardian.emergencyContactNumber || personal.emergencyContact?.phone} />
            <InfoField label="Relationship" value={guardian.relationship || personal.emergencyContact?.relation} />
          </div>
        </section>

        {/* E. Academic Details */}
        <section className="rounded-xl border border-light-outline-variant bg-white p-5 shadow-xs space-y-4">
          <header className="flex items-center gap-2 pb-3 border-b border-light-outline-variant">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <h2 className="font-title text-title-md text-light-on-surface">Academic Details</h2>
          </header>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InfoField label="Current Semester" value={academic.currentSemester} />
            <InfoField label="Current Year" value={academic.currentYearOfStudy || academic.academicYear} />
            <InfoField label="Current Branch" value={academic.branch} />
            <InfoField label="Section" value={academic.section} />
            <InfoField label="Class Teacher / Faculty" value={academic.classTeacher || 'Not assigned'} />
            <InfoField label="Department HOD" value={hodName || 'Not assigned'} />
          </div>
        </section>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Student Profile"
        subtitle="Update your permitted personal, contact, and guardian details"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="h-9 px-4 rounded-lg border border-light-outline-variant bg-white font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-student-profile-form"
              disabled={saving}
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-label-md disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="edit-student-profile-form" onSubmit={handleSaveEdit} className="space-y-5">
          {/* Group 1: Basic & Personal */}
          <div className="space-y-3">
            <h3 className="font-title text-title-sm text-light-on-surface border-b border-light-outline-variant pb-1.5">
              Personal Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm mb-1">
                  Full Name <span className="text-light-error">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
                {formErrors.name && <p className="text-xs text-light-error mt-1">{formErrors.name}</p>}
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">College Email (Read-only)</label>
                <input
                  type="email"
                  disabled
                  value={studentUser.email || ''}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-100 text-sm opacity-75"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editForm.dateOfBirth}
                  onChange={(e) => setEditForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Gender (Optional)</label>
                <select
                  value={editForm.gender}
                  onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                >
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Personal Email</label>
                <input
                  type="email"
                  value={editForm.personalEmail}
                  onChange={(e) => setEditForm((p) => ({ ...p, personalEmail: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
                {formErrors.personalEmail && (
                  <p className="text-xs text-light-error mt-1">{formErrors.personalEmail}</p>
                )}
              </div>
            </div>
          </div>

          {/* Group 2: Address */}
          <div className="space-y-3">
            <h3 className="font-title text-title-sm text-light-on-surface border-b border-light-outline-variant pb-1.5">
              Address Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-label text-label-sm mb-1">Current Address</label>
                <input
                  type="text"
                  value={editForm.currentAddress}
                  onChange={(e) => setEditForm((p) => ({ ...p, currentAddress: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-label text-label-sm mb-1">Permanent Address</label>
                <input
                  type="text"
                  value={editForm.permanentAddress}
                  onChange={(e) => setEditForm((p) => ({ ...p, permanentAddress: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">City</label>
                <input
                  type="text"
                  value={editForm.city}
                  onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">State</label>
                <input
                  type="text"
                  value={editForm.state}
                  onChange={(e) => setEditForm((p) => ({ ...p, state: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">PIN Code</label>
                <input
                  type="text"
                  value={editForm.pinCode}
                  onChange={(e) => setEditForm((p) => ({ ...p, pinCode: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
                {formErrors.pinCode && <p className="text-xs text-light-error mt-1">{formErrors.pinCode}</p>}
              </div>
            </div>
          </div>

          {/* Group 3: Guardian */}
          <div className="space-y-3">
            <h3 className="font-title text-title-sm text-light-on-surface border-b border-light-outline-variant pb-1.5">
              Guardian & Emergency Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-label text-label-sm mb-1">Father&apos;s Name</label>
                <input
                  type="text"
                  value={editForm.fatherName}
                  onChange={(e) => setEditForm((p) => ({ ...p, fatherName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Mother&apos;s Name</label>
                <input
                  type="text"
                  value={editForm.motherName}
                  onChange={(e) => setEditForm((p) => ({ ...p, motherName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Guardian Name</label>
                <input
                  type="text"
                  value={editForm.guardianName}
                  onChange={(e) => setEditForm((p) => ({ ...p, guardianName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Guardian Contact Number</label>
                <input
                  type="tel"
                  value={editForm.guardianPhone}
                  onChange={(e) => setEditForm((p) => ({ ...p, guardianPhone: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Emergency Contact Number</label>
                <input
                  type="tel"
                  value={editForm.emergencyContactNumber}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, emergencyContactNumber: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm mb-1">Relationship</label>
                <input
                  type="text"
                  placeholder="e.g. Father, Mother, Guardian"
                  value={editForm.relationship}
                  onChange={(e) => setEditForm((p) => ({ ...p, relationship: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
