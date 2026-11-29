import { useMemo, useState } from 'react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import notificationService from '../../services/notificationService';
import {
  COMPOSER_NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
} from '../../utils/notificationHelpers';
import { SEMESTER_ROMAN } from '../../utils/studentHelpers';
import Modal from '../common/Modal';

export default function NotificationComposerModal({ isOpen, onClose }) {
  const { currentUser, departments, users, createNotification } = useAppState();
  const toast = useToast();

  const role = currentUser?.role;
  const isSuperAdmin = role === 'Super Admin';
  const isDeptAdmin = role === 'Department Admin';
  const isFaculty = role === 'Faculty';
  const ownDeptId = String(currentUser?.department?._id || currentUser?.department || '');

  const recipientTypeOptions = useMemo(() => {
    if (isSuperAdmin) {
      return [
        { value: 'all_hods', label: 'All HODs' },
        { value: 'department_admins', label: 'Department Admins' },
        { value: 'all_faculty', label: 'All Faculty' },
        { value: 'all_students', label: 'All Students' },
        { value: 'all_campus', label: 'College-Wide Broadcast (All Users)' },
        { value: 'department_all', label: 'Selected Department (All Users)' },
        { value: 'academic_group', label: 'Specific Branch / Semester / Batch' },
        { value: 'selected_users', label: 'Selected Individual Recipients' },
      ];
    }
    if (isDeptAdmin) {
      return [
        { value: 'department_faculty', label: 'Faculty in My Department' },
        { value: 'department_students', label: 'Students in My Department' },
        { value: 'department_all', label: 'Entire Department (Faculty & Students)' },
        { value: 'academic_group', label: 'Specific Branch / Semester / Section' },
        { value: 'selected_users', label: 'Selected Department Recipients' },
      ];
    }
    // Faculty
    return [
      { value: 'department_students', label: 'Students in My Department' },
      { value: 'academic_group', label: 'Assigned Semester / Section' },
      { value: 'selected_users', label: 'Selected Students' },
    ];
  }, [isSuperAdmin, isDeptAdmin]);

  const authorizedUsers = useMemo(() => {
    return users.filter((u) => {
      if (isSuperAdmin) return true;
      const uDept = String(u.department?._id || u.department || '');
      if (ownDeptId && uDept !== ownDeptId) return false;
      if (isFaculty) return u.role === 'Student';
      return true;
    });
  }, [users, isSuperAdmin, isFaculty, ownDeptId]);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    category: 'General',
    priority: 'Normal',
    recipientType: isSuperAdmin ? 'all_students' : 'department_students',
    departmentId: ownDeptId || (departments[0]?._id || departments[0]?.id || ''),
    branch: '',
    academicYear: '',
    semester: '',
    section: '',
    selectedUserIds: [],
    attachmentUrl: '',
    attachmentName: '',
    publishMode: 'immediate',
    scheduledAt: '',
    expiresAt: '',
    actionUrl: '/notifications',
  });

  const needsDepartmentSelect =
    isSuperAdmin &&
    ['department_all', 'department_admins', 'all_faculty', 'all_students', 'academic_group'].includes(
      form.recipientType
    );

  const showAcademicFilters = ['academic_group', 'all_students', 'department_students'].includes(
    form.recipientType
  );

  const handleAttachment = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await notificationService.uploadAttachment(file);
      setForm((p) => ({
        ...p,
        attachmentUrl: res?.data?.attachmentUrl || '',
        attachmentName: res?.data?.fileName || file.name,
      }));
      toast.success('Attachment uploaded.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Attachment upload failed');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      toast.error('Notification title and message are required.');
      return;
    }
    if (form.recipientType === 'selected_users' && form.selectedUserIds.length === 0) {
      toast.error('Please select at least one recipient.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      message: form.message.trim(),
      category: form.category,
      priority: form.priority,
      recipientType: form.recipientType,
      departmentId: isSuperAdmin
        ? needsDepartmentSelect
          ? form.departmentId || null
          : null
        : ownDeptId || null,
      branch: form.branch.trim(),
      academicYear: form.academicYear.trim(),
      semester: form.semester,
      section: form.section.trim(),
      selectedUserIds: form.selectedUserIds,
      attachmentUrl: form.attachmentUrl,
      actionUrl: form.actionUrl || '/notifications',
      scheduledAt: form.publishMode === 'schedule' && form.scheduledAt ? form.scheduledAt : null,
      expiresAt: form.expiresAt || null,
    };

    setSubmitting(true);
    try {
      const res = await createNotification(payload);
      toast.success(res?.message || 'Notification dispatched.');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send notification');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Campus Notification"
      subtitle="Deliver role-scoped real-time and persisted alerts"
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-light-outline-variant bg-white font-label text-label-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="role-notification-composer"
            disabled={submitting || uploadingFile}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-label-md disabled:opacity-50"
          >
            {submitting
              ? 'Sending...'
              : form.publishMode === 'schedule'
                ? 'Schedule Notification'
                : 'Send Notification'}
          </button>
        </>
      }
    >
      <form id="role-notification-composer" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block font-label text-label-sm text-light-on-surface mb-1">
            Notification Title <span className="text-light-error">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Semester VII Examination Schedule Updated"
            className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
          />
        </div>

        <div>
          <label className="block font-label text-label-sm text-light-on-surface mb-1">
            Message <span className="text-light-error">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={form.message}
            onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
            placeholder="Write the full notification message..."
            className="w-full p-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
            >
              {COMPOSER_NOTIFICATION_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
            >
              {NOTIFICATION_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Target Module</label>
            <select
              value={form.actionUrl}
              onChange={(e) => setForm((p) => ({ ...p, actionUrl: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
            >
              <option value="/notifications">Notifications Inbox</option>
              <option value="/notices">Notice Board</option>
              <option value="/student-profile">Student Profile</option>
              <option value="/assignments">Assignments</option>
              <option value="/maintenance">Maintenance</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Recipient Group</label>
            <select
              value={form.recipientType}
              onChange={(e) => setForm((p) => ({ ...p, recipientType: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
            >
              {recipientTypeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {needsDepartmentSelect && (
            <div>
              <label className="block font-label text-label-sm text-light-on-surface mb-1">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 font-body text-body-sm"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id || d.id} value={d._id || d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {showAcademicFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50 border border-light-outline-variant">
            <input
              type="text"
              placeholder="Branch (optional)"
              value={form.branch}
              onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
              className="h-8 px-2.5 rounded border border-light-outline-variant bg-white text-xs"
            />
            <input
              type="text"
              placeholder="Academic Yr (2026–2027)"
              value={form.academicYear}
              onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
              className="h-8 px-2.5 rounded border border-light-outline-variant bg-white text-xs"
            />
            <select
              value={form.semester}
              onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
              className="h-8 px-2.5 rounded border border-light-outline-variant bg-white text-xs"
            >
              <option value="">All Semesters</option>
              {SEMESTER_ROMAN.map((s) => (
                <option key={s} value={s}>Sem {s}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Section (e.g. A)"
              value={form.section}
              onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}
              className="h-8 px-2.5 rounded border border-light-outline-variant bg-white text-xs"
            />
          </div>
        )}

        {form.recipientType === 'selected_users' && (
          <div className="max-h-36 overflow-y-auto p-3 rounded-xl border border-light-outline-variant bg-slate-50 space-y-1.5">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Select Recipients ({form.selectedUserIds.length} selected)
            </p>
            {authorizedUsers.map((u) => {
              const uid = String(u._id || u.id);
              const checked = form.selectedUserIds.includes(uid);
              return (
                <label key={uid} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        selectedUserIds: e.target.checked
                          ? [...p.selectedUserIds, uid]
                          : p.selectedUserIds.filter((id) => id !== uid),
                      }))
                    }
                  />
                  <span>{u.name}</span>
                  <span className="text-light-outline">({u.role})</span>
                </label>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Delivery Timing</label>
            <select
              value={form.publishMode}
              onChange={(e) => setForm((p) => ({ ...p, publishMode: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant bg-slate-50/60 text-xs"
            >
              <option value="immediate">Publish Immediately</option>
              <option value="schedule">Schedule for Later</option>
            </select>
          </div>
          {form.publishMode === 'schedule' && (
            <div>
              <label className="block font-label text-label-sm text-light-on-surface mb-1">Scheduled Time</label>
              <input
                type="datetime-local"
                required
                value={form.scheduledAt}
                onChange={(e) => setForm((p) => ({ ...p, scheduledAt: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-light-outline-variant bg-slate-50/60 text-xs"
              />
            </div>
          )}
          <div>
            <label className="block font-label text-label-sm text-light-on-surface mb-1">Expiry Date (Optional)</label>
            <input
              type="datetime-local"
              value={form.expiresAt}
              onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
              className="w-full h-9 px-2.5 rounded-lg border border-light-outline-variant bg-slate-50/60 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="h-8 px-3 rounded-lg border border-light-outline-variant bg-slate-50 hover:bg-slate-100 inline-flex items-center gap-1.5 text-xs cursor-pointer">
            <span>{uploadingFile ? 'Uploading...' : form.attachmentName ? `Attached: ${form.attachmentName}` : 'Attach PDF / Image (Optional)'}</span>
            <input type="file" accept="application/pdf,image/*" className="sr-only" onChange={handleAttachment} />
          </label>
        </div>
      </form>
    </Modal>
  );
}
